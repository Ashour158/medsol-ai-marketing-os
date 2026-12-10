import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X2EventOperations} from './x2-event-operations.js';
import {X2FieldOperations} from './x2-field-operations.js';
import {X2EngagementOperations,X2AgreementOperations} from './x2-engagement-agreements.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('X2 real tenant event and field operating ledger',()=>{
 it('preserves consent, independent approval, event capacity and tenant isolation',async()=>{
  const db=new PrismaClient(),org='x2-'+randomUUID(),other='x2-other-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:org,name:'X2 fixture'},{id:other,name:'Other tenant'}]});
   async function actor(organizationId:string,role='ADMIN'){
    const u=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{organizationId,email:randomUUID()+'@example.invalid',name:role,role,oidcSubject:randomUUID()}}));
    const identity={organizationId,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,identity);return identity;
   }
   const maker=await actor(org),reviewer=await actor(org),viewer=await actor(org,'VIEWER'),foreign=await actor(other);
   const events=new X2EventOperations(integrationRuntime),fields=new X2FieldOperations(integrationRuntime),agreements=new X2AgreementOperations(integrationRuntime),engage=new X2EngagementOperations(integrationRuntime);
   const now=Date.now(),start=new Date(now-3600000).toISOString(),end=new Date(now+3600000).toISOString();
   const body={title:'Fixture workshop',eventType:'WORKSHOP',purpose:'Training',audience:'Researchers',venue:'Fixture',virtual:false,startsAt:start,endsAt:end,timeZone:'Africa/Cairo',capacity:2,goals:{leads:1,meetings:1,attendance:2,pipelineMinor:0},budget:[{name:'Venue',plannedMinor:10000}],expectedVersion:0};
   await expect(events.save(viewer,body)).rejects.toThrow('permission denied');
   const e=await events.save(maker,body);
   await expect(events.transition(foreign,e.id,{expectedVersion:e.version,to:'PLANNED',reason:''})).rejects.toThrow('not found');
   const v=await events.addVendor(maker,e.id,{category:'Venue',supplier:'Fixture vendor',quoteMinor:6000,criteria:{price:80,quality:90,experience:70,compliance:100,availability:80}});
   const vr=await events.vendorReview(maker,v.id,{expectedVersion:v.version,reason:'Reviewed comparison'});
   await expect(events.vendorReview(maker,v.id,{expectedVersion:vr.version,decision:'APPROVED',rationale:'self'},true)).rejects.toThrow('Independent');
   expect((await events.vendorReview(reviewer,v.id,{expectedVersion:vr.version,decision:'APPROVED',rationale:'Independent review'},true)).status).toBe('APPROVED');
   const planned=await events.transition(maker,e.id,{expectedVersion:e.version,to:'PLANNED',reason:''});
   await expect(events.transition(maker,e.id,{expectedVersion:e.version,to:'CONFIRMED',reason:''})).rejects.toThrow('Version changed');
   const a=await events.register(maker,e.id,{name:'Fixture A',email:'a@example.test',company:'Fixture',consent:true,simulated:true});
   const b=await events.register(maker,e.id,{name:'Fixture B',email:'b@example.test',company:'Fixture',consent:false,simulated:true});
   const waiting=await events.register(maker,e.id,{name:'Fixture C',email:'c@example.test',company:'Fixture',consent:true,simulated:true});
   expect(waiting.status).toBe('WAITLISTED');
   await expect(events.registrationAction(maker,waiting.id,{expectedVersion:waiting.version,action:'PROMOTE'})).rejects.toThrow('capacity');
   const confirmed=await events.transition(maker,e.id,{expectedVersion:planned.version,to:'CONFIRMED',reason:''});
   await expect(events.transition(maker,e.id,{expectedVersion:confirmed.version,to:'LIVE',reason:''})).rejects.toThrow('checklist');
   const ready=await events.schedule(maker,e.id,{expectedVersion:confirmed.version,checklist:(confirmed.checklist as any[]).map(c=>({...c,done:true})),runOfShow:confirmed.runOfShow});
   const live=await events.transition(maker,e.id,{expectedVersion:ready.version,to:'LIVE',reason:''});
   expect((await events.registrationAction(maker,a.id,{expectedVersion:a.version,action:'CHECK_IN'})).leadEligible).toBe(true);
   expect((await events.registrationAction(maker,b.id,{expectedVersion:b.version,action:'CHECK_IN'})).leadEligible).toBe(false);
   const completed=await events.transition(maker,e.id,{expectedVersion:live.version,to:'COMPLETED',reason:''});
   const result={expectedVersion:completed.version,actualCostMinor:6000,leads:1,meetings:1,pipelineMinor:0,attendance:2,evidence:'Manual event evidence'};
   await expect(events.outcomes(maker,e.id,{...result,leads:2})).rejects.toThrow('consented');
   expect((await events.outcomes(maker,e.id,result)).roi.costPerLeadMinor).toBe(6000);
   expect((await events.home(foreign)).events).toEqual([]);
   await expect(engage.list(maker)).rejects.toThrow('regulated industry pack');
   const comm=await agreements.communication(maker,{title:'Fixture internal training',brief:'Staff briefing',audienceClass:'TEAM',draftRef:'draft-01'});
   const cr=await agreements.communicationAction(maker,comm.id,'submit',{expectedVersion:comm.version});
   await expect(agreements.communicationAction(maker,comm.id,'decide',{expectedVersion:cr.version,decision:'APPROVED',rationale:'self'})).rejects.toThrow('Independent');
   expect((await agreements.communicationAction(reviewer,comm.id,'decide',{expectedVersion:cr.version,decision:'APPROVED',rationale:'Independent review'})).status).toBe('READY_FOR_OWNER');
   const p=await fields.placement(maker,{expectedVersion:0,channel:'PRINT',market:'Egypt',startsAt:start,endsAt:end,costMinor:1200});
   await expect(fields.placementEvidence(foreign,p.id,{expectedVersion:p.version,proofRef:'fixture',observedAt:new Date(now).toISOString(),impressions:100,responses:1,evidence:'Manual evidence'})).rejects.toThrow('not found');
   expect((await fields.placementEvidence(maker,p.id,{expectedVersion:p.version,proofRef:'fixture',observedAt:new Date(now).toISOString(),impressions:100,responses:1,evidence:'Manual evidence'})).externalEffectsAuthorized).toBe(false);
   expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,action:{startsWith:'X2_'}}}))).toBeGreaterThan(15);
   expect(await withMarketingTenant(db,org,tx=>tx.modelUsage.count({where:{organizationId:org}}))).toBe(0);
  }finally{await db.$disconnect();}
 },90000);
});
