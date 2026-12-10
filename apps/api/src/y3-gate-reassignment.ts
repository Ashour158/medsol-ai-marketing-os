import {ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assignmentPin,assertAssignedReviewer,matchesAssignment,type AssignmentPin} from './wf54-assignment.js';
import {parseWorkControl,type WorkControl} from './wf54-work-control.js';
import {dagOutputPinMatches} from './wf80-dag-output-pin.js';
import {offlineDagDigest,verifyOfflineDagSignature,offlineDagTrust} from './r3g-offline-dag.js';
import {authorize,exact,str,identifier,assertVersion,hash,json,record,audit,offline} from './x1-work-planning-domain.js';
type Gate={organizationId:string;workflowExecutionId:string;gateStepId:string;stepKey:string;releaseDigest:string;requestedBy:string};
const TYPE='Y3_DAG_GATE_REASSIGNED';
type Change={sequence:number;before:AssignmentPin;after:AssignmentPin;actor:string;reason:string;digest:string};
const commandId=(org:string,approvalId:string,sequence:number)=>'y3-assignment-'+hash([org,approvalId,sequence]);
function changed(control:WorkControl,stepKey:string,reviewerUserId:string):WorkControl{
 return {...control,assignments:control.assignments!.map(a=>a.stepKey===stepKey?{stepKey,reviewerUserId}:a)};
}
const digest=(gate:Gate,id:string,change:Omit<Change,'digest'>)=>hash([gate,id,change]);
/** The signed run metadata remains immutable. Only the existing pending gate's reviewer
 * may change; each transition is chained to the original assignment and recorded in the
 * canonical command-receipt ledger. Any malformed history fails closed. */
