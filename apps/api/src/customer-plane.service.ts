// Blueprint: E51/WF100/WF101
import {BadRequestException,ConflictException,Injectable,NotFoundException} from '@nestjs/common';
import {createHash,randomUUID} from 'node:crypto';
import type {Prisma} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertMarketingPermission} from './marketing-permissions.js';
import {compileValidatedSegment,erasureCertificateDigest,ERASURE_STORES,parseCustomerEvent,
 validateErasureCertificate,type CustomerEventInput,type ErasureCertificate} from '@medsol/contracts';

/**
 * Part XVII XVII.2 (E51/WF100/WF101) — the only writer of the customer and event plane.
 *
 * Everything here runs inside `withMarketingTenant`, so the tenant comes from the verified identity and never from a
 * request body, and every statement runs under FORCE RLS. Identity is hashed on the way in: no method in this class
 * accepts or stores a clear email or phone number. Consent and permanent suppression stay with E29; this plane links
 * to them and never duplicates them, and `MarketingSyntheticContact` remains the separate simulation path.
 */

const sha256=(value:string)=>'sha256:'+createHash('sha256').update(value).digest('hex');
const CHUNK=1000;
const chunks=<T>(list:readonly T[]):T[][]=>{const out:T[][]=[];for(let i=0;i<list.length;i+=CHUNK)out.push(list.slice(i,i+CHUNK));return out;};
const canonicalRef=()=>'p_'+randomUUID().replace(/-/g,'');

/** Email is lower-cased and trimmed; a phone keeps its digits and a leading plus. The clear value is discarded. */
export function identityHash(type:'EMAIL'|'PHONE'|'EXTERNAL',value:string):string{
 const raw=String(value??'').trim();
 if(!raw)throw new BadRequestException('Identity value is required');
 const normalised=type==='EMAIL'?raw.toLowerCase():type==='PHONE'?'+'+raw.replace(/[^\d]/g,''):raw;
 return sha256(type+'\n'+normalised);
}

const EMAILISH=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONEISH=/^\+?[\d\s().-]{9,}$/;

export interface ImportRow{name?:string;email?:string;phone?:string;country?:string;score?:number;source?:string}
export interface ImportResult{created:number;matched:number;rejected:{row:number;reason:string}[];batchRef:string}
export interface IngestResult{eventId:string;personRef:string;created:boolean}

@Injectable()
export class CustomerPlaneService{
 constructor(private readonly db:PrismaService){}

