import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import { BrainRunExecutorService } from './brain-run-executor.service.js';
import { OutboxPublisherService,type PublishedEvent } from './outbox-publisher.service.js';
import { BrainHandoffConsumer, BRAIN_INTERNAL_EVENTS } from './brain-handoff-consumer.service.js';
import {MarketingWorkerHealthService} from './marketing-worker-health.service.js';
import {MarketingIncidentResponseService,INCIDENT_ALERT_EVENT} from './marketing-incident-response.service.js';
import {MarketingIncidentWebhookTransport} from './marketing-incident-webhook.transport.js';
import {MarketingLearningService,reviewedWatchWorkerConfigured} from './marketing-learning.service.js';
import {SocialCommunityCaseService,crisisSlaWorkerConfigured} from './social-community-case.service.js';
import {AgentService} from './agent.service.js';
import {specialistScheduleConfigured} from './specialist-schedule.js';
import {dagRecurringConfigured} from './wf54-recurring-dag.js';
import {MarketingWorkflowService} from './marketing-workflow.service.js';

/** Tenants visited per scheduled-work pass and tick (bounded; each visit is one due-check query). */
export const TENANTS_PER_PULSE=25;

/**
 * Optional polling scheduler. Run only on explicitly opted-in workers.
 * Each run is CAS-claimed by BrainRunExecutorService; ambiguous RUNNING runs are never retried.
 * Only one active invocation per process. Multiple replicas are safe through DB CAS.
 */
