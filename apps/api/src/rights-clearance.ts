import {ConflictException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';

/**
 * Close-out Z3 (E43, E13): the single rights owner every release path asks before anything leaves review.
 * Rights are checked asset-wide: a right attached to any revision of an asset binds every revision of it
 * (derivatives, trims and renders inherit the source's rights). A release is refused when:
 *  - an asset revision's own rights window has closed;
 *  - an attached right is expired, withdrawn or not granted, or its use is flagged for review;
 *  - a territory is named and the attached rights for that object do not cover it.
 * Objects with no attachments are not rights-bound and are not blocked here (their own approvals still apply).
 */
export type RightsTargets={assetRevisionIds?:readonly string[];collateralIds?:readonly string[];campaignIds?:readonly string[]};
export type RightsUse={territory?:string|null};
export type RightsClearance={clear:boolean;reasons:string[];checkedAttachments:number;externalEffectsAuthorized:false};

const norm=(v:string)=>v.trim().toUpperCase();

export async function rightsClearance(tx:Prisma.TransactionClient,org:string,targets:RightsTargets,use:RightsUse={},now=new Date()):Promise<RightsClearance>{
 const reasons:string[]=[];
 const revisionIds=[...new Set(targets.assetRevisionIds??[])];
 const revisions=revisionIds.length?await tx.creativeAssetRevision.findMany({where:{organizationId:org,id:{in:revisionIds}},select:{id:true,assetId:true,rightsExpiresAt:true}}):[];
 for(const r of revisions)if(r.rightsExpiresAt<=now)reasons.push('Rights window of asset revision '+r.id+' closed on '+r.rightsExpiresAt.toISOString().slice(0,10));
 for(const id of revisionIds)if(!revisions.some(r=>r.id===id))reasons.push('Asset revision '+id+' not found');
 // Asset-wide: every revision of the same assets shares their attached rights.
 const assetIds=[...new Set(revisions.map(r=>r.assetId))];
 const siblings=assetIds.length?(await tx.creativeAssetRevision.findMany({where:{organizationId:org,assetId:{in:assetIds}},select:{id:true}})).map(r=>r.id):[];
 const or:Prisma.RightsAttachmentWhereInput[]=[];
 if(siblings.length)or.push({targetType:'ASSET_REVISION',targetId:{in:siblings}});
 if(targets.collateralIds?.length)or.push({targetType:'COLLATERAL',targetId:{in:[...targets.collateralIds]}});
 if(targets.campaignIds?.length)or.push({targetType:'CAMPAIGN',targetId:{in:[...targets.campaignIds]}});
 const attachments=or.length?await tx.rightsAttachment.findMany({where:{organizationId:org,status:{in:['ACTIVE','REVIEW_REQUIRED']},OR:or},take:1000}):[];
 const records=attachments.length?await tx.creativeRightsRecord.findMany({where:{organizationId:org,id:{in:[...new Set(attachments.map(x=>x.rightsRecordId))]}},
  select:{id:true,title:true,status:true,expiresAt:true}}):[];
 for(const rec of records){
  const uses=attachments.filter(x=>x.rightsRecordId===rec.id);
  if(uses.some(u=>u.status==='REVIEW_REQUIRED'))reasons.push('Use of “'+rec.title+'” is flagged for rights review');
  if(rec.status!=='GRANTED')reasons.push('Rights “'+rec.title+'” are '+rec.status.toLowerCase().replace(/_/g,' '));
  else if(!rec.expiresAt||rec.expiresAt<=now)reasons.push('Rights “'+rec.title+'” have expired');
  if(use.territory&&!uses.some(u=>norm(u.territory)===norm(use.territory!)||norm(u.territory)==='ALL'))
   reasons.push('Rights “'+rec.title+'” do not cover territory '+use.territory);
 }
 return{clear:!reasons.length,reasons:[...new Set(reasons)],checkedAttachments:attachments.length,externalEffectsAuthorized:false};
}

export async function assertRightsClear(tx:Prisma.TransactionClient,org:string,targets:RightsTargets,use:RightsUse={},now=new Date()){
 const c=await rightsClearance(tx,org,targets,use,now);
 if(!c.clear)throw new ConflictException('Rights do not allow this release: '+c.reasons.join('; '));
 return c;
}

/**
 * Close-out Z3: expiry sweep owned here and shared by the manual Y6 sweep and the scheduled cadence sweep.
 * Granted rights past their end date become EXPIRED and every active use is flagged for review.
 */
export async function expireDueRights(tx:Prisma.TransactionClient,org:string,actor:{type:'HUMAN'|'SYSTEM';id:string},now=new Date()){
 const expired=await tx.creativeRightsRecord.findMany({where:{organizationId:org,status:'GRANTED',expiresAt:{lte:now}},select:{id:true},take:500});
 let flagged=0;
 for(const r of expired){
  const changed=await tx.creativeRightsRecord.updateMany({where:{organizationId:org,id:r.id,status:'GRANTED'},data:{status:'EXPIRED',version:{increment:1}}});
  if(changed.count!==1)continue;
  const f=await tx.rightsAttachment.updateMany({where:{organizationId:org,rightsRecordId:r.id,status:'ACTIVE'},data:{status:'REVIEW_REQUIRED',version:{increment:1}}});
  flagged+=f.count;
  await tx.auditEvent.create({data:{organizationId:org,actorType:actor.type,actorId:actor.id,action:'RIGHTS_EXPIRED',objectType:'CreativeRightsRecord',objectId:r.id,
   correlationId:r.id,after:{attachmentsFlagged:f.count,externalEffectsAuthorized:false}}});
 }
 return{expired:expired.length,attachmentsFlagged:flagged};
}

/**
 * Close-out Z3 (WF60): evergreen sweep. Approved derivatives past their review date return to review
 * (they are never deleted or auto-refreshed); the change is audited as a system action.
 */
export async function evergreenSweep(tx:Prisma.TransactionClient,org:string,now=new Date()){
 const due=await tx.contentDerivative.findMany({where:{organizationId:org,status:'APPROVED',reviewDueAt:{lte:now}},select:{id:true,kind:true},take:500});
 let flagged=0;
 for(const d of due){
  const c=await tx.contentDerivative.updateMany({where:{organizationId:org,id:d.id,status:'APPROVED'},data:{status:'REVIEW_REQUIRED',version:{increment:1}}});
  if(c.count!==1)continue;
  flagged++;
  await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'evergreen-sweep',action:'DERIVATIVE_REVIEW_DUE',objectType:'ContentDerivative',
   objectId:d.id,correlationId:d.id,after:{kind:d.kind,externalEffectsAuthorized:false}}});
 }
 return{flagged};
}
