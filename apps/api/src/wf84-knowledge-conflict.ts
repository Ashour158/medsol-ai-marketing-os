import type {Prisma} from '@prisma/client';

/** WF84: an independently reviewed REPORTS_CONFLICT edge is a hold, not an
 * adjudication or a new truth authority. Both endpoints must be visible to
 * the same agent; never disclose a hidden counterpart. The existing tenant
 * transaction and KnowledgeRelation owner remain authoritative.
 */
export async function findReviewedKnowledgeConflict(tx:Prisma.TransactionClient,
 organizationId:string,agentId:string,documentIds:readonly string[],now=new Date()){
 const ids=[...new Set(documentIds)].sort();
 if(!ids.length)return null;
 if(!organizationId||!agentId||ids.length>11||ids.some(id=>typeof id!=='string'||!id))
  throw Error('Invalid bounded knowledge conflict scope');
 const eligible:Prisma.KnowledgeDocumentWhereInput={organizationId,status:'REVIEWED',
  accessMode:'AGENT_SCOPED',agentScope:{has:agentId},
  OR:[{expiresAt:null},{expiresAt:{gt:now}}]};
 const edge=await tx.knowledgeRelation.findFirst({where:{
  organizationId,status:'REVIEWED',relationType:'REPORTS_CONFLICT',
  reviewedBy:{not:null},reviewedAt:{not:null},
  OR:[{fromDocumentId:{in:ids}},{toDocumentId:{in:ids}}],
  fromDocument:eligible,toDocument:eligible
 },orderBy:{id:'asc'},select:{id:true,fromDocumentId:true,toDocumentId:true,
  noteDigest:true,fromDocument:{select:{contentDigest:true}},
  toDocument:{select:{contentDigest:true}}}});
 if(!edge)return null;
 return{status:'UNRESOLVED_REVIEWED_CONFLICT' as const,edgeId:edge.id,
  fromDocumentId:edge.fromDocumentId,toDocumentId:edge.toDocumentId,
  fromSourceDigest:edge.fromDocument.contentDigest,toSourceDigest:edge.toDocument.contentDigest,
  noteDigest:edge.noteDigest,reviewRequired:true as const,
  authoritativeTruthSelected:false as const,externalEffectsAuthorized:false as const};
}