@Injectable()
export class BrainDispatchWorker implements OnModuleInit, OnModuleDestroy {
 private readonly log = new Logger(BrainDispatchWorker.name);
 private poller: ReturnType<typeof setInterval>|undefined;
 private heartbeatTimer:ReturnType<typeof setInterval>|undefined;
 private incidentTimer:ReturnType<typeof setInterval>|undefined;
 private workerId:string|undefined;
 private alertTransport:MarketingIncidentWebhookTransport|undefined;
 private incidentBusy=false;
 // Round-robin through canonical Organization tenants without ever querying
 // protected BrainRun rows outside their transaction-local tenant context.
 private tenantScanCursor:string|null=null;
 private watchTenantCursor:string|null=null;
 private watchBusy=false;
 private crisisCursor:string|null=null;
 private crisisBusy=false;
 private specialistCursor:string|null=null;
 private specialistBusy=false;
 private recurringCursor:string|null=null;
 private recurringBusy=false;
 private busy = false;
 private stopping = false;
 constructor(private readonly db:PrismaService, private readonly executor:BrainRunExecutorService,
  @Optional() private readonly outbox?:OutboxPublisherService,
  @Optional() private readonly handoffs?:BrainHandoffConsumer,
  @Optional() private readonly workerHealth?:MarketingWorkerHealthService,
  @Optional() private readonly incidentResponses?:MarketingIncidentResponseService,
  @Optional() private readonly learning?:MarketingLearningService,
  @Optional() private readonly community?:SocialCommunityCaseService,
  @Optional() private readonly agents?:AgentService,
  @Optional() private readonly workflows?:MarketingWorkflowService){}
 private async deliverBrainEvents():Promise<void>{
   if(this.outbox&&this.handoffs&&process.env.MARKETING_BRAIN_EVENT_DELIVERY_ENABLED!=='false')
     await this.outbox.publishBatch(this.handoffs,25,BRAIN_INTERNAL_EVENTS);
 }
 onModuleInit():void {
  if(process.env.MARKETING_BRAIN_WORKER_ENABLED!=='true') return;
  if(this.workerHealth){
   const id=this.workerHealth.newIdentity();
   this.workerId=id;
   void this.workerHealth.heartbeat(id,'STARTING').catch(error=>
    this.log.error('Worker initial heartbeat failed',error instanceof Error?error.message:String(error)));
   this.heartbeatTimer=setInterval(()=>{
    void this.workerHealth?.heartbeat(id).catch(error=>
     this.log.error('Worker heartbeat failed',error instanceof Error?error.message:String(error)));
   },15000);
   this.heartbeatTimer.unref?.();
  }
  if(process.env.MARKETING_INCIDENT_ALERT_DELIVERY_ENABLED==='true'){
   if(process.env.MARKETING_INCIDENT_MONITOR_ENABLED!=='true'||!this.incidentResponses||!this.outbox)
    throw new Error('Authenticated incident alerts require the existing incident monitor and outbox');
   this.alertTransport=MarketingIncidentWebhookTransport.fromEnvironment();
  }
  if(process.env.MARKETING_INCIDENT_MONITOR_ENABLED==='true'){
   if(!this.incidentResponses||!this.outbox)throw new Error('Incident scan requires registered response and outbox services');
   this.incidentTimer=setInterval(()=>{
    void this.pulseIncidents().catch(error=>this.log.error('Incident monitor failed',error instanceof Error?error.message:String(error)));
   },30000);
   this.incidentTimer.unref?.();
   void this.pulseIncidents().catch(error=>
    this.log.error('Initial incident monitor failed',error instanceof Error?error.message:String(error)));
  }
  const configured=Number(process.env.MARKETING_BRAIN_POLL_MS??'10000');
  const period=Number.isFinite(configured)?Math.max(1000,Math.min(60000,configured)):10000;
  this.poller=setInterval(()=>{void this.tick().catch(error=>this.log.error('Brain scheduler tick failed',error instanceof Error?error.stack:String(error)));},period);
  this.poller.unref?.();
  this.log.log('Governed brain dispatcher enabled; non-idempotent and uncertain executions are never auto-replayed');
 }
 onModuleDestroy():void {
  this.stopping=true;
  if(this.poller)clearInterval(this.poller);
  if(this.heartbeatTimer)clearInterval(this.heartbeatTimer);
  if(this.incidentTimer)clearInterval(this.incidentTimer);
  if(this.workerId&&this.workerHealth){
   void this.workerHealth.stop(this.workerId).catch(error=>
    this.log.warn('Worker stop marker unavailable: '+(error instanceof Error?error.message:String(error))));
  }
 }
 async pulseIncidents(){
  if(this.stopping)return {status:'STOPPING'};
  if(this.incidentBusy)return {status:'BUSY'};
  if(!this.incidentResponses||!this.outbox)return {status:'DISABLED'};
  this.incidentBusy=true;
  try{
   const queued=await this.incidentResponses.scan(25);
   const delivery=this.alertTransport?
    await this.outbox.publishBatch({publish:async (event:PublishedEvent)=>{
     // Do not contact an on-call destination after the source was resolved
     // or acknowledged while the alert waited in the durable outbox.
     if(await this.incidentResponses!.shouldDeliver(event))
      await this.alertTransport!.publish(event);
    }},25,[INCIDENT_ALERT_EVENT]):
    {published:0,failed:0};
   return {status:'OBSERVED',queued:queued.queued,delivery,
    externalAlertsEnabled:!!this.alertTransport};
  }finally{this.incidentBusy=false;}
 }
 /** Existing worker owns cadence; learning domain owns watch state and audit.
  * No new timer, external source, credential, model or user impersonation. */
 async pulseReviewedWatches(){
  if(this.stopping||!reviewedWatchWorkerConfigured()||!this.learning||this.watchBusy)
   return {status:'DISABLED_OR_BUSY',evaluated:0,paused:0,failed:0};
  this.watchBusy=true;
  let evaluated=0,paused=0,failed=0;
  try{
   const tenants=await this.db.organization.findMany({where:this.watchTenantCursor?{id:{gt:this.watchTenantCursor}}:{},
    orderBy:{id:'asc'},take:10,select:{id:true}});
   if(!tenants.length)this.watchTenantCursor=null;
   for(const tenant of tenants){
    this.watchTenantCursor=tenant.id;
    try{const r=await this.learning.runDueReviewedWatches(tenant.id);evaluated+=r.evaluated;paused+=r.paused;failed+=r.failed;}
    catch{failed++;}
   }
   return{status:'OBSERVED',evaluated,paused,failed};
  }finally{this.watchBusy=false;}
 }
 async pulseCommunitySla(){
  if(this.stopping||!crisisSlaWorkerConfigured()||!this.community||this.crisisBusy)
   return{status:'DISABLED_OR_BUSY',escalated:0,failed:0};
  this.crisisBusy=true;
  let escalated=0,failed=0;
  try{
   const tenants=await this.db.organization.findMany({where:this.crisisCursor?{id:{gt:this.crisisCursor}}:{},
    orderBy:{id:'asc'},take:10,select:{id:true}});
   if(!tenants.length)this.crisisCursor=null;
   for(const tenant of tenants){
    this.crisisCursor=tenant.id;
    try{const r=await this.community.escalateDueCases(tenant.id);escalated+=r.escalated;failed+=r.failed;}catch{failed++;}
   }
   return{status:'OBSERVED',escalated,failed};
  }finally{this.crisisBusy=false;}
 }
 async pulseSpecialistSchedules(){
  if(this.stopping||!specialistScheduleConfigured()||!this.agents||this.specialistBusy)return{status:'DISABLED_OR_BUSY',observed:0,failed:0};
  this.specialistBusy=true;
  let observed=0,failed=0;
  try{
   // Close-out Z8: the due-check per tenant is one cheap query, so visit more tenants per tick; with only five,
   // a scheduled batch waited O(tenants/5) ticks and stalled on deployments with many organizations.
   const tenants=await this.db.organization.findMany({where:this.specialistCursor?{id:{gt:this.specialistCursor}}:{},orderBy:{id:'asc'},take:TENANTS_PER_PULSE,select:{id:true}});
   if(!tenants.length)this.specialistCursor=null;
   for(const tenant of tenants){this.specialistCursor=tenant.id;try{const result=await this.agents.runDueSpecialistSchedule(tenant.id);observed++;if(result.status==='NEEDS_INTERVENTION')failed++;}catch{failed++;}}
   return{status:'OBSERVED',observed,failed};
  }finally{this.specialistBusy=false;}
 }
 async pulseRecurringDag(){
  if(this.stopping||!dagRecurringConfigured()||!this.workflows||this.recurringBusy)return{status:'DISABLED_OR_BUSY',observed:0,failed:0};
  this.recurringBusy=true;
  let observed=0,failed=0;
  try{
   const tenants=await this.db.organization.findMany({where:this.recurringCursor?{id:{gt:this.recurringCursor}}:{},orderBy:{id:'asc'},take:TENANTS_PER_PULSE,select:{id:true}});
   if(!tenants.length)this.recurringCursor=null;
   for(const tenant of tenants){
    this.recurringCursor=tenant.id;
    try{const result=await this.workflows.runDueRecurringDag(tenant.id);observed+=result.observed;}catch{failed++;}
    // Close-out Z2: due SCHEDULE steps of any offline run are resumed on the same opted-in worker pass.
    try{observed+=(await this.workflows.runDueSchedules(tenant.id)).resumed;}catch{failed++;}
   }
   return{status:'OBSERVED',observed,failed};
  }finally{this.recurringBusy=false;}
 }
 async tick():Promise<{claimed:boolean;runId?:string;status:string}>{
  if(this.stopping)return {claimed:false,status:'STOPPING'};
  if(this.busy)return {claimed:false,status:'BUSY'};
  this.busy=true;
  try{
   if(dagRecurringConfigured()){
    try{const pulse=await this.pulseRecurringDag();if(pulse.failed)this.log.warn('Recurring DAG dispatch intervention required: '+pulse.failed);}
    catch{this.log.warn('Recurring DAG scan failed; brain work continues');}
   }
   if(specialistScheduleConfigured()){
    try{const pulse=await this.pulseSpecialistSchedules();if(pulse.failed)this.log.warn('Specialist schedule intervention required: '+pulse.failed);}
    catch{this.log.warn('Specialist scheduler scan failed; brain work continues');}
   }
   if(crisisSlaWorkerConfigured()){
    try{const crisis=await this.pulseCommunitySla();if(crisis.failed)this.log.warn('Community SLA evaluation failures: '+crisis.failed);}
    catch{this.log.warn('Community SLA scan failed; brain work continues');}
   }
   if(reviewedWatchWorkerConfigured()){
    try{const watch=await this.pulseReviewedWatches();if(watch.failed)this.log.warn('Reviewed watch evaluation failures: '+watch.failed);}
    catch{this.log.warn('Reviewed watch scan failed; brain work continues');}
   }
   // A dedicated scheduler deployment can poll reviewed specialist grants
   // without claiming general brain work. Default behavior is unchanged.
   if(process.env.MARKETING_BRAIN_RUN_DISPATCH_ENABLED==='false')return{claimed:false,status:'SPECIALIST_OR_MAINTENANCE_ONLY'};
   const tenants=await this.db.organization.findMany({
    where:this.tenantScanCursor?{id:{gt:this.tenantScanCursor}}:{},
    orderBy:{id:'asc'},take:50,select:{id:true}
   });
   if(!tenants.length)this.tenantScanCursor=null;
   let run:{id:string;organizationId:string}|null=null;
   for(const tenant of tenants){
    this.tenantScanCursor=tenant.id;
    const pending=await withMarketingTenant(this.db,tenant.id,tx=>
     tx.brainRun.findFirst({where:{organizationId:tenant.id,status:'PENDING'},
      orderBy:{createdAt:'asc'},select:{id:true,organizationId:true}}));
    if(pending){run=pending;break;}
   }
   if(!run){await this.deliverBrainEvents();
    if(this.workerId&&this.workerHealth)void this.workerHealth.heartbeat(this.workerId,'EMPTY').catch(()=>{});
    return {claimed:false,status:'EMPTY'};}
   try{
    const completed=await this.executor.execute(run.organizationId,run.id);
    await this.deliverBrainEvents();
    if(this.workerId&&this.workerHealth)void this.workerHealth.heartbeat(this.workerId,'RUN_COMPLETED').catch(()=>{});
    return {claimed:true,runId:run.id,status:completed.status};
   }catch(error){
    // A losing CAS race is normal. The executor owns durable failure states.
    this.log.warn('Brain run not completed: '+run.id+' '+(error instanceof Error?error.message:'unknown error'));
    await this.deliverBrainEvents();
    if(this.workerId&&this.workerHealth)void this.workerHealth.heartbeat(this.workerId,'RUN_FAILED').catch(()=>{});
    return {claimed:false,runId:run.id,status:'CLAIMED_ELSEWHERE_OR_NEEDS_INTERVENTION'};
   }
  }finally{this.busy=false;}
 }
}
