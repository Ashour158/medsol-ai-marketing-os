import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {ORG_UNIT_KINDS,lineManagerOf,wouldCreateReportingCycle,wouldCreateUnitCycle,type OrgPerson,type OrgUnitNode} from './org-structure.js';

type Tx=Prisma.TransactionClient;
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const MAX_DELEGATION_DAYS=90;
const object=(raw:unknown):Record<string,unknown>=>{if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Object body required');return raw as Record<string,unknown>;};
const exact=(b:Record<string,unknown>,keys:string[])=>{const extra=Object.keys(b).filter(k=>!keys.includes(k));if(extra.length)throw new BadRequestException('Unknown fields: '+extra.join(', '));};
const id=(v:unknown,label:string)=>{if(typeof v!=='string'||!ID.test(v))throw new BadRequestException('Valid '+label+' required');return v;};
const optionalId=(v:unknown,label:string)=>v===null||v===undefined||v===''?null:id(v,label);
const text=(v:unknown,label:string,min:number,max:number)=>{const t=typeof v==='string'?v.trim():'';if(t.length<min||t.length>max)throw new BadRequestException(label+' must be '+min+'–'+max+' characters');return t;};
const when=(v:unknown,label:string)=>{const d=typeof v==='string'?new Date(v):null;if(!d||Number.isNaN(d.getTime()))throw new BadRequestException('Valid '+label+' date required');return d;};

/**
 * R5b (WF01, WF22, E25): departments, teams and branches with their heads; each person's unit and direct manager; and
 * time-boxed approval delegation for absences. Approval routing reads this structure; ApprovalService stays the only
 * approval engine, and delegation never grants a permission the delegate does not already hold.
 */
@Injectable()
export class OrgStructureService{
 constructor(private readonly db:PrismaService){}
 private async permissions(tx:Tx,actor:VerifiedIdentity){
  const e=await resolveEffectivePermissions(tx,actor);
  if(e.brandScope!=='ALL')throw new ForbiddenException('Organization structure needs company-wide access');
  return e.permissions as readonly string[];
 }
 private async need(tx:Tx,actor:VerifiedIdentity,permission:string){
  if(!(await this.permissions(tx,actor)).includes(permission))throw new ForbiddenException('Marketing permission denied: '+permission);
 }
 private audit(tx:Tx,actor:VerifiedIdentity,action:string,objectType:string,objectId:string,after:Record<string,unknown>,before?:Record<string,unknown>){
  return tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action,objectType,objectId,
   correlationId:randomUUID(),after:after as Prisma.InputJsonValue,...(before?{before:before as Prisma.InputJsonValue}:{})}});
 }
 private async graph(tx:Tx,org:string){
  const [people,units]=await Promise.all([
   tx.user.findMany({where:{organizationId:org},select:{id:true,email:true,name:true,role:true,managerUserId:true,orgUnitId:true,disabledAt:true},orderBy:{email:'asc'},take:5000}),
   tx.orgUnit.findMany({where:{organizationId:org},orderBy:{name:'asc'},take:2000})]);
  return{people,units,peopleMap:new Map<string,OrgPerson>(people.map(p=>[p.id,p])),unitMap:new Map<string,OrgUnitNode>(units.map(u=>[u.id,u]))};
 }
 private async activeUser(tx:Tx,org:string,userId:string,label:string){
  const u=await tx.user.findFirst({where:{organizationId:org,id:userId,disabledAt:null},select:{id:true}});
  if(!u)throw new NotFoundException(label+' is not an active user in this company');
 }

 view(actor:VerifiedIdentity){
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await this.need(tx,actor,'users:view');
   const g=await this.graph(tx,actor.organizationId);
   const now=new Date();
   const delegations=await tx.approvalDelegation.findMany({where:{organizationId:actor.organizationId,OR:[{status:'ACTIVE',endsAt:{gt:now}},{createdAt:{gt:new Date(now.getTime()-90*86_400_000)}}]},orderBy:{startsAt:'desc'},take:200});
   return{
    units:g.units.map(u=>({id:u.id,name:u.name,kind:u.kind,parentId:u.parentId,managerUserId:u.managerUserId,status:u.status,version:u.version,
     members:g.people.filter(p=>p.orgUnitId===u.id&&!p.disabledAt).length})),
    people:g.people.map(p=>({id:p.id,email:p.email,name:p.name,role:p.role,orgUnitId:p.orgUnitId,managerUserId:p.managerUserId,disabled:!!p.disabledAt,
     lineManagerUserId:lineManagerOf(p.id,g.peopleMap,g.unitMap)})),
    delegations:delegations.map(d=>({...d,current:d.status==='ACTIVE'&&d.startsAt<=now&&now<d.endsAt})),
    unitKinds:ORG_UNIT_KINDS,
   };
  });
 }

 saveUnit(actor:VerifiedIdentity,raw:unknown){
  const b=object(raw);exact(b,['id','name','kind','parentId','managerUserId','expectedVersion']);
  const unitId=optionalId(b.id,'unit'),name=text(b.name,'Name',2,120),parentId=optionalId(b.parentId,'parent unit'),managerUserId=optionalId(b.managerUserId,'unit head');
  if(!ORG_UNIT_KINDS.includes(b.kind as typeof ORG_UNIT_KINDS[number]))throw new BadRequestException('Kind must be one of '+ORG_UNIT_KINDS.join(', '));
  const kind=b.kind as string;
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await this.need(tx,actor,'users:manage');
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'org-structure:'+actor.organizationId}))`;
   const g=await this.graph(tx,actor.organizationId);
   if(parentId){const p=g.unitMap.get(parentId);if(!p||p.status!=='ACTIVE')throw new NotFoundException('Parent unit not found');}
   if(managerUserId)await this.activeUser(tx,actor.organizationId,managerUserId,'Unit head');
   if(g.units.some(u=>u.name.toLowerCase()===name.toLowerCase()&&u.id!==unitId))throw new ConflictException('A unit with this name already exists');
   if(!unitId){
    const unit=await tx.orgUnit.create({data:{organizationId:actor.organizationId,name,kind,parentId,managerUserId,createdBy:actor.userId}});
    await this.audit(tx,actor,'ORG_UNIT_CREATED','OrgUnit',unit.id,{name,kind,parentId,managerUserId});
    return unit;
   }
   const current=g.units.find(u=>u.id===unitId);
   if(!current)throw new NotFoundException('Unit not found');
   if(current.status!=='ACTIVE')throw new ConflictException('Archived units cannot be changed');
   if(b.expectedVersion!==undefined&&b.expectedVersion!==current.version)throw new ConflictException('This unit changed; refresh and try again');
   if(wouldCreateUnitCycle(g.unitMap,unitId,parentId))throw new BadRequestException('A unit cannot sit inside itself or one of its own sub-units');
   const n=await tx.orgUnit.updateMany({where:{organizationId:actor.organizationId,id:unitId,version:current.version},data:{name,kind,parentId,managerUserId,version:{increment:1}}});
   if(n.count!==1)throw new ConflictException('This unit changed; refresh and try again');
   await this.audit(tx,actor,'ORG_UNIT_UPDATED','OrgUnit',unitId,{name,kind,parentId,managerUserId},{name:current.name,kind:current.kind,parentId:current.parentId,managerUserId:current.managerUserId});
   return tx.orgUnit.findFirstOrThrow({where:{organizationId:actor.organizationId,id:unitId}});
  });
 }

 archiveUnit(actor:VerifiedIdentity,unitIdRaw:string,raw:unknown){
  const unitId=id(unitIdRaw,'unit');const b=object(raw??{});exact(b,['reason']);
  const reason=text(b.reason,'Reason',5,500);
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await this.need(tx,actor,'users:manage');
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'org-structure:'+actor.organizationId}))`;
   const unit=await tx.orgUnit.findFirst({where:{organizationId:actor.organizationId,id:unitId}});
   if(!unit)throw new NotFoundException('Unit not found');
   if(unit.status!=='ACTIVE')return{id:unitId,archived:true,replay:true};
   const [children,members]=await Promise.all([
    tx.orgUnit.count({where:{organizationId:actor.organizationId,parentId:unitId,status:'ACTIVE'}}),
    tx.user.count({where:{organizationId:actor.organizationId,orgUnitId:unitId,disabledAt:null}})]);
   if(children||members)throw new ConflictException('Move its '+members+' member(s) and '+children+' sub-unit(s) first');
   await tx.orgUnit.updateMany({where:{organizationId:actor.organizationId,id:unitId,version:unit.version},data:{status:'ARCHIVED',version:{increment:1}}});
   await this.audit(tx,actor,'ORG_UNIT_ARCHIVED','OrgUnit',unitId,{status:'ARCHIVED',reason});
   return{id:unitId,archived:true,replay:false};
  });
 }

 setReporting(actor:VerifiedIdentity,userIdRaw:string,raw:unknown){
  const userId=id(userIdRaw,'user');const b=object(raw);exact(b,['orgUnitId','managerUserId']);
  const orgUnitId=optionalId(b.orgUnitId,'unit'),managerUserId=optionalId(b.managerUserId,'manager');
  if(managerUserId===userId)throw new BadRequestException('A person cannot be their own manager');
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await this.need(tx,actor,'users:manage');
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'org-structure:'+actor.organizationId}))`;
   const g=await this.graph(tx,actor.organizationId);
   const person=g.peopleMap.get(userId);if(!person)throw new NotFoundException('User not found in this company');
   if(orgUnitId){const u=g.unitMap.get(orgUnitId);if(!u||u.status!=='ACTIVE')throw new NotFoundException('Unit not found');}
   if(managerUserId)await this.activeUser(tx,actor.organizationId,managerUserId,'Manager');
   if(wouldCreateReportingCycle(g.peopleMap,userId,managerUserId))throw new BadRequestException('That would make someone report to themselves');
   await tx.user.update({where:{organizationId_id:{organizationId:actor.organizationId,id:userId}},data:{orgUnitId,managerUserId}});
   await this.audit(tx,actor,'USER_REPORTING_CHANGED','User',userId,{orgUnitId,managerUserId},{orgUnitId:person.orgUnitId,managerUserId:person.managerUserId});
   return{id:userId,orgUnitId,managerUserId};
  });
 }

 /** Your delegations as delegator or delegate (anyone who approves may see who covers for them). */
 myDelegations(actor:VerifiedIdentity){
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await this.permissions(tx,actor);
   return tx.approvalDelegation.findMany({where:{organizationId:actor.organizationId,OR:[{delegatorUserId:actor.userId},{delegateUserId:actor.userId}]},orderBy:{startsAt:'desc'},take:100});
  });
 }

 delegate(actor:VerifiedIdentity,raw:unknown){
  const b=object(raw);exact(b,['delegatorUserId','delegateUserId','delegateEmail','startsAt','endsAt','reason']);
  // Approvers may not see the user list: they can name their cover by work email instead of an id.
  const email=typeof b.delegateEmail==='string'?b.delegateEmail.trim().toLowerCase():'';
  if(!b.delegateUserId&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new BadRequestException('Choose the person who covers your approvals');
  const delegatorUserId=optionalId(b.delegatorUserId,'delegator')??actor.userId;
  const startsAt=when(b.startsAt,'start'),endsAt=when(b.endsAt,'end'),reason=text(b.reason,'Reason',5,500);
  if(endsAt<=startsAt||endsAt<=new Date())throw new BadRequestException('The cover must end after it starts, and in the future');
  if(endsAt.getTime()-startsAt.getTime()>MAX_DELEGATION_DAYS*86_400_000)throw new BadRequestException('Cover can last at most '+MAX_DELEGATION_DAYS+' days');
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   const mine=await this.permissions(tx,actor);
   // Your own cover needs approval authority; arranging cover for someone else is an administrator action.
   if(delegatorUserId===actor.userId?!mine.some(p=>p.endsWith(':approve')||p==='approvals:decide'):!mine.includes('users:manage'))
    throw new ForbiddenException('You cannot arrange approval cover for this person');
   const delegateUserId=b.delegateUserId?id(b.delegateUserId,'delegate'):
    (await tx.user.findFirst({where:{organizationId:actor.organizationId,email:{equals:email,mode:'insensitive'},disabledAt:null,oidcSubject:{not:null}},select:{id:true}}))?.id;
   if(!delegateUserId)throw new NotFoundException('No active colleague with that email');
   if(delegatorUserId===delegateUserId)throw new BadRequestException('Choose someone else to cover your approvals');
   // Separation of duties: an administrator arranging cover for someone else cannot appoint themselves.
   if(delegatorUserId!==actor.userId&&delegateUserId===actor.userId)throw new ForbiddenException('Choose a cover other than yourself; ask another administrator to arrange it');
   await this.activeUser(tx,actor.organizationId,delegatorUserId,'The person being covered');
   await this.activeUser(tx,actor.organizationId,delegateUserId,'The cover');
   const overlap=await tx.approvalDelegation.findFirst({where:{organizationId:actor.organizationId,delegatorUserId,status:'ACTIVE',startsAt:{lt:endsAt},endsAt:{gt:startsAt}},select:{id:true}});
   if(overlap)throw new ConflictException('Cover already exists for part of this period; revoke it first');
   const row=await tx.approvalDelegation.create({data:{organizationId:actor.organizationId,delegatorUserId,delegateUserId,startsAt,endsAt,reason,createdBy:actor.userId}});
   await this.audit(tx,actor,'APPROVAL_DELEGATION_CREATED','ApprovalDelegation',row.id,{delegatorUserId,delegateUserId,startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),reason});
   await tx.outboxEvent.create({data:{organizationId:actor.organizationId,eventId:randomUUID(),eventType:'approval.delegation_created',aggregateType:'ApprovalDelegation',aggregateId:row.id,correlationId:row.id,payload:{delegatorUserId,delegateUserId,startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString()}}});
   return row;
  });
 }

 revokeDelegation(actor:VerifiedIdentity,delegationIdRaw:string,raw:unknown){
  const delegationId=id(delegationIdRaw,'delegation');const b=object(raw??{});exact(b,['reason']);
  const reason=text(b.reason,'Reason',5,500);
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   const mine=await this.permissions(tx,actor);
   const row=await tx.approvalDelegation.findFirst({where:{organizationId:actor.organizationId,id:delegationId}});
   if(!row)throw new NotFoundException('Delegation not found');
   if(row.delegatorUserId!==actor.userId&&row.delegateUserId!==actor.userId&&!mine.includes('users:manage'))throw new ForbiddenException('You cannot revoke this cover');
   if(row.status!=='ACTIVE')return{id:delegationId,revoked:true,replay:true};
   await tx.approvalDelegation.updateMany({where:{organizationId:actor.organizationId,id:delegationId,status:'ACTIVE'},data:{status:'REVOKED',revokedBy:actor.userId,revokedAt:new Date()}});
   await this.audit(tx,actor,'APPROVAL_DELEGATION_REVOKED','ApprovalDelegation',delegationId,{status:'REVOKED',reason});
   return{id:delegationId,revoked:true,replay:false};
  });
 }
}
