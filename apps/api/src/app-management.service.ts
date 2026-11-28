import {BadRequestException,ForbiddenException,Injectable} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PlatformIntegrationHubService} from './platform-integration-hub.service.js';
import {GovernedToolRegistryService} from './governed-tool-registry.service.js';
import {reportCsv,type ReportResult} from './report-catalog.js';
const DAY=86400000;
export function auditFilters(q:Record<string,unknown>={},now=new Date()){
 const date=(v:unknown,d:Date)=>{if(v===undefined)return d.toISOString().slice(0,10);if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw new BadRequestException('Valid date required');return v;};
 if(Object.keys(q).some(k=>!['from','to','actor','type','cursor','limit'].includes(k)))throw new BadRequestException('Invalid audit filter');
 const to=date(q.to,now),from=date(q.from,new Date(Date.parse(to)-29*DAY));
 if(Date.parse(to)<Date.parse(from)||Date.parse(to)-Date.parse(from)>91*DAY)throw new BadRequestException('Audit window limited to 92 inclusive days');
 const filter=(v:unknown)=>{if(v===undefined||v==='')return undefined;if(typeof v!=='string'||! /^[A-Za-z0-9_.:@-]{1,128}$/.test(v))throw new BadRequestException('Invalid audit filter');return v;};
 const limit=q.limit===undefined?50:typeof q.limit==='string'&&/^\d{1,3}$/.test(q.limit)?Number(q.limit):NaN;
 if(!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException('Audit page limit 1–100');
 return{from,to,actor:filter(q.actor),type:filter(q.type),cursor:filter(q.cursor),limit,range:{gte:new Date(from),lt:new Date(Date.parse(to)+DAY)}};
}
const select={id:true,actorType:true,actorId:true,action:true,objectType:true,objectId:true,correlationId:true,occurredAt:true} as const;
@Injectable()
export class AppManagementService{
 constructor(private readonly db:PrismaService,private readonly hub:PlatformIntegrationHubService,private readonly registry:GovernedToolRegistryService){}
 private async permit(actor:VerifiedIdentity,permission:string){const e=await withMarketingTenant(this.db,actor.organizationId,tx=>resolveEffectivePermissions(tx,actor));if(e.brandScope!=='ALL'||!e.permissions.includes(permission))throw new ForbiddenException('Marketing permission denied: '+permission);}
 async integrations(actor:VerifiedIdentity){
  await this.permit(actor,'integrations:view');
  const org=actor.organizationId;
  const [destinations,tools]=await Promise.all([this.hub.list(org),this.registry.overview(org)]);
  return{organizationId:org,asOf:new Date().toISOString(),destinations:destinations.map(d=>({id:d.id,provider:d.providerKey,status:d.status,lastHealth:null,simulated:true})),tools,externalEffectsAuthorized:false};
 }
 async audit(actor:VerifiedIdentity,q:Record<string,unknown>|undefined,exporting=false){
  await this.permit(actor,'audit:view');const f=auditFilters(q),organizationId=actor.organizationId;
  const where:Prisma.AuditEventWhereInput={organizationId,occurredAt:f.range,...(f.actor?{actorId:f.actor}:{}),...(f.type?{action:f.type}:{})};
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const cursor=f.cursor?await tx.auditEvent.findFirst({where:{...where,id:f.cursor},select:{id:true,occurredAt:true}}):null;
   if(f.cursor&&!cursor)throw new BadRequestException('Invalid audit cursor');
   const limit=exporting?10000:f.limit;
   const rows=await tx.auditEvent.findMany({where:{...where,...(cursor?{OR:[{occurredAt:{lt:cursor.occurredAt}},{occurredAt:cursor.occurredAt,id:{lt:cursor.id}}]}:{})},orderBy:[{occurredAt:'desc'},{id:'desc'}],take:limit+1,select});
   const records=rows.slice(0,limit).map(r=>({...r,occurredAt:r.occurredAt.toISOString()})),truncated=rows.length>limit;
   return{organizationId,from:f.from,to:f.to,records,nextCursor:truncated?records.at(-1)?.id??null:null,truncated};
  });
 }
 async exportAudit(actor:VerifiedIdentity,q:Record<string,unknown>|undefined){
  const r=await this.audit(actor,q,true);
  const columns=Object.keys(select).map(k=>({key:k,label:k}));
  const csv=reportCsv({columns,rows:r.records} as ReportResult);
  return{organizationId:r.organizationId,filename:'audit-'+r.from+'-'+r.to+'.csv',contentType:'text/csv',csv,rows:r.records.length,truncated:r.truncated};
 }
}
