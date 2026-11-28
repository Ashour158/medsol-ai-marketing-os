import {createHash} from 'node:crypto';
import {ForbiddenException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import {parseWorkControl,type WorkControl} from './wf54-work-control.js';

type Gate={organizationId:string;workflowExecutionId:string;gateStepId:string;stepKey:string;releaseDigest:string;requestedBy:string};
export type AssignmentPin={schema:'medsol.wf54-assignment.v1';reviewerUserId:string;digest:string};
const field=(raw:unknown,key:string):unknown=>raw&&typeof raw==='object'&&!Array.isArray(raw)?(raw as Record<string,unknown>)[key]:undefined;

/** A reviewer assignment restricts the existing approval, never grants authority. */
export async function assertAssignedReviewer(tx:Prisma.TransactionClient,organizationId:string,requestedBy:string,reviewerUserId:string){
 if(!requestedBy||requestedBy===reviewerUserId)throw new ForbiddenException('Independent assigned reviewer required');
 const reviewer=await tx.user.findFirst({where:{id:reviewerUserId,organizationId,disabledAt:null},select:{id:true,role:true,email:true,oidcSubject:true}});
 if(!reviewer?.oidcSubject||!['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO'].includes(reviewer.role.toUpperCase()))
  throw new ForbiddenException('Assigned reviewer lacks active tenant OIDC approval role');
 await assertActorPermissionInTenantTransaction(tx,{organizationId,userId:reviewer.id,role:reviewer.role,email:reviewer.email,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
}
export function assignmentPin(gate:Gate,control:WorkControl|null):AssignmentPin|null{
 const reviewerUserId=control?.assignments?.find(a=>a.stepKey===gate.stepKey)?.reviewerUserId;
 if(!reviewerUserId)return null;
 if(!gate.requestedBy||gate.requestedBy===reviewerUserId)throw Error('Invalid independent assignment');
 const schema='medsol.wf54-assignment.v1' as const;
 const digest='sha256:'+createHash('sha256').update(JSON.stringify([schema,gate.organizationId,gate.workflowExecutionId,gate.gateStepId,gate.stepKey,gate.releaseDigest,gate.requestedBy,reviewerUserId])).digest('hex');
 return{schema,reviewerUserId,digest};
}
export function matchesAssignment(gate:Gate,rawControl:unknown,scope:unknown,output:unknown,reviewerUserId:string|null):boolean{
 try{
  const expected=assignmentPin(gate,parseWorkControl(rawControl));
  const a=field(scope,'assignmentPin'),b=field(output,'assignmentPin');
  if(!expected)return a===undefined&&b===undefined;
  const matches=(raw:unknown)=>field(raw,'schema')===expected.schema&&field(raw,'digest')===expected.digest&&field(raw,'reviewerUserId')===expected.reviewerUserId&&Object.keys(raw as object).length===3;
  return reviewerUserId===expected.reviewerUserId&&matches(a)&&matches(b);
 }catch{return false;}
}
