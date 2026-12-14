import {NotificationService} from './notification.service.js';
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {X1WorkOperations} from './x1-work-operations.js';
import {X1CommercialOperations} from './x1-commercial-operations.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('X1 work and commercial operating ledger',()=>{
 it('uses tenant-scoped canonical work, independent approvals, bounded commitments and manual KPI evidence',async()=>{
  const db=new PrismaClient(),org='x1-'+randomUUID(),other='x1-other-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:org,name:'X1 fixture'},{id:other,name:'Other tenant'}]});
   async function actor(organizationId:string,role='ADMIN'){
    const u=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{organizationId,email:randomUUID()+'@example.invalid',name:role,role,oidcSubject:randomUUID()}}));
    const identity={organizationId,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,identity);return identity;
   }
   const maker=await actor(org),reviewer=await actor(org),delivery=await actor(org),viewer=await actor(org,'VIEWER'),foreign=await actor(other);
   const w=new X1WorkOperations(integrationRuntime),c=new X1CommercialOperations(integrationRuntime);
   const service=await w.catalog(maker,{name:'Creative request',policy:{id:'elapsed',version:1,mode:'ELAPSED',targetMinutes:60,warningMinutes:15,calendar:null,pauseReasons:[]},requiredFields:['brief'],defaultAssigneeRole:'ADMIN',enabled:true,expectedVersion:0});
   await w.setCapacity(maker,{userId:maker.userId,weeklyMinutes:90,expectedVersion:0});
   const request=await w.request(viewer,{serviceId:service.id,title:'Product review',
    details:{brief:'Review approved product material'},notBefore:'2026-01-01',dueBy:'2026-01-02'});
   expect(request.dueBy).toEqual(new Date('2026-01-02'));
   await expect(w.request(foreign,{serviceId:service.id,title:'Other',details:{brief:'No access'}})).rejects.toThrow();
   const taskBody={title:'Prepare material',description:'Prepare a draft for review',type:'STANDARD',priority:'HIGH',assignee:maker.userId,estimateMinutes:60,checklist:['Draft complete']};
   await expect(w.create(viewer,taskBody)).rejects.toThrow('permission denied');
   await expect(w.create(maker,{...taskBody,organizationId:other})).rejects.toThrow();
   const t=await w.triage(maker,request.id,{expectedVersion:1,task:taskBody});
   const second=await w.request(viewer,{serviceId:service.id,title:'Another product review',
    details:{brief:'Check the next product'},notBefore:'2026-01-02',dueBy:'2026-01-02'});
   const assigned=await w.triage(maker,second.id,{expectedVersion:1,task:taskBody});
   expect(assigned.capacityWarning).toMatchObject({week:'2025-12-29',estimateMinutes:120,weeklyMinutes:90});
   const notifications=new NotificationService(integrationRuntime);
   const afterDeadline=new Date('2026-01-03T00:00:00Z');
   await notifications.sweep(org,afterDeadline,true);
   await notifications.sweep(org,afterDeadline,true);
   const overdue=await withMarketingTenant(db,org,tx=>tx.notification.findMany({
    where:{organizationId:org,sourceId:request.id,type:'request.overdue'},
   }));
   expect(overdue).toMatchObject([{userId:viewer.userId}]);
   await expect(w.triage(maker,request.id,{expectedVersion:1,task:taskBody})).rejects.toThrow();
   await expect(w.edit(foreign,t.id,{expectedVersion:1,estimateMinutes:90})).rejects.toThrow('not found');
   const running=await w.transition(maker,t.id,{expectedVersion:1,to:'IN_PROGRESS',reason:''});
   await expect(w.transition(maker,t.id,{expectedVersion:running.version,to:'IN_REVIEW',reason:'Draft accepted'})).rejects.toThrow('checklist');
   const edited=await w.edit(maker,t.id,{expectedVersion:running.version,checklistDone:[true]});
   const pending=await w.transition(maker,t.id,{expectedVersion:edited.version,to:'IN_REVIEW',reason:'Draft evidence'});
   await expect(w.decide(maker,t.id,{expectedVersion:pending.version,decision:'APPROVED',rationale:'self'})).rejects.toThrow('Independent');
   expect((await w.decide(reviewer,t.id,{expectedVersion:pending.version,decision:'APPROVED',rationale:'Independently reviewed'})).status).toBe('DONE');
   const ledger=await withMarketingTenant(db,org,tx=>tx.workflowExecution.findUniqueOrThrow({where:{id:t.id},include:{steps:true}}));
   expect(ledger.status).toBe('COMPLETED');expect(ledger.steps[0]?.stepKey).toBe('HUMAN_TASK');
   const plan=await c.savePlan(maker,{year:2026,quarter:4,program:'Growth',tactic:'Workshop',market:'Egypt',channel:'events',plannedMinor:10000,expectedVersion:0});
   await expect(c.savePlan(foreign,{id:plan.id,expectedVersion:1,year:2026,quarter:4,program:'Foreign',tactic:'Other',market:'Egypt',channel:'events',plannedMinor:10000})).rejects.toThrow('not found');
   const submitted=await c.planReview(maker,plan.id,{expectedVersion:plan.version});
   await expect(c.planReview(maker,plan.id,{expectedVersion:submitted.version,decision:'APPROVED',rationale:'self'},true)).rejects.toThrow('Independent');
   const approved=await c.planReview(reviewer,plan.id,{expectedVersion:submitted.version,decision:'APPROVED',rationale:'Finance review'},true);expect(approved.status).toBe('APPROVED');
   const p=await c.requestPurchase(maker,{planLineId:plan.id,title:'Venue'});
   const quoted=await c.purchaseAction(maker,p.id,'quotes',{expectedVersion:p.version,quotes:[{supplier:'Example',minor:6000,scope:'Venue hire',attachments:[]}],selectedQuote:0,selectionReason:'Only eligible venue'});
   const requested=await c.purchaseAction(maker,p.id,'submit',{expectedVersion:quoted.version});
   await expect(c.purchaseAction(maker,p.id,'decide',{expectedVersion:requested.version,decision:'APPROVED',rationale:'self'})).rejects.toThrow('Independent');
   const committed=await c.purchaseAction(reviewer,p.id,'decide',{expectedVersion:requested.version,decision:'APPROVED',rationale:'Independent finance approval'});
   expect(committed.committedMinor).toBe(6000);
   const po=await c.purchaseAction(maker,p.id,'po',{expectedVersion:committed.version,poRef:'PO-fixture'});
   await expect(c.purchaseAction(reviewer,p.id,'delivery',{expectedVersion:po.version,evidence:'Delivery'})).rejects.toThrow('Independent');
   const delivered=await c.purchaseAction(delivery,p.id,'delivery',{expectedVersion:po.version,evidence:'Verified delivery evidence'});
   const invoice=await c.purchaseAction(reviewer,p.id,'invoice',{expectedVersion:delivered.version,invoiceRef:'INV-fixture',actualMinor:5000});
   expect(invoice.status).toBe('INVOICED');expect((await c.plans(maker)).lines[0]).toMatchObject({committedMinor:6000,actualMinor:5000,forecastMinor:6000});
   expect((await c.plans(foreign)).lines).toEqual([]);
   const goal=await withMarketingTenant(db,org,tx=>tx.marketingObjective.create({data:{organizationId:org,name:'Demand',description:'Generate demand'}}));
   const kpi=await c.saveKpi(maker,{objectiveId:goal.id,planLineId:plan.id,name:'Qualified leads',unit:'count',direction:'INCREASE',baseline:5,target:20,period:'2026-01',expectedVersion:0});
   expect(kpi.state).toBe('NO_DATA');const observed=await c.observeKpi(maker,kpi.id,{expectedVersion:kpi.version,actual:10,evidence:'Manual reviewed count'});expect(observed.state).toBe('OFF_TRACK');
   const corrective=await c.acceptCorrective(maker,kpi.id,{expectedVersion:observed.version,assignee:maker.userId,estimateMinutes:60});expect(corrective.task.title).toContain('Qualified leads');
   await expect(c.observeKpi(foreign,kpi.id,{expectedVersion:observed.version,actual:100,evidence:'Other tenant'})).rejects.toThrow('not found');
   const campaign=await withMarketingTenant(db,org,tx=>tx.campaign.create({data:{organizationId:org,code:'CLOSEOUT-PHASE',name:'Closeout phase regression',objectiveId:goal.id,status:'COMPLETED',riskLevel:'R1'}}));
   const idle=await withMarketingTenant(db,org,tx=>tx.campaign.create({data:{organizationId:org,code:'CLOSEOUT-IDEA',name:'Never ran',objectiveId:goal.id,status:'IDEA',riskLevel:'R1'}}));
   await expect(c.saveCloseout(maker,{campaignId:idle.id,expectedVersion:0,lessons:[{text:'Invented lesson',tags:[]}],obligations:''})).rejects.toThrow(/gone live or completed/);
   const closeout=await c.saveCloseout(maker,{campaignId:campaign.id,expectedVersion:0,lessons:[{text:'Keep the reviewed spend evidence',tags:['finance']}],obligations:''});
   const submittedCloseout=await c.closeoutReview(maker,closeout.id,{expectedVersion:closeout.version});
   const lateResult=await withMarketingTenant(db,org,tx=>tx.marketingMetricObservation.create({data:{organizationId:org,campaignId:campaign.id,
    sourceSystem:'MANUAL',sourceRecordId:'closeout-'+randomUUID(),metricKey:'leads',value:12n,observedAt:new Date(),
    sourceReference:'synthetic:closeout-result',status:'REVIEWED',submittedBy:maker.userId,reviewedBy:reviewer.userId,reviewedAt:new Date()}}));
   await expect(c.closeoutReview(reviewer,closeout.id,{expectedVersion:submittedCloseout.version,decision:'APPROVED',rationale:'Review a stale snapshot'},true)).rejects.toThrow('Campaign evidence changed');
   await withMarketingTenant(db,org,tx=>tx.marketingMetricObservation.delete({where:{id:lateResult.id}}));
   await withMarketingTenant(db,org,tx=>tx.campaign.update({where:{id:campaign.id},data:{status:'ANALYZED',version:{increment:1}}}));
   await expect(c.closeoutReview(reviewer,closeout.id,{expectedVersion:submittedCloseout.version,decision:'APPROVED',rationale:'Review unchanged results and spend'},true)).resolves.toMatchObject({status:'REVIEW_ACCEPTED'});
   expect((await w.weekly(maker)).proposals.length).toBeGreaterThan(0);
   expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,action:{startsWith:'X1_'}}}))).toBeGreaterThan(12);
   expect(await withMarketingTenant(db,org,tx=>tx.modelUsage.count({where:{organizationId:org}}))).toBe(0);
  }finally{await db.$disconnect();}
 },90000);
});
