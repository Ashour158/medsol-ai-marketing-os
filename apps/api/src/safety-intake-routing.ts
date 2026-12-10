import type {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {assignedRole,fallbackFinePermissions} from './effective-permissions.js';
import {detectSafetySignals} from './k6-quality.js';
import {json,lock,offline} from './x1-work-planning-domain.js';

export function safetySpecialist(member:{id:string;role:string;tenantRole?:{status:string;permissions:unknown}|null;
 tenantRoleDefinitionId?:string|null;templateKey?:string|null;brandIds?:unknown}){
 if(member.brandIds!==null&&member.brandIds!==undefined)return false;
 const requiresRole=process.env.MARKETING_REQUIRE_TENANT_ROLE==='true'&&!['ADMIN','SUPER_ADMIN'].includes(member.role.toUpperCase());
 return (!requiresRole||!!assignedRole(member))&&fallbackFinePermissions(member).includes('quality:manage');
}

export async function safetySpecialists(tx:Prisma.TransactionClient,organizationId:string,role?:string){
 const members=await tx.user.findMany({where:{
  organizationId,disabledAt:null,oidcSubject:{not:null},...(role?{role}:{}),
 },select:{id:true,role:true,brandIds:true,tenantRoleDefinitionId:true,templateKey:true,tenantRole:{select:{status:true,permissions:true}}},
 orderBy:{id:'asc'},take:500});
 return members.filter(safetySpecialist);
}

export function canTakeOverSafety(
 row:{status:string;dueAt:Date|null;actions:unknown;createdBy:string;ownerUserId:string|null},
 member:{id:string;role:string},now:Date,
){
 if(row.status!=='REPORTED'||!row.dueAt||row.dueAt>now||member.id===row.createdBy||member.id===row.ownerUserId)return false;
 const receipt=Array.isArray(row.actions)?row.actions[0] as {routingRole?:unknown}|undefined:undefined;
 return typeof receipt?.routingRole!=='string'||receipt.routingRole===member.role;
}

type SafetySource={
 organizationId:string;actorId:string;sourceRef:string|null;text:string;
 force?:boolean;severity?:string;keepText?:boolean;
};

export async function captureSafetyCase(tx:Prisma.TransactionClient,input:SafetySource,now=new Date()){
 const screen=detectSafetySignals(input.text);
 if(!screen.escalate&&!input.force)return null;
 const {organizationId,actorId}=input;
 if(input.sourceRef){
  await lock(tx,organizationId,'safety-source:'+input.sourceRef);
  const existing=await tx.qualityCase.findFirst({where:{organizationId,kind:'SAFETY',sourceRef:input.sourceRef}});
  if(existing)return {row:existing,replayed:true};
 }
 const procedure=await tx.safetyProcedure.findFirst({where:{organizationId,status:'APPROVED'},orderBy:{createdAt:'desc'}});
 const specialists=procedure?await safetySpecialists(tx,organizationId,procedure.routingRole):[];
 const ownerUserId=specialists.find(member=>member.id!==actorId)?.id??null;
 const fields=Array.isArray(procedure?.intakeFields)?procedure.intakeFields:[];
 const keepText=input.keepText!==false&&(!procedure||fields.includes('description'));
 const description=keepText?input.text.trim().slice(0,2000):screen.signals.join(', ')||'An operator flagged this source for specialist review.';
 const severity=screen.severity==='CRITICAL'||input.severity==='CRITICAL'?'CRITICAL':'HIGH';
 const dueMinutes=Math.min(severity==='CRITICAL'?240:1440,procedure?.maxForwardMinutes??1440);
 const row=await tx.qualityCase.create({data:{
  organizationId,kind:'SAFETY',status:'REPORTED',sourceRef:input.sourceRef,title:'Possible safety signal',description,severity,
  createdBy:actorId,ownerUserId,createdAt:now,escalatedAt:now,dueAt:new Date(now.getTime()+dueMinutes*60_000),
  actions:json([{receiptAt:now.toISOString(),procedureId:procedure?.id??null,procedureVersion:procedure?.version??null,
   routingRole:procedure?.routingRole??null}]),
 }});
 await tx.auditEvent.create({data:{
  organizationId,actorType:'HUMAN',actorId,action:'QUALITY_CASE_OPENED',objectType:'QualityCase',objectId:row.id,correlationId:randomUUID(),
  after:{kind:'SAFETY',sourceRef:input.sourceRef,ownerUserId,procedureId:procedure?.id??null,receivedAt:now.toISOString(),...offline},
 }});
 return {row,replayed:false};
}