export async function assignmentControlIn(tx:Prisma.TransactionClient,gate:Gate,raw:unknown,approvalId:string){
 let control=parseWorkControl(raw);
 const rows=await tx.commandReceipt.findMany({where:{organizationId:gate.organizationId,commandType:TYPE,
  correlationId:approvalId},take:21});
 if(rows.length>20)throw new ConflictException('Gate reassignment limit exceeded');
 if(!rows.length)return {control,count:0};
 if(!control||!assignmentPin(gate,control))throw new ConflictException('Original assignment missing');
 const changes=rows.map(row=>({row,change:record(row.response) as unknown as Change})).sort((a,b)=>a.change.sequence-b.change.sequence);
 for(let i=0;i<changes.length;i++){
  const {row,change}=changes[i]!;
  if(change.sequence!==i+1||row.commandId!==commandId(gate.organizationId,approvalId,i+1)||row.status!=='COMPLETED')
   throw new ConflictException('Invalid gate reassignment sequence');
  const {digest:proof,...details}=change;
  const original=assignmentPin(gate,control);
  if(!original||hash(original)!==hash(change.before)||!change.actor||!change.reason||proof!==digest(gate,approvalId,details))
   throw new ConflictException('Invalid gate reassignment evidence');
  control=changed(control,gate.stepKey,identifier(change.after.reviewerUserId));
  if(hash(assignmentPin(gate,control))!==hash(change.after))throw new ConflictException('Invalid replacement assignment pin');
 }
 return {control,count:changes.length};
}
export async function matchesCurrentAssignment(tx:Prisma.TransactionClient,gate:Gate,raw:unknown,
 approvalId:string,scope:unknown,output:unknown,reviewer:string|null){
 try{
  const resolved=await assignmentControlIn(tx,gate,raw,approvalId);
  return matchesAssignment(gate,resolved.control??undefined,scope,output,reviewer);
 }catch(e){
  if(e instanceof ConflictException||e instanceof ForbiddenException||e instanceof Error&&e.constructor===Error)return false;
  throw e;
 }
}
export async function reassignPendingGate(db:PrismaService,a:VerifiedIdentity,id:string,raw:unknown){
 const b=exact(raw,['expectedVersion','approvalId','reviewerUserId','reason']),org=a.organizationId;
 const approvalId=identifier(b.approvalId),reviewerUserId=identifier(b.reviewerUserId),reason=str(b.reason,2000,3);
 return withMarketingTenant(db,org,async tx=>{
  await authorize(tx,a,'tasks:manage');
  await authorize(tx,a,'approvals:decide');
  await tx.$queryRaw`SELECT "id" FROM "Approval" WHERE "organizationId"=${org} AND "id"=${approvalId} FOR UPDATE`;
  const approval=await tx.approval.findFirst({where:{organizationId:org,id:approvalId,objectType:'BlueprintWorkflowStep'}});
  if(!approval||approval.workflowExecutionId!==identifier(id))throw new NotFoundException('Pending gate not found');
  await tx.$queryRaw`SELECT "id" FROM "WorkflowExecution" WHERE "organizationId"=${org} AND "id"=${id} FOR UPDATE`;
  const workflow=await tx.workflowExecution.findFirst({where:{organizationId:org,id,workflowType:'BLUEPRINT_OFFLINE_DAG'}});
  if(!workflow)throw new NotFoundException('Workflow not found');
  assertVersion(workflow,b.expectedVersion);
  if(approval.decision!=='PENDING'||approval.decidedBy||approval.requiredSteps!==null||approval.stepVotes!==null||
     workflow.status!=='WAITING_APPROVAL'||(workflow.leaseExpiresAt&&workflow.leaseExpiresAt>new Date()))
   throw new ConflictException('Unleased pending single-review gate required');
  const step=await tx.workflowStepExecution.findFirst({where:{organizationId:org,workflowExecutionId:id,
   stepKey:approval.objectId,status:'WAITING_APPROVAL'}});
  if(!step||workflow.currentStep!==step.stepKey)throw new ConflictException('Current waiting step required');
  const input=record(workflow.input),scope=record(approval.scope),output=record(step.output);
  if(scope.stepId!==step.id||scope.nodeId!==step.stepKey||scope.releaseDigest!==input.releaseDigest||
     approval.scopeDigest!==input.releaseDigest||scope.deploymentId!==input.deploymentId||
     output.approvalId!==approval.id||approval.requestedBy!==input.requestedBy||
     scope.externalEffectsAuthorized!==false||typeof input.releaseDigest!=='string'||typeof input.requestedBy!=='string')
   throw new ConflictException('Exact signed gate scope required');
  const release=await tx.blueprintDeployment.findFirst({where:{organizationId:org,id:identifier(input.deploymentId),
   status:{in:['APPROVED','ACTIVE','SUPERSEDED']}}});
  if(!release||release.digest!==input.releaseDigest||offlineDagDigest(release.manifest)!==release.digest||
     !verifyOfflineDagSignature(release.manifest,release.signature,release.signerKeyId,offlineDagTrust()))
   throw new ConflictException('Pinned DAG release no longer trusted');
  // Close-out Z4: the output pin binds the output gate, while the assignment binds reviewer metadata separately.
  const outputGate={organizationId:org,workflowExecutionId:id,gateStepId:step.id,releaseDigest:input.releaseDigest};
  const gate={...outputGate,stepKey:step.stepKey,requestedBy:input.requestedBy};
  const rows=await tx.workflowStepExecution.findMany({where:{organizationId:org,workflowExecutionId:id}});
  if(!dagOutputPinMatches(outputGate,rows,scope,output,input.outputPinRequired===true))
   throw new ConflictException('Output pin changed; reassignment refused');
  const resolved=await assignmentControlIn(tx,gate,input.workControl,approval.id);
  const before=assignmentPin(gate,resolved.control);
  if(!before||!resolved.control||resolved.count>=20||!matchesAssignment(gate,resolved.control,scope,output,before.reviewerUserId))
   throw new ConflictException('Existing exact assignment required');
  if(before.reviewerUserId===reviewerUserId||reviewerUserId===a.userId||a.userId===gate.requestedBy)
   throw new ForbiddenException('Independent manager and different eligible reviewer required');
  await assertAssignedReviewer(tx,org,gate.requestedBy,reviewerUserId);
  const reviewer=await tx.user.findFirstOrThrow({where:{organizationId:org,id:reviewerUserId,disabledAt:null}});
  if(!reviewer.oidcSubject)throw new ForbiddenException('Active OIDC reviewer required');
  await authorize(tx,{organizationId:org,userId:reviewer.id,email:reviewer.email,subject:reviewer.oidcSubject,role:reviewer.role},
   'approvals:decide');
  const next=changed(resolved.control,gate.stepKey,reviewerUserId);
  const after=assignmentPin(gate,next)!;
  const details={sequence:resolved.count+1,before,after,actor:a.userId,reason};
  const change={...details,digest:digest(gate,approval.id,details)};
  await tx.commandReceipt.create({data:{organizationId:org,commandId:commandId(org,approval.id,details.sequence),
   commandType:TYPE,correlationId:approval.id,status:'COMPLETED',response:json(change)}});
  await tx.approval.update({where:{id:approval.id},data:{scope:json({...scope,assignmentPin:after})}});
  await tx.workflowStepExecution.update({where:{id:step.id},data:{output:json({...output,assignmentPin:after})}});
  const updated=await tx.workflowExecution.update({where:{id},data:{version:{increment:1}}});
  await audit(tx,a,'Y3_GATE_REASSIGNED','WorkflowExecution',id,{approvalId,stepId:step.id,change});
  return {workflowId:id,version:updated.version,reviewerUserId,approvalId,...offline};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
