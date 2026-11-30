import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {AGENT_ROSTER} from '@medsol/agent-runtime';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {holdsFine} from './effective-permissions.js';
import {assertVersion,audit,authorize,canonicalAgent,choice,date,exact,identifier,lock,offline,str} from './x1-work-planning-domain.js';

export class AgentRuntimeStudio {
 constructor(private readonly db:PrismaService){}

 async read(actor:VerifiedIdentity,query:unknown){
  const q=exact(query,[],['agentId']),organizationId=actor.organizationId;
  const agentId=q.agentId===undefined?undefined:identifier(q.agentId);
  if(agentId&&!canonicalAgent(agentId))throw new BadRequestException('Unknown canonical agent');
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,actor,'workforce:view');
   const scoped={organizationId,...(agentId?{agentId}:{})};
   const manage=holdsFine(actor,'agents:manage'),teachingAccess=holdsFine(actor,'workforce:manage');
   const [policies,rollouts,evaluations,skills,profiles]=await Promise.all([
    tx.agentDispatchPolicy.findMany({where:scoped,orderBy:{agentId:'asc'},take:40}),
    tx.agentSkillRollout.findMany({where:scoped,orderBy:{createdAt:'desc'},take:100}),
    tx.agentRuntimeEvaluation.findMany({
     where:scoped,orderBy:{recordedAt:'desc'},take:100,select:{
      id:true,recordedAt:true,agentId:true,score:true,status:true,executionId:true,rolloutId:true,evidence:teachingAccess,
     },
    }),
    manage?tx.agentSkillProposal.findMany({
     where:{...scoped,status:'APPROVED_FOR_CODE_RELEASE'},
     select:{id:true,version:true,agentId:true,skillKey:true},orderBy:{createdAt:'desc'},take:100,
    }):null,
    teachingAccess?tx.tenantAgentProfile.findMany({where:scoped,select:{id:true,displayName:true,agentId:true},take:100}):null,
   ]);
   const teaching=profiles?await tx.agentTeachingExample.findMany({
    where:{organizationId,profileId:{in:profiles.map(row=>row.id)}},orderBy:{createdAt:'desc'},take:100,select:{
     id:true,profileId:true,label:true,split:true,status:true,retentionState:true,retentionUntil:true,version:true,
    },
   }):null;
   return {
    roster:AGENT_ROSTER.map(row=>({id:row.id,name:row.name,capabilities:row.capabilities})),
    policies,rollouts,evaluations,skills,teaching,profiles,automaticFineTuning:false,externalToolDispatch:false,...offline,
   };
  });
 }

 async retain(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['retentionUntil']);
  const action=choice(b.action,['SET_EXPIRY','RETIRE'] as const),id=identifier(idInput);
  const org=actor.organizationId,now=new Date();
  const expiry=action==='SET_EXPIRY'?date(b.retentionUntil):null;
  if(action==='RETIRE'&&b.retentionUntil!==undefined)throw new BadRequestException('Retirement does not take an expiry');
  if(expiry&&(expiry<=now||expiry.getTime()-now.getTime()>730*86400000))
   throw new BadRequestException('Choose a future expiry within two years');
  const reason=str(b.reason,1000,3);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'workforce:manage');
   await lock(tx,org,'agent-teaching-retention');
   const row=await tx.agentTeachingExample.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant teaching example not found');
   assertVersion(row,b.expectedVersion);
   if(row.status==='IN_REVIEW')throw new ConflictException('Decide the example review before changing retention');
   if(row.retentionState==='RETIRED')throw new ConflictException('Teaching example is already retired');
   if(action==='SET_EXPIRY'&&row.retentionUntil&&row.retentionUntil<=now)
    throw new ConflictException('Expired examples require a new independent teaching review');
   const changed=await tx.agentTeachingExample.updateMany({
    where:{organizationId:org,id,version:row.version},
    data:{retentionUntil:expiry??row.retentionUntil,retentionState:action==='RETIRE'?'RETIRED':'RETAINED',version:{increment:1}},
   });
   if(changed.count!==1)throw new ConflictException('Teaching example changed');
   await audit(tx,actor,'TEACHING_RETENTION_UPDATED','AgentTeachingExample',id,{
    action,reason,retentionUntil:expiry?.toISOString()??null,sourcePreserved:true,
   });
   return {id,version:row.version+1,action,sourcePreserved:true,automaticFineTuning:false,...offline};
  });
 }
}
