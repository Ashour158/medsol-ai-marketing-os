import {ForbiddenException,Injectable} from '@nestjs/common';
import {WORKSPACE_TABS} from '@medsol/contracts';
import {holdsFine,resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {authorize,exact,offline} from './x1-work-planning-domain.js';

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
   return {enabled:settings['features.usageAnalyticsEnabled']===true,usage,...offline};
  });
 }
}
