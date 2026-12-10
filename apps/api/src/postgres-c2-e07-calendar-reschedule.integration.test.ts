import {integrationRuntime} from './integration-runtime.test-helper.js';
import type {PrismaService} from './prisma.service.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {AgentService} from './agent.service.js';
import {ApprovalService} from './approval.service.js';
import {CreativeAssetService} from './creative-asset.service.js';
import {PlatformIntegrationHubService} from './platform-integration-hub.service.js';
import {CampaignPublicationService} from './campaign-publication.service.js';
import {withMarketingTenant} from './prisma.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const Q=15*60_000;
const slot=(hours:number)=>new Date(Math.ceil((Date.now()+hours*3600_000)/Q)*Q);
function crc32(b:Buffer){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(k:string,d:Buffer){const t=Buffer.from(k,'ascii'),s=Buffer.alloc(4),c=Buffer.alloc(4);s.writeUInt32BE(d.length);c.writeUInt32BE(crc32(Buffer.concat([t,d])));return Buffer.concat([s,t,d,c]);}
function png(seed:number){const h=Buffer.alloc(13);h.writeUInt32BE(64,0);h.writeUInt32BE(64,4);h[8]=8;h[9]=6;const rows=Buffer.alloc(64*(1+64*4));for(let i=0;i<rows.length;i++)rows[i]=(i*seed*31+i%251)&255;for(let y=0;y<64;y++)rows[y*257]=0;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',h),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}

/** Close-out round 2 (E07/E08): approved slots move only through a new independent approval; conflicts become move requests. */
describe.skipIf(!enabled)('Close-out round 2 E07/E08 PostgreSQL: calendar coordination and rescheduling',()=>{
 it('moves an approved slot through a new exact approval, supersedes the old one and turns conflicts into move requests',async()=>{
  const db=new PrismaClient(),org='e07-'+randomUUID(),brandId=randomUUID();
  const user=(role:string)=>{const id='e07-'+role.toLowerCase()+'-'+randomUUID();return{id,role,subject:'oidc-'+id};};
  const creator=user('MARKETING_MANAGER'),planner=user('ADMIN'),reviewer=user('ADMIN');
  const ident=(u:typeof planner)=>({organizationId:org,userId:u.id,role:u.role,subject:u.subject,email:u.id+'@example.invalid'});
  const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
  try{
   await db.organization.create({data:{id:org,name:'E07'}});
   await db.user.createMany({data:[creator,planner,reviewer].map(u=>({id:u.id,organizationId:org,email:u.id+'@example.invalid',name:u.id,role:u.role,oidcSubject:u.subject}))});
   await tx(t=>t.brand.create({data:{id:brandId,organizationId:org,slug:'e07-brand',name:'E07 brand',createdBy:creator.id}}));
   await db.brandMasterRevision.create({data:{id:randomUUID(),organizationId:org,version:1,status:'APPROVED',sourceReference:'internal:reviewed',
    rules:{voice:'Plain',primaryColor:'#124d83',requiredDisclaimers:[],prohibitedClaims:[]},proposedBy:creator.id,approvedBy:reviewer.id,approvedAt:new Date()}});
   const flows=new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,new WorkflowLeaseService(integrationRuntime));
   const approvals=new ApprovalService(integrationRuntime,flows),creatives=new CreativeAssetService(integrationRuntime),hub=new PlatformIntegrationHubService(integrationRuntime);
   const pubs=new CampaignPublicationService(integrationRuntime);
   const destination=await hub.register(org,reviewer.id,{brandId,providerKey:'META_GRAPH',destinationLabel:'OFFLINE ONLY'});
   const approve=(approvalId:string,who=reviewer)=>approvals.approve({organizationId:org,commandId:randomUUID(),correlationId:randomUUID(),approvalId,approverUserId:who.id,decision:'APPROVED',rationale:'Independent slot review'});
   const approvedSlot=async(seed:number,at:Date)=>{
    const d=await creatives.createOfflineRasterDraft(org,creator.id,{brandId,title:'Post '+seed,editableCopy:'Launch post number '+seed,pngBase64:png(seed).toString('base64'),
     rightsExpiresAt:new Date(Date.now()+30*86400_000).toISOString(),requestKey:'e07-'+randomUUID()});
    await creatives.reviewRights(org,reviewer.id,d.revisionId!,'Reviewed original synthetic artwork for this test');
    const s=await creatives.submitForApproval(org,creator.id,d.revisionId!,{channel:'SOCIAL',destinationRef:destination.destinationRef,audienceRef:'internal:audience-snapshot/e07',
     policyVersion:'v1',scheduledAt:at.toISOString(),expiresAt:new Date(at.getTime()+2*86400_000).toISOString()});
    await approve(s.approvalId);return s.approvalId;
   };
   const a=await approvedSlot(10,slot(48)),b=await approvedSlot(20,new Date(slot(48).getTime()+Q));
   const window={brandId,start:new Date().toISOString(),end:new Date(Date.now()+7*86400_000).toISOString(),spacingMinutes:'60'};
   const cal=await pubs.calendar(org,ident(planner),window);
   expect(cal.conflicts).toHaveLength(1);

   // E07: a manual move needs a real reason, a future 15-minute time and an independent approval.
   const to=slot(72);
   await expect(pubs.requestReschedule(org,ident(planner),{approvalId:a,scheduledAt:new Date(to.getTime()+60_000).toISOString(),reason:'Move it'})).rejects.toThrow('15-minute');
   await expect(pubs.requestReschedule(org,ident(planner),{approvalId:a,scheduledAt:to.toISOString(),reason:'no'})).rejects.toThrow('reason required');
   const move=await pubs.requestReschedule(org,ident(planner),{approvalId:a,scheduledAt:to.toISOString(),reason:'Avoid the competitor launch'});
   expect(move).toMatchObject({status:'PENDING',from:expect.any(String),to:to.toISOString(),requiresIndependentApproval:true,externalEffectsAuthorized:false});
   await expect(pubs.requestReschedule(org,ident(planner),{approvalId:a,scheduledAt:slot(96).toISOString(),reason:'Second move'})).rejects.toThrow('already waiting');
   expect((await pubs.calendar(org,ident(planner),window)).pendingMoves).toEqual([expect.objectContaining({fromApprovalId:a,toApprovalId:move.toApprovalId})]);
   // The old slot still stands until the new time is approved; the requester cannot approve their own move.
   await expect(approve(move.toApprovalId,planner)).rejects.toThrow();
   await approve(move.toApprovalId);
   const after=await pubs.calendar(org,ident(planner),window);
   expect(after.entries.map(e=>e.approvalId)).toEqual(expect.arrayContaining([move.toApprovalId,b]));
   expect(after.entries.map(e=>e.approvalId)).not.toContain(a);
   expect(after.conflicts).toHaveLength(0);
   expect(await tx(t=>t.calendarReschedule.findFirstOrThrow({where:{organizationId:org,id:move.rescheduleId}}))).toMatchObject({status:'APPLIED',source:'MANUAL'});
   await expect(pubs.requestReschedule(org,ident(planner),{approvalId:a,scheduledAt:slot(100).toISOString(),reason:'Move the old one again'})).rejects.toThrow('already moved');

   // E08: conflicts become move requests to the first free slot; nothing is approved automatically.
   const c=await approvedSlot(30,new Date(slot(48).getTime()+2*Q));
   const proposed=await pubs.proposeRescheduleFixes(org,ident(planner),window);
   expect(proposed).toMatchObject({conflicts:1,requiresIndependentApproval:true,platformTimingVerified:false});
   const requested=proposed.results.filter(r=>r.outcome==='MOVE_REQUESTED');
   expect(requested).toHaveLength(1);
   expect([b,c]).toContain(requested[0]!.approvalId);
   const auto=await tx(t=>t.calendarReschedule.findFirstOrThrow({where:{organizationId:org,toApprovalId:requested[0]!.toApprovalId}}));
   expect(auto).toMatchObject({status:'PENDING',source:'CONFLICT_SUGGESTION'});
   expect(Date.parse(requested[0]!.to!)%Q).toBe(0);
   const again=await pubs.proposeRescheduleFixes(org,ident(planner),window);
   expect(again.results.every(r=>r.outcome!=='MOVE_REQUESTED')).toBe(true);
   // Rejecting the move keeps the original slot.
   await approvals.approve({organizationId:org,commandId:randomUUID(),correlationId:randomUUID(),approvalId:requested[0]!.toApprovalId!,approverUserId:reviewer.id,decision:'REJECTED',rationale:'Keep the original time'});
   expect(await tx(t=>t.calendarReschedule.findFirstOrThrow({where:{organizationId:org,id:auto.id}}))).toMatchObject({status:'REJECTED'});
   expect((await pubs.calendar(org,ident(planner),window)).entries.map(e=>e.approvalId)).toContain(requested[0]!.approvalId);
   expect((await pubs.reschedules(org,ident(planner))).reschedules).toHaveLength(2);
   const actions=await tx(t=>t.auditEvent.findMany({where:{organizationId:org,objectType:'CalendarReschedule'},select:{action:true}}));
   expect(actions.map((x:{action:string})=>x.action).sort()).toEqual(['CALENDAR_RESCHEDULE_APPLIED','CALENDAR_RESCHEDULE_REJECTED','CALENDAR_RESCHEDULE_REQUESTED','CALENDAR_RESCHEDULE_REQUESTED']);
  }finally{await db.$disconnect();}
 },90_000);
});
