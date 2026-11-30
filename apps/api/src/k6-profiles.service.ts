import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {holdsFine} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {GOVERNED_PREFIX,createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {digestOf} from './k6-context.js';

/**
 * Build-24 K6: one owner for versioned, approved tenant profiles. Each kind has its
 * own permissions and validator; agents only ever read an APPROVED version.
 * Lifecycle: DRAFT -> IN_REVIEW -> APPROVED (previous APPROVED becomes SUPERSEDED) | REJECTED.
 */
export type ProfileKind='MARKETING_CONTEXT'|'BRAND_VOICE'|'RULEBOOK'|'CAMPAIGN_STRATEGY'|'BRAND_POLICY';
export interface ProfileKindPolicy{view:string;edit:string;decide:string;risk:'R1'|'R2'|'R3';authority:string;label:string}
export const PROFILE_POLICIES:Record<ProfileKind,ProfileKindPolicy>={
 MARKETING_CONTEXT:{view:'company:view',edit:'company:manage',decide:'company:manage',risk:'R2',authority:'TENANT_ADMIN',label:'Marketing context'},
 BRAND_VOICE:{view:'brand:view',edit:'brand:manage',decide:'brand:manage',risk:'R2',authority:'BRAND_OWNER',label:'Brand voice'},
 RULEBOOK:{view:'compliance:view',edit:'compliance:manage',decide:'claims:review',risk:'R3',authority:'CLAIMS_REVIEW',label:'Regulated rulebook'},
 // Close-out Z6b
 BRAND_POLICY:{view:'brand:view',edit:'brand:manage',decide:'brand:manage',risk:'R2',authority:'BRAND_OWNER',label:'Brand policy'},
 // Close-out round 2 (E06): one strategy plan per campaign (scope key = campaign id).
 CAMPAIGN_STRATEGY:{view:'campaign:view',edit:'campaign:edit',decide:'campaign:approve',risk:'R2',authority:'CAMPAIGN_APPROVER',label:'Campaign strategy'},
};
export interface ProfileView{id:string;kind:ProfileKind;scopeKey:string;version:number;status:string;content:unknown;digest:string;
 submittedBy:string;approvalId:string|null;decidedBy:string|null;decidedAt:string|null;createdAt:string}
const view=(r:{id:string;kind:string;scopeKey:string;version:number;status:string;content:unknown;digest:string;submittedBy:string;
 approvalId:string|null;decidedBy:string|null;decidedAt:Date|null;createdAt:Date}):ProfileView=>({id:r.id,kind:r.kind as ProfileKind,scopeKey:r.scopeKey,
 version:r.version,status:r.status,content:r.content,digest:r.digest,submittedBy:r.submittedBy,approvalId:r.approvalId,decidedBy:r.decidedBy,
 decidedAt:r.decidedAt?.toISOString()??null,createdAt:r.createdAt.toISOString()});
export const approvalObjectType=(kind:ProfileKind)=>'Profile'+kind.split('_').map(w=>w[0]+w.slice(1).toLowerCase()).join('');
export const SCOPE_KEY=/^[A-Za-z0-9_.:-]{1,128}$/;
export function need(identity:VerifiedIdentity,permission:string){if(!holdsFine(identity,permission))throw new ForbiddenException('Marketing permission denied: '+permission);}

@Injectable()
export class GovernedProfileService{
 constructor(private readonly db:PrismaService){}
 private scope(scopeKey:unknown){if(typeof scopeKey!=='string'||!SCOPE_KEY.test(scopeKey))throw new BadRequestException('Invalid scope');return scopeKey;}
 /** Latest approved version, or null. For agents and checks inside an existing tenant transaction. */
 static async approvedIn(tx:Prisma.TransactionClient,organizationId:string,kind:ProfileKind,scopeKey:string){
  const r=await tx.governedProfile.findFirst({where:{organizationId,kind,scopeKey,status:'APPROVED'},orderBy:{version:'desc'}});
  return r?view(r):null;
 }
 async state(identity:VerifiedIdentity,kind:ProfileKind,scopeKey:unknown){
  need(identity,PROFILE_POLICIES[kind].view);
  const key=this.scope(scopeKey),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const rows=await tx.governedProfile.findMany({where:{organizationId:org,kind,scopeKey:key},orderBy:{version:'desc'},take:20});
   const approved=rows.find(r=>r.status==='APPROVED')??null;
   const working=rows.find(r=>r.status==='DRAFT'||r.status==='IN_REVIEW')??null;
   return{organizationId:org,kind,scopeKey:key,approved:approved?view(approved):null,working:working?view(working):null,
    history:rows.map(r=>({id:r.id,version:r.version,status:r.status,submittedBy:r.submittedBy,decidedBy:r.decidedBy,decidedAt:r.decidedAt?.toISOString()??null})),
    canEdit:holdsFine(identity,PROFILE_POLICIES[kind].edit),canDecide:holdsFine(identity,PROFILE_POLICIES[kind].decide)};
  });
 }
 /** Saves the working draft. A new draft supersedes an earlier unapproved draft or review. */
 async saveDraft(identity:VerifiedIdentity,kind:ProfileKind,scopeKey:unknown,content:unknown,expectedVersion:unknown,
  validate:(raw:unknown)=>unknown,provenance?:Prisma.InputJsonValue){
  need(identity,PROFILE_POLICIES[kind].edit);
  const key=this.scope(scopeKey),org=identity.organizationId;
  if(!Number.isSafeInteger(expectedVersion)||(expectedVersion as number)<0)throw new BadRequestException('expectedVersion required (0 when none exists)');
  const clean=validate(content);
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'profile:'+org+':'+kind+':'+key}))::text`;
   const latest=await tx.governedProfile.findFirst({where:{organizationId:org,kind,scopeKey:key},orderBy:{version:'desc'}});
   if((latest?.version??0)!==expectedVersion)throw new ConflictException('Someone else changed this '+PROFILE_POLICIES[kind].label.toLowerCase()+'; reload to see their changes');
   const digest=digestOf(clean);
   await tx.governedProfile.updateMany({where:{organizationId:org,kind,scopeKey:key,status:{in:['DRAFT','IN_REVIEW']}},data:{status:'SUPERSEDED'}});
   await tx.approval.updateMany({where:{organizationId:org,objectType:GOVERNED_PREFIX+approvalObjectType(kind),decision:'PENDING',objectId:{in:
    (await tx.governedProfile.findMany({where:{organizationId:org,kind,scopeKey:key,status:'SUPERSEDED',approvalId:{not:null}},select:{id:true}})).map(r=>r.id)}},
    data:{decision:'REJECTED',rationale:'Superseded by a newer draft',decidedAt:new Date()}});
   const row=await tx.governedProfile.create({data:{organizationId:org,kind,scopeKey:key,version:(latest?.version??0)+1,status:'DRAFT',
    content:clean as Prisma.InputJsonValue,digest,submittedBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:kind+'_DRAFT_SAVED',objectType:'GovernedProfile',
    objectId:row.id,correlationId:randomUUID(),after:{kind,scopeKey:key,version:row.version,digest,...(provenance===undefined?{}:{provenance})}}});
   return view(row);
  });
 }
 async submit(identity:VerifiedIdentity,kind:ProfileKind,id:unknown,extraCheck?:(content:unknown)=>void,expectedVersion?:number){
  need(identity,PROFILE_POLICIES[kind].edit);
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await this.find(tx,org,kind,id);
   // Close-out Z6b
   if(expectedVersion!==undefined&&row.version!==expectedVersion)throw new ConflictException('Profile version changed');
   if(row.status!=='DRAFT')throw new ConflictException('Only a draft can be submitted for approval');
   if(kind==='BRAND_POLICY'&&row.submittedBy!==identity.userId)throw new ForbiddenException('Brand policy author is required for submission');
   extraCheck?.(row.content);
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:approvalObjectType(kind),objectId:row.id,scopeDigest:row.digest,
    requestedBy:identity.userId,requiredAuthority:PROFILE_POLICIES[kind].authority,riskLevel:PROFILE_POLICIES[kind].risk,
    scope:{kind,scopeKey:row.scopeKey,version:row.version}});
   const updated=await tx.governedProfile.update({where:{id:row.id},data:{status:'IN_REVIEW',approvalId:approval.id,submittedBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:kind+'_SUBMITTED',objectType:'GovernedProfile',
    objectId:row.id,correlationId:randomUUID(),after:{approvalId:approval.id,version:row.version}}});
   return view(updated);
  });
 }
 async decide(identity:VerifiedIdentity,kind:ProfileKind,id:unknown,body:unknown,expectedVersion?:number){
  need(identity,PROFILE_POLICIES[kind].decide);
  const b=(body??{}) as {decision?:unknown;rationale?:unknown};
  if(b.decision!=='APPROVED'&&b.decision!=='REJECTED')throw new BadRequestException('decision must be APPROVED or REJECTED');
  if(b.rationale!==undefined&&(typeof b.rationale!=='string'||b.rationale.length>1000))throw new BadRequestException('rationale must be text up to 1000 characters');
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await this.find(tx,org,kind,id);
   // Close-out Z6b
   if(expectedVersion!==undefined&&row.version!==expectedVersion)throw new ConflictException('Profile version changed');
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('This version is not waiting for review');
   await decideGovernedApproval(tx,{organizationId:org,approvalId:row.approvalId,objectType:approvalObjectType(kind),objectId:row.id,scopeDigest:row.digest,
    deciderUserId:identity.userId,decision:b.decision as 'APPROVED'|'REJECTED',rationale:(b.rationale as string|undefined)??''});
   if(b.decision==='APPROVED')await tx.governedProfile.updateMany({where:{organizationId:org,kind,scopeKey:row.scopeKey,status:'APPROVED'},data:{status:'SUPERSEDED'}});
   const updated=await tx.governedProfile.update({where:{id:row.id},data:{status:b.decision as string,decidedBy:identity.userId,decidedAt:new Date()}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:kind+'_'+String(b.decision),objectType:'GovernedProfile',
    objectId:row.id,correlationId:randomUUID(),after:{version:row.version,digest:row.digest}}});
   return view(updated);
  });
 }
 private async find(tx:Prisma.TransactionClient,org:string,kind:ProfileKind,id:unknown){
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw new BadRequestException('Invalid id');
  await tx.$queryRaw`SELECT "id" FROM "GovernedProfile" WHERE "organizationId"=${org} AND "id"=${id} FOR UPDATE`;
  const row=await tx.governedProfile.findFirst({where:{organizationId:org,id,kind}});
  if(!row)throw new NotFoundException(PROFILE_POLICIES[kind].label+' not found');
  return row;
 }
}
