import {ConflictException,Injectable,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize} from './x1-work-planning-domain.js';
import {
 SOURCE_AUTHORITY_REVIEW,assertVerifiedSource,sourceAuthorityDigest,sourceAuthorityState,sourceIdOf,
 validateSourceAuthorityRequest,validateSourceAuthorityWithdrawal,
 type SourceAuthorityRecord,type SourceAuthorityScope,type SourceAuthorityState,type SourceFamily,
} from './source-authority.js';

/**
 * E09/E20: the single owner of source authority records.
 *
 * A record is requested here and decided by the one approval engine (ApprovalService.approve), which
 * supplies the independent decider. This class owns the two reads everything else uses: `stateIn`
 * (verified or not, with the exact reason) and `requireVerifiedIn` (the read that refuses an
 * unverified provider or finance source). It adds no route of its own: the decision travels the
 * existing approvals inbox, and callers reach the reads from the engines that consume a source.
 */
const RECORD={id:true,objectType:true,objectId:true,requestedBy:true,scope:true,scopeDigest:true,decision:true,decidedBy:true,decidedAt:true} as const;
const offline={externalEffectsAuthorized:false as const};
const MAX_SOURCES=500;
type Tx=Prisma.TransactionClient;

/** Newest first. Two rows per source are enough: a refused withdrawal falls back to the standing record. */
async function recordsOf(tx:Tx,organizationId:string,sourceId:string){
 return tx.approval.findMany({where:{organizationId,objectType:SOURCE_AUTHORITY_REVIEW,objectId:sourceId},
  orderBy:[{createdAt:'desc'},{id:'desc'}],take:2,select:RECORD});
}
async function recordsBySource(tx:Tx,organizationId:string){
 const rows=await tx.approval.findMany({where:{organizationId,objectType:SOURCE_AUTHORITY_REVIEW},
  orderBy:[{createdAt:'desc'},{id:'desc'}],take:MAX_SOURCES,select:RECORD});
 const grouped=new Map<string,SourceAuthorityRecord[]>();
 for(const row of rows)grouped.set(row.objectId,[...(grouped.get(row.objectId)??[]),row].slice(0,2));
 return[...grouped.values()];
}

@Injectable()
export class SourceAuthorityService{
 constructor(private readonly db:PrismaService){}

 private async open(identity:VerifiedIdentity,sourceIdRaw:unknown,build:(sourceId:string)=>SourceAuthorityScope,action:string){
  const sourceId=sourceIdOf(sourceIdRaw),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'integrations:manage');
   await tx.$queryRaw`SELECT "id" FROM "Approval" WHERE "organizationId"=${org} AND "objectType"=${SOURCE_AUTHORITY_REVIEW} AND "objectId"=${sourceId} FOR UPDATE`;
   if(await tx.approval.findFirst({where:{organizationId:org,objectType:SOURCE_AUTHORITY_REVIEW,objectId:sourceId,decision:'PENDING'},select:{id:true}}))
    throw new ConflictException('A source authority decision for '+sourceId+' is already awaiting an independent reviewer');
   const pinned=build(sourceId),digest=sourceAuthorityDigest(pinned);
   const approval=await tx.approval.create({data:{id:randomUUID(),organizationId:org,objectType:SOURCE_AUTHORITY_REVIEW,
    objectId:sourceId,requestedBy:identity.userId,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R3',
    scope:pinned,scopeDigest:digest}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action,
    objectType:SOURCE_AUTHORITY_REVIEW,objectId:sourceId,correlationId:approval.id,
    after:{approvalId:approval.id,scopeDigest:digest,sourceId,family:pinned.family,revoked:pinned.revoked,
     covers:pinned.covers,evidence:pinned.evidence.map(e=>({type:e.type,digest:e.digest})),validUntil:pinned.validUntil,...offline}}});
   return{approvalId:approval.id,sourceId,family:pinned.family,scopeDigest:digest,decision:approval.decision,
    revoked:pinned.revoked,validUntil:pinned.validUntil,awaitingIndependentDecision:true as const,...offline};
  });
 }

 /** Request verification of a provider or finance source, with the evidence that was read. */
 request(identity:VerifiedIdentity,sourceId:unknown,body:unknown,now=new Date()){
  return this.open(identity,sourceId,id=>validateSourceAuthorityRequest(id,body,identity.userId,now),'SOURCE_AUTHORITY_REQUESTED');
 }
 /** Withdraw an authority before it expires. Also an independent decision: the requester cannot confirm it. */
 withdraw(identity:VerifiedIdentity,sourceId:unknown,body:unknown){
  return this.open(identity,sourceId,id=>validateSourceAuthorityWithdrawal(id,body,identity.userId),'SOURCE_AUTHORITY_WITHDRAWAL_REQUESTED');
 }

 async list(identity:VerifiedIdentity,family?:unknown,now=new Date()){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'integrations:view');
   const sources=(await recordsBySource(tx,org)).map(rows=>sourceAuthorityState(rows,rows[0]!.objectId,now))
    .filter(s=>family===undefined||family===null||family===''||s.family===family);
   return{sources,verified:sources.filter(s=>s.verified).map(s=>s.sourceId),...offline};
  });
 }

 async state(identity:VerifiedIdentity,sourceIdRaw:unknown,now=new Date()){
  const sourceId=sourceIdOf(sourceIdRaw),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'integrations:view');
   const rows=await recordsOf(tx,org,sourceId);
   if(!rows.length)throw new NotFoundException('No source authority record exists for '+sourceId);
   return{source:sourceAuthorityState(rows,sourceId,now),...offline};
  });
 }

 /** Verified or not, with the exact reason. Never throws for a missing record. */
 static async stateIn(tx:Tx,organizationId:string,sourceId:string,now=new Date()):Promise<SourceAuthorityState>{
  return sourceAuthorityState(await recordsOf(tx,organizationId,sourceId),sourceId,now);
 }

 /** The one read that refuses an unverified source. Every consumer of a provider or finance figure calls this. */
 static async requireVerifiedIn(tx:Tx,organizationId:string,sourceIdRaw:unknown,purpose:string,now=new Date()){
  const sourceId=sourceIdOf(sourceIdRaw);
  return assertVerifiedSource(await SourceAuthorityService.stateIn(tx,organizationId,sourceId,now),purpose);
 }

 /** Every source of one family that is verified right now. */
 static async verifiedIn(tx:Tx,organizationId:string,family:SourceFamily,now=new Date()){
  return (await recordsBySource(tx,organizationId)).map(rows=>sourceAuthorityState(rows,rows[0]!.objectId,now))
   .filter(s=>s.verified&&s.family===family);
 }
}
