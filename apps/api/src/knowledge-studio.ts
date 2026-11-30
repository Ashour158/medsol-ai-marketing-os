import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {holdsFine} from './effective-permissions.js';
import {authorize,exact,offline} from './x1-work-planning-domain.js';

export function readKnowledgeStudio(db:PrismaService,identity:VerifiedIdentity,raw:unknown,now=new Date()){
 exact(raw,[]);
 const organizationId=identity.organizationId;
 return withMarketingTenant(db,organizationId,async tx=>{
  await authorize(tx,identity,'knowledge:view');
  const where={organizationId};
  const workforce=holdsFine(identity,'workforce:view');
  const agentLibrary=workforce&&holdsFine(identity,'agents:view');
  const conflicts=holdsFine(identity,'knowledge:manage');
  const canReadPrompts=agentLibrary&&holdsFine(identity,'agents:manage');
  const [reviewQueue,documents,examples,profiles,skills,conflictHolds]=await Promise.all([
   tx.knowledgeDocument.count({where:{...where,status:'QUARANTINED'}}),
   tx.knowledgeDocument.findMany({
    where:{...where,status:'REVIEWED',accessMode:'AGENT_SCOPED',OR:[{expiresAt:null},{expiresAt:{gt:now}}]},
    select:{id:true,title:true,agentScope:true,reviewedAt:true,expiresAt:true},orderBy:[{reviewedAt:'desc'},{id:'asc'}],take:101,
   }),
   workforce?tx.agentTeachingExample.findMany({
    where:{...where,status:'APPROVED'},select:{id:true,profileId:true,label:true,split:true,version:true},
    orderBy:[{updatedAt:'desc'},{id:'asc'}],take:101,
   }):[],
   agentLibrary?tx.tenantAgentProfile.findMany({
    where,select:{id:true,agentId:true,displayName:true,status:true,version:true,instructions:canReadPrompts},
    orderBy:[{updatedAt:'desc'},{id:'asc'}],take:101,
   }):[],
   agentLibrary?tx.agentSkillProposal.findMany({
    where,select:{id:true,agentId:true,skillKey:true,status:true,version:true},orderBy:[{createdAt:'desc'},{id:'asc'}],take:101,
   }):[],
   conflicts?tx.knowledgeRelation.count({where:{...where,relationType:'REPORTS_CONFLICT',status:{in:['PROPOSED','REVIEWED']}}}):null,
  ]);
  return {
   reviewQueue,corpus:documents.slice(0,100),teachingExamples:workforce?examples.slice(0,100):null,
   profiles:agentLibrary?profiles.slice(0,100):null,skills:agentLibrary?skills.slice(0,100):null,conflictHolds,
   windowCapped:[documents,examples,profiles,skills].some(rows=>rows.length>100),
   automaticTraining:false,...offline,
  };
 });
}