 /** Every state change writes its audit event in the same tenant transaction. Never carries a clear contact value. */
 private audit(tx:Prisma.TransactionClient,identity:VerifiedIdentity,action:string,objectType:string,objectId:string,after:Prisma.InputJsonValue){
  return tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,
   action,objectType,objectId,correlationId:randomUUID(),after}});
 }

 /** Resolves a canonical person ref inside the caller's tenant, or fails. */
 private async person(tx:Prisma.TransactionClient,organizationId:string,ref:string){
  const person=await tx.person.findFirst({where:{organizationId,canonicalRef:ref},select:{id:true,brandId:true,canonicalRef:true}});
  if(!person)throw new NotFoundException('Unknown person');
  return person;
 }

 /**
   * Criterion 1: a CSV import creates profiles with provenance, reports rejected rows with their reasons, and a
   * second identical import creates nothing new because identity is matched by hash, not by row order.
   */
 async importCsv(identity:VerifiedIdentity,cmd:Record<string,unknown>):Promise<ImportResult>{
  assertMarketingPermission(identity,'MANAGE_CAMPAIGN');
  const brandId=String(cmd.brandId??'').trim(),batchRef=String(cmd.batchRef??'').trim();
  if(!brandId)throw new BadRequestException('brandId is required');
  if(!/^[A-Za-z0-9._:-]{3,120}$/.test(batchRef))throw new BadRequestException('batchRef must be 3-120 characters');
  if(!Array.isArray(cmd.rows)||cmd.rows.length===0||cmd.rows.length>10000)throw new BadRequestException('rows must hold 1 to 10000 entries');
  const organizationId=identity.organizationId,rows=cmd.rows as ImportRow[];
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const brand=await tx.brand.findFirst({where:{organizationId,id:brandId},select:{id:true}});
   if(!brand)throw new NotFoundException('Unknown brand');
   // Set-based: a 10,000-row file is a handful of statements, not eight per row, so it finishes inside the
   // interactive transaction's time limit. Matching is by identity hash, and rows later in the file see people
   // created earlier in the same file.
   const rejected:{row:number;reason:string}[]=[];
   const prepared:{hashes:{type:'EMAIL'|'PHONE';valueHash:string}[];traits:{key:string;valueText:string|null;valueNumber:number|null}[]}[]=[];
   for(const [index,row] of rows.entries()){
    const rowNumber=index+1;
    const email=typeof row?.email==='string'?row.email.trim():'';
    const phone=typeof row?.phone==='string'?row.phone.trim():'';
    if(!email&&!phone){rejected.push({row:rowNumber,reason:'row has neither an email nor a phone'});continue;}
    if(email&&!EMAILISH.test(email)){rejected.push({row:rowNumber,reason:'email is not a usable address'});continue;}
    if(phone&&!PHONEISH.test(phone)){rejected.push({row:rowNumber,reason:'phone is not a usable number'});continue;}
    const hashes=[...(email?[{type:'EMAIL' as const,value:email}]:[]),...(phone?[{type:'PHONE' as const,value:phone}]:[])]
     .map(x=>({type:x.type,valueHash:identityHash(x.type,x.value)}));
    const traits:{key:string;valueText:string|null;valueNumber:number|null}[]=[];
    if(typeof row?.country==='string'&&row.country.trim())traits.push({key:'country',valueText:row.country.trim().toUpperCase().slice(0,40),valueNumber:null});
    if(typeof row?.score==='number'&&Number.isFinite(row.score))traits.push({key:'score',valueText:null,valueNumber:row.score});
    if(typeof row?.name==='string'&&row.name.trim())traits.push({key:'display_name',valueText:row.name.trim().slice(0,120),valueNumber:null});
    prepared.push({hashes,traits});
   }
   const known=new Map<string,string>();
   for(const type of ['EMAIL','PHONE'] as const){
    const wanted=[...new Set(prepared.flatMap(p=>p.hashes.filter(h=>h.type===type).map(h=>h.valueHash)))];
    for(const part of chunks(wanted)){
     const found=await tx.personIdentity.findMany({where:{organizationId,type,valueHash:{in:part}},select:{personId:true,valueHash:true}});
     for(const f of found)known.set(type+'|'+f.valueHash,f.personId);
    }
   }
   let created=0,matched=0;
   const people:Prisma.PersonCreateManyInput[]=[],identities:Prisma.PersonIdentityCreateManyInput[]=[];
   const traitRows=new Map<string,{personId:string;key:string;valueText:string|null;valueNumber:number|null}>();
   for(const p of prepared){
    let personId=p.hashes.map(h=>known.get(h.type+'|'+h.valueHash)).find(Boolean)??null;
    if(personId)matched++;
    else{
     personId=randomUUID();created++;
     people.push({id:personId,organizationId,brandId,canonicalRef:canonicalRef(),lifecycleStage:'LEAD',
      provenance:'IMPORT:'+batchRef,createdBy:identity.userId});
    }
    for(const h of p.hashes){
     const k=h.type+'|'+h.valueHash;
     if(!known.has(k)){known.set(k,personId);identities.push({organizationId,personId,type:h.type,valueHash:h.valueHash,source:'IMPORT:'+batchRef});}
    }
    for(const t of p.traits)traitRows.set(personId+'|'+t.key,{personId,...t});
   }
   for(const part of chunks(people))await tx.person.createMany({data:part});
   for(const part of chunks(identities))await tx.personIdentity.createMany({data:part,skipDuplicates:true});
   const provenance='IMPORT:'+batchRef,now=new Date();
   for(const part of chunks([...traitRows.values()])){
    await tx.$executeRaw`INSERT INTO "ProfileTrait" ("id","organizationId","personId","key","valueText","valueNumber","provenance","observedAt","createdAt","updatedAt")
     SELECT gen_random_uuid()::text, ${organizationId}, t.person, t.key, t.vtext, t.vnum, ${provenance}, ${now}, ${now}, ${now}
     FROM unnest(${part.map(x=>x.personId)}::text[], ${part.map(x=>x.key)}::text[], ${part.map(x=>x.valueText)}::text[], ${part.map(x=>x.valueNumber)}::double precision[]) AS t(person,key,vtext,vnum)
     ON CONFLICT ("organizationId","personId","key") DO UPDATE SET "valueText"=EXCLUDED."valueText","valueNumber"=EXCLUDED."valueNumber","valueBool"=NULL,
      "provenance"=EXCLUDED."provenance","observedAt"=EXCLUDED."observedAt","updatedAt"=EXCLUDED."updatedAt"`;
   }
   await this.audit(tx,identity,'CUSTOMER_IMPORTED','CustomerImport',batchRef,{brandId,created,matched,rejected:rejected.length});
   return{created,matched,rejected,batchRef};
  },{timeout:60000}); // a 10,000-row file takes 2 to 5 s here; the 5 s default failed intermittently under load
 }

 /**
   * Criterion 2: the same idempotency key twice creates one event and returns the first result. The unique index is
   * the guarantee, so a concurrent replay loses the insert and reads the winner's row.
   */
 async ingestEvent(identity:VerifiedIdentity,raw:unknown):Promise<IngestResult>{
  assertMarketingPermission(identity,'MANAGE_CAMPAIGN');
  const parsed=parseCustomerEvent(raw);
  if(!parsed.ok)throw new BadRequestException(parsed.errors.join('; '));
  const event:CustomerEventInput=parsed.value;
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const existing=await tx.customerEvent.findFirst({where:{organizationId,idempotencyKey:event.idempotencyKey},
    select:{id:true,personId:true}});
   if(existing){
    const person=await tx.person.findFirst({where:{organizationId,id:existing.personId},select:{canonicalRef:true}});
    return{eventId:existing.id,personRef:person?.canonicalRef??'',created:false};
   }
   const person=await this.person(tx,organizationId,event.subject);
   // INSERT ... ON CONFLICT DO NOTHING: a concurrent replay of the same key loses the insert cleanly and reads the
   // winner's row. Catching a unique violation here would not work, because Postgres aborts the transaction on it.
   const eventId=randomUUID();
   const inserted=await tx.customerEvent.createMany({data:[{id:eventId,organizationId,personId:person.id,
    idempotencyKey:event.idempotencyKey,type:event.type,schemaVersion:event.schemaVersion,
    retentionClass:event.retentionClass,occurredAt:new Date(event.occurredAt),
    payload:event.payload as Prisma.InputJsonValue,ingestedBy:identity.userId}],skipDuplicates:true});
   if(inserted.count===0){
    const winner=await tx.customerEvent.findFirst({where:{organizationId,idempotencyKey:event.idempotencyKey},select:{id:true}});
    if(winner)return{eventId:winner.id,personRef:person.canonicalRef,created:false};
    throw new ConflictException('The event could not be recorded');
   }
   await this.audit(tx,identity,'CUSTOMER_EVENT_INGESTED','CustomerEvent',eventId,{personRef:person.canonicalRef,type:event.type,retentionClass:event.retentionClass});
   return{eventId,personRef:person.canonicalRef,created:true};
  });
 }

 /**
   * Criterion 3: a merge moves the loser's identities and traits onto the winner and records exactly what moved, so
   * unmerge can put both people back to their original state. Both operations are audited in the merge ledger itself:
   * who merged, when, why, which identities moved, and who undid it and when.
   */
 async merge(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'MANAGE_TENANT');
  const reason=String(cmd.reason??'').trim();
  if(reason.length<4)throw new BadRequestException('A merge needs a reason');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const winner=await this.person(tx,organizationId,String(cmd.winnerRef??''));
   const loser=await this.person(tx,organizationId,String(cmd.loserRef??''));
   if(winner.id===loser.id)throw new BadRequestException('A person cannot be merged into itself');
   if(winner.brandId!==loser.brandId)throw new BadRequestException('Merge requires two people in the same brand');
   const open=await tx.identityMerge.findFirst({where:{organizationId,state:'MERGED',
    OR:[{winnerPersonId:winner.id,loserPersonId:loser.id},{winnerPersonId:loser.id,loserPersonId:winner.id}]},select:{id:true}});
   if(open)throw new ConflictException('These two people are already merged');
   const moved=await tx.personIdentity.findMany({where:{organizationId,personId:loser.id},select:{id:true}});
   const traits=await tx.profileTrait.findMany({where:{organizationId,personId:loser.id},select:{id:true,key:true,valueText:true,valueNumber:true,valueBool:true,provenance:true,observedAt:true}});
   for(const row of moved){
    await tx.personIdentity.update({where:{organizationId_id:{organizationId,id:row.id}},data:{personId:winner.id}});
   }
   const droppedIds=new Set<string>();
   const dropped:{key:string;valueText:string|null;valueNumber:number|null;valueBool:boolean|null;provenance:string;observedAt:string}[]=[];
   for(const trait of traits){
    const clash=await tx.profileTrait.findFirst({where:{organizationId,personId:winner.id,key:trait.key},select:{id:true}});
    if(clash){
     // The winner's value stands, but the loser's is kept in the merge record so unmerge can restore it exactly.
     droppedIds.add(trait.id);
     dropped.push({key:trait.key,valueText:trait.valueText,valueNumber:trait.valueNumber,valueBool:trait.valueBool,
      provenance:trait.provenance,observedAt:trait.observedAt.toISOString()});
     await tx.profileTrait.delete({where:{organizationId_id:{organizationId,id:trait.id}}});
    }
    else await tx.profileTrait.update({where:{organizationId_id:{organizationId,id:trait.id}},data:{personId:winner.id}});
   }
   const merge=await tx.identityMerge.create({data:{organizationId,winnerPersonId:winner.id,loserPersonId:loser.id,
    state:'MERGED',reason,movedIdentityIds:{identities:moved.map(m=>m.id),traits:traits.map(t=>t.id).filter(id=>!droppedIds.has(id)),dropped},
    mergedBy:identity.userId},select:{id:true,mergedAt:true}});
   await this.audit(tx,identity,'CUSTOMER_MERGED','IdentityMerge',merge.id,{winnerRef:winner.canonicalRef,loserRef:loser.canonicalRef,reason,movedIdentities:moved.length,movedTraits:traits.length-dropped.length,droppedTraits:dropped.length});
   return{mergeId:merge.id,winnerRef:winner.canonicalRef,loserRef:loser.canonicalRef,
    movedIdentities:moved.length,movedTraits:traits.length,mergedAt:merge.mergedAt};
  });
 }

 async unmerge(identity:VerifiedIdentity,cmd:{mergeId:string}){
  assertMarketingPermission(identity,'MANAGE_TENANT');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const merge=await tx.identityMerge.findFirst({where:{organizationId,id:String(cmd.mergeId??'')}});
   if(!merge)throw new NotFoundException('Unknown merge');
   if(merge.state!=='MERGED')throw new ConflictException('This merge is already undone');
   const moved=merge.movedIdentityIds as {identities?:string[];traits?:string[];dropped?:{key:string;valueText:string|null;valueNumber:number|null;valueBool:boolean|null;provenance:string;observedAt:string}[]};
   for(const id of moved.identities??[]){
    await tx.personIdentity.updateMany({where:{organizationId,id,personId:merge.winnerPersonId},data:{personId:merge.loserPersonId}});
   }
   for(const id of moved.traits??[]){
    await tx.profileTrait.updateMany({where:{organizationId,id,personId:merge.winnerPersonId},data:{personId:merge.loserPersonId}});
   }
   for(const t of moved.dropped??[]){
    await tx.profileTrait.create({data:{organizationId,personId:merge.loserPersonId,key:t.key,valueText:t.valueText,valueNumber:t.valueNumber,
     valueBool:t.valueBool,provenance:t.provenance,observedAt:new Date(t.observedAt)}});
   }
   await tx.identityMerge.update({where:{organizationId_id:{organizationId,id:merge.id}},
    data:{state:'UNDONE',undoneBy:identity.userId,undoneAt:new Date()}});
   await this.audit(tx,identity,'CUSTOMER_UNMERGED','IdentityMerge',merge.id,{winnerPersonId:merge.winnerPersonId,loserPersonId:merge.loserPersonId});
   return{mergeId:merge.id,state:'UNDONE',identitiesRestored:(moved.identities??[]).length,traitsRestored:(moved.traits??[]).length+(moved.dropped??[]).length};
  });
 }

 /**
   * Criterion 4: erasure removes the person from every store this plane owns and returns a certificate naming each
   * store. Object storage and the model cache are named with their real counts: this tranche writes neither, so they
   * report zero with a note rather than being left off the certificate.
   */
 async erase(identity:VerifiedIdentity,cmd:Record<string,unknown>):Promise<ErasureCertificate>{
  assertMarketingPermission(identity,'MANAGE_TENANT');
  const reason=String(cmd.reason??'').trim();
  if(reason.length<4)throw new BadRequestException('An erasure needs a reason');
  const organizationId=identity.organizationId,requestedAt=new Date();
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const person=await this.person(tx,organizationId,String(cmd.personRef??''));
   const events=await tx.customerEvent.deleteMany({where:{organizationId,personId:person.id}});
   const traits=await tx.profileTrait.deleteMany({where:{organizationId,personId:person.id}});
   const identities=await tx.personIdentity.deleteMany({where:{organizationId,personId:person.id}});
   const profile=await tx.person.updateMany({where:{organizationId,id:person.id,erasedAt:null},
    data:{erasedAt:new Date(),provenance:'ERASED:'+reason.slice(0,120)}});
   const certificate=validateErasureCertificate({
    certificateId:'erasure-'+randomUUID(),organizationId,personRef:person.canonicalRef,
    requestedAt:requestedAt.toISOString(),completedAt:new Date().toISOString(),
    stores:[
     {store:'PROFILE',rowsRemoved:profile.count},
     {store:'TRAITS',rowsRemoved:traits.count},
     {store:'EVENTS',rowsRemoved:events.count},
     {store:'OBJECT_STORAGE',rowsRemoved:0,note:'no object store holds this plane\'s records in this tranche'},
     {store:'MODEL_CACHE',rowsRemoved:0,note:'no model cache holds this plane\'s records in this tranche'},
    ]},sha256);
   if(!certificate.ok)throw new ConflictException('Erasure certificate is incomplete: '+certificate.errors.join('; '));
   await this.audit(tx,identity,'CUSTOMER_ERASED','Person',person.id,{personRef:person.canonicalRef,reason:reason.slice(0,120),certificateId:certificate.value.certificateId,digest:certificate.value.digest});
   return certificate.value;
  });
 }

 /** A segment definition is validated, compiled to SQL, and stored with the SQL and parameters it compiled to. */
 async defineSegment(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'MANAGE_CAMPAIGN');
  const name=String(cmd.name??'').trim();
  if(name.length<2||name.length>120)throw new BadRequestException('A segment needs a name of 2 to 120 characters');
  const compiled=compileValidatedSegment(cmd.definition);
  if(!compiled.ok)throw new BadRequestException(compiled.errors.join('; '));
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const brand=await tx.brand.findFirst({where:{organizationId,id:String(cmd.brandId??'')},select:{id:true}});
   if(!brand)throw new NotFoundException('Unknown brand');
   const last=await tx.segmentDefinition.findFirst({where:{organizationId,brandId:brand.id,name},
    orderBy:{version:'desc'},select:{version:true}});
   const row=await tx.segmentDefinition.create({data:{organizationId,brandId:brand.id,name,
    version:(last?.version??0)+1,definition:compiled.value.definition as Prisma.InputJsonValue,
    compiledSql:compiled.value.sql,compiledParams:compiled.value.params as Prisma.InputJsonValue,
    createdBy:identity.userId},select:{id:true,version:true,compiledSql:true}});
   await this.audit(tx,identity,'SEGMENT_DEFINED','SegmentDefinition',row.id,{name,version:row.version,brandId:brand.id});
   return{segmentId:row.id,version:row.version,compiledSql:row.compiledSql};
  });
 }

 /** Counts a definition now, without writing anything. */
 private async countFor(tx:Prisma.TransactionClient,organizationId:string,sql:string,params:(string|number|boolean)[]){
  const where='('+sql+') AND p."organizationId"=$'+(params.length+1);
  const rows=await tx.$queryRawUnsafe<{count:number}[]>('SELECT count(*)::int AS count FROM "Person" p WHERE '+
   where+' AND p."erasedAt" IS NULL',...params,organizationId);
  return Number(rows[0]?.count??0);
 }

 async previewSegment(identity:VerifiedIdentity,cmd:{segmentId:string}){
  assertMarketingPermission(identity,'READ_PORTFOLIO');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const segment=await tx.segmentDefinition.findFirst({where:{organizationId,id:String(cmd.segmentId??'')}});
   if(!segment)throw new NotFoundException('Unknown segment');
   const params=(segment.compiledParams??[]) as (string|number|boolean)[];
   const count=await this.countFor(tx,organizationId,segment.compiledSql,params);
   const snapshot=await tx.segmentSnapshot.findFirst({where:{organizationId,definitionId:segment.id},
    orderBy:{createdAt:'desc'},select:{memberCount:true,hash:true}});
   return{segmentId:segment.id,version:segment.version,previewCount:count,
    snapshotCount:snapshot?.memberCount??null,snapshotHash:snapshot?.hash??null};
  });
 }

 /**
   * Criterion 5: the snapshot is immutable and its hash is what an approval's audience hash points at, so the same
   * membership always produces the same hash and a different membership never does.
   */
 async materialiseSnapshot(identity:VerifiedIdentity,cmd:{segmentId:string}){
  assertMarketingPermission(identity,'MANAGE_CAMPAIGN');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const segment=await tx.segmentDefinition.findFirst({where:{organizationId,id:String(cmd.segmentId??'')}});
   if(!segment)throw new NotFoundException('Unknown segment');
   const params=(segment.compiledParams??[]) as (string|number|boolean)[];
   const where='('+segment.compiledSql+') AND p."organizationId"=$'+(params.length+1);
   const rows=await tx.$queryRawUnsafe<{canonicalRef:string}[]>('SELECT p."canonicalRef" FROM "Person" p WHERE '+
    where+' AND p."erasedAt" IS NULL ORDER BY p."canonicalRef"',...params,organizationId);
   const refs=rows.map(r=>r.canonicalRef);
   const hash=sha256('E51-segment-snapshot-v1\n'+refs.join('\n'));
   const existing=await tx.segmentSnapshot.findFirst({where:{organizationId,hash},select:{id:true,hash:true,memberCount:true}});
   if(existing)return{snapshotId:existing.id,hash:existing.hash,memberCount:existing.memberCount,created:false};
   const row=await tx.segmentSnapshot.create({data:{organizationId,definitionId:segment.id,
    definitionVersion:segment.version,hash,memberCount:refs.length,memberRefs:refs as Prisma.InputJsonValue,
    compiledSql:segment.compiledSql,compiledParams:segment.compiledParams as Prisma.InputJsonValue,
    createdBy:identity.userId},select:{id:true,hash:true,memberCount:true}});
   await this.audit(tx,identity,'SEGMENT_SNAPSHOT_CREATED','SegmentSnapshot',row.id,{definitionId:segment.id,hash:row.hash,memberCount:row.memberCount});
   return{snapshotId:row.id,hash:row.hash,memberCount:row.memberCount,created:true};
  });
 }

 /** The hash an approval binds to. Read-only. */
 async audienceHash(identity:VerifiedIdentity,cmd:{segmentId:string}){
  assertMarketingPermission(identity,'READ_PORTFOLIO');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const snapshot=await tx.segmentSnapshot.findFirst({where:{organizationId,definitionId:String(cmd.segmentId??'')},
    orderBy:{createdAt:'desc'},select:{id:true,hash:true,memberCount:true,createdAt:true}});
   if(!snapshot)throw new NotFoundException('This segment has no snapshot yet');
   return{snapshotId:snapshot.id,audienceSnapshotHash:snapshot.hash,memberCount:snapshot.memberCount,createdAt:snapshot.createdAt};
  });
 }

 /** The certificate shape is fixed, so a caller can verify one it was handed. */
 verifyErasureCertificate(raw:unknown){return validateErasureCertificate(raw);}
 /** Named so a reader can see the certificate is required to name every store, not a subset. */
 readonly erasureStores=ERASURE_STORES;
 /** Exposed for tests that assert the digest is stable. */
 erasureDigest=erasureCertificateDigest;
}
