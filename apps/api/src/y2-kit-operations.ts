import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {authorize,exact,choice,identifier,integer,assertVersion,str,json,hash,offline} from './x1-work-planning-domain.js';
import {kitCatalog} from './x4-admin-operations.js';
import {effectiveSettingsInTransaction,applySettingsIn} from './settings.service.js';
import {saveServiceCatalogIn} from './x1-work-operations.js';
import {communityElapsedPolicy} from './wf69-sla-clock.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {auditY2,y2lock} from './y2-admin-operations.js';
type Manifest={services:{id:string;version:number;name:string}[];settings:{before:unknown;after:unknown;version:number}|null;preserved:string[]};
type Proposal={action:'INSTALL'|'UPGRADE'|'UNINSTALL';targetVersion:number;role:string;settingsVersion:number};
export class Y2KitOperations{
 constructor(private readonly db:PrismaService){}
 async propose(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['kitId','action','defaultAssigneeRole','expectedVersion']);
  const org=a.organizationId,kit=kitCatalog().find(k=>k.id===identifier(b.kitId));
  if(!kit)throw new NotFoundException('Kit not found');
  const action=choice(b.action,['INSTALL','UPGRADE','UNINSTALL'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'config:manage');
   await y2lock(tx,org,'kit:'+kit.id);
   const current=await tx.managementKitInstallation.findUnique({where:{organizationId_kitId:{organizationId:org,kitId:kit.id}}});
   if((current?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Kit installation version changed');
   if(current?.state==='IN_REVIEW')throw new ConflictException('Review already pending');
   const installed=current?.state==='INSTALLED';
   if(action==='INSTALL'&&installed||action!=='INSTALL'&&!installed)throw new ConflictException('Invalid kit transition');
   if(action==='UPGRADE'&&current!.kitVersion>=kit.version)throw new ConflictException('No newer catalog version available');
   const role=str(b.defaultAssigneeRole,80);
   if(!await tx.user.findFirst({where:{organizationId:org,role,disabledAt:null}}))throw new BadRequestException('Active assignee role required');
   const setting=await tx.settingsDocument.findFirst({where:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}});
   const proposal:Proposal={action,targetVersion:kit.version,role,settingsVersion:setting?.version??0};
   const row=current?await tx.managementKitInstallation.update({where:{id:current.id},data:{state:'IN_REVIEW',
    proposal:json(proposal),requestedBy:a.userId,version:{increment:1}}}):
    await tx.managementKitInstallation.create({data:{organizationId:org,kitId:kit.id,kitVersion:0,state:'IN_REVIEW',
     manifest:json({services:[],settings:null,preserved:[]}),proposal:json(proposal),requestedBy:a.userId}});
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'ManagementKitInstallation',objectId:row.id,
    requestedBy:a.userId,requiredAuthority:'CONFIG_REVIEW',riskLevel:'R1',scopeDigest:hash([row.id,row.version,row.proposal,row.manifest]),
    scope:{version:row.version,action}});
   await auditY2(tx,a,'KIT_PROPOSED','ManagementKitInstallation',row.id,{action});
   return {...await tx.managementKitInstallation.update({where:{id:row.id},data:{approvalId:approval.id}}),...offline};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
 async decide(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'config:manage');
   const row=await tx.managementKitInstallation.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Installation not found');
   await y2lock(tx,org,'kit:'+row.kitId);
   assertVersion(row,b.expectedVersion);
   if(row.state!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending installation required');
   const proposal=row.proposal as unknown as Proposal;
   const kit=kitCatalog().find(k=>k.id===row.kitId&&k.version===proposal.targetVersion);
   if(!kit)throw new ConflictException('Catalog version changed');
   const decision=choice(b.decision,['APPROVED','REJECTED'] as const);
   await decideGovernedApproval(tx,{organizationId:org,objectType:'ManagementKitInstallation',objectId:row.id,
    approvalId:row.approvalId,scopeDigest:hash([row.id,row.version,row.proposal,row.manifest]),deciderUserId:a.userId,
    decision,rationale:str(b.rationale,2000,3)});
   const manifest=row.manifest as unknown as Manifest;
   let state=row.kitVersion?'INSTALLED':'UNINSTALLED',kitVersion=row.kitVersion;
   if(decision==='APPROVED'){
    await authorize(tx,a,'tasks:manage');
    if(proposal.action==='INSTALL'){
     const services=[];
     for(const name of kit.suggestedRequestTypes){
      const service=await saveServiceCatalogIn(tx,a,{name:'Kit '+kit.id+': '+name,policy:communityElapsedPolicy('NORMAL'),
       requiredFields:['brief'],defaultAssigneeRole:proposal.role,enabled:true,expectedVersion:0});
      services.push({id:service.id,version:service.version,name:service.name});
     }
     manifest.services=services;manifest.preserved=[];
     if(kit.kind==='INDUSTRY'){
      const current=await effectiveSettingsInTransaction(tx,org);
      const before=Array.isArray(current['org.industryPacks'])?current['org.industryPacks']:[];
      const after=[...new Set([...before,kit.id.slice(9)])];
      const result=await applySettingsIn(tx,a,'ORGANIZATION','',{expectedVersion:proposal.settingsVersion,patch:{'org.industryPacks':after}});
      manifest.settings={before,after,version:result.version};
     }
     state='INSTALLED';kitVersion=kit.version;
    }else if(proposal.action==='UNINSTALL'){
     for(const saved of manifest.services){
      const service=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id:saved.id}});
      if(!service||service.version!==saved.version){manifest.preserved.push(saved.id);continue;}
      await saveServiceCatalogIn(tx,a,{id:service.id,name:service.name,policy:service.policy,requiredFields:service.requiredFields,
       defaultAssigneeRole:service.defaultAssigneeRole,enabled:false,expectedVersion:service.version});
     }
     if(manifest.settings){
      const current=await tx.settingsDocument.findFirst({where:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}});
      const values=await effectiveSettingsInTransaction(tx,org);
      if(current?.version===manifest.settings.version&&hash(values['org.industryPacks'])===hash(manifest.settings.after)){
       // Do not remove a restrictive industry pack: preserve the configuration and report drift.
       manifest.preserved.push('industry-settings-retained-for-safety');
      }else manifest.preserved.push('industry-settings-changed');
     }
     state='UNINSTALLED';kitVersion=0;
    }else throw new ConflictException('No catalog upgrade available');
   }
   const updated=await tx.managementKitInstallation.update({where:{id:row.id},data:{state,kitVersion,
    manifest:json(manifest),version:{increment:1}}});
   await auditY2(tx,a,'KIT_DECIDED','ManagementKitInstallation',row.id,{decision,state,manifest});
   return {...updated,...offline};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
}
