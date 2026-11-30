import {ForbiddenException,Injectable} from '@nestjs/common';
import type {Prisma} from "@prisma/client";
import {WORKSPACE_TABS} from '@medsol/contracts';
import {holdsFine,resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {authorize,exact,offline} from './x1-work-planning-domain.js';

const funnelPhases=[
 {id:'onboarding',action:'TENANT_FIRST_ADMIN_PROVISIONED',objectType:'Organization'},
 {id:'campaign',action:'CAMPAIGN_CREATED',objectType:'Campaign'},
 {id:'approval',action:'APPROVAL_DECIDED',objectType:'Campaign'},
 {id:'scheduled',action:'CAMPAIGN_PUBLICATION_PREPARED',objectType:'CampaignPublication'},
] as const;

async function readFunnel(tx:Prisma.TransactionClient,organizationId:string){
 let previous:Date|undefined;
 let blocked=false;
 const stages=[];
 for(const phase of funnelPhases){
  const event:{occurredAt:Date}|null=blocked?null:await tx.auditEvent.findFirst({
   where:{organizationId,objectType:phase.objectType,action:phase.action,
    ...(previous?{occurredAt:{gte:previous}}:{}),
    ...(phase.id==='approval'?{after:{path:['decision'],equals:'APPROVED'}}:{})},
   select:{occurredAt:true},orderBy:[{occurredAt:'asc'},{id:'asc'}],
  });
  previous=event?.occurredAt;
  blocked=!event;
  stages.push({id:phase.id,reached:!!event,day:previous?.toISOString().slice(0,10)??null});
 }
 return stages;
}

@Injectable()
export class WorkspaceUsageService {
 constructor(private readonly db:PrismaService){}
 async record(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['tabId']);
  const tab=WORKSPACE_TABS.find(entry=>entry.id===b.tabId);
  if(!tab)throw new ForbiddenException('Workspace is unavailable');
  const organizationId=actor.organizationId,day=new Date().toISOString().slice(0,10);
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const permissions=await resolveEffectivePermissions(tx,actor);
   if(permissions.brandScope!=='ALL'||!holdsFine(actor,tab.requiredPermission))throw new ForbiddenException('Workspace permission required');
   const settings=await effectiveSettingsInTransaction(tx,organizationId);
   if(settings['features.usageAnalyticsEnabled']!==true)return {recorded:false,...offline};
   const usage=await tx.tenantWorkspaceUsage.upsert({
    where:{organizationId_day_tabId:{organizationId,day,tabId:tab.id}},
    create:{organizationId,day,tabId:tab.id,opens:1},
    update:{opens:{increment:1}},
   });
   await tx.auditEvent.create({data:{
    organizationId,actorType:'SYSTEM',actorId:'workspace-usage',action:'WORKSPACE_OPEN_COUNTED',
    objectType:'TenantWorkspaceUsage',objectId:usage.id,correlationId:usage.id,after:{day,tabId:tab.id},
   }});
   return {recorded:true,...offline};
  });
 }
 async list(actor:VerifiedIdentity,query:unknown){
  exact(query,[]);
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await authorize(tx,actor,'reports:view');
   const since=new Date(Date.now()-29*86_400_000).toISOString().slice(0,10);
   const [settings,usage]=await Promise.all([
    effectiveSettingsInTransaction(tx,actor.organizationId),
    tx.tenantWorkspaceUsage.findMany({
     where:{organizationId:actor.organizationId,day:{gte:since}},orderBy:[{day:'desc'},{tabId:'asc'}],
     select:{day:true,tabId:true,opens:true},take:2_000,
    }),
   ]);
   const enabled=settings['features.usageAnalyticsEnabled']===true;
   return {enabled,usage:enabled?usage:[],funnel:enabled?await readFunnel(tx,actor.organizationId):[],...offline};
  });
 }
}
