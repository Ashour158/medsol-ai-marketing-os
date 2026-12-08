import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {ConfigReportingService} from './config-reporting.service.js';
import {SettingsService,effectiveSettingsInTransaction} from './settings.service.js';
import {X4AdminOperations} from './x4-admin-operations.js';
import {ReportingService} from './reporting.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {evaluateKpi,parseKpiDefinition} from './custom-kpi.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';

describe.skipIf(!enabled)('Close-out K10 PostgreSQL: configuration release, custom fields and custom KPIs',()=>{
 const db=new PrismaClient();
 const a='k10-a-'+randomUUID(),b='k10-b-'+randomUUID();
 const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
 const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
 const settings=new SettingsService(integrationRuntime),svc=new ConfigReportingService(integrationRuntime,settings),x4=new X4AdminOperations(integrationRuntime);
 const displayName=()=>withMarketingTenant(db,a,async tx=>(await effectiveSettingsInTransaction(tx,a))['org.displayName']);
 const audits=(action:string)=>withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,action}}));
 const approvedPackage=async(name:string)=>{
  const p=await x4.package(maker,{title:'Rename to '+name,patch:{'org.displayName':name}});
  const s=await x4.packageReview(maker,p.id,{expectedVersion:p.version},false);
  const d=await x4.packageReview(checker,p.id,{expectedVersion:s.version,decision:'APPROVED',rationale:'Checked'},true);
  return d;
 };
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:a,name:'K10 A'},{id:b,name:'K10 B'}]});
  await db.user.createMany({data:[maker,checker,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
  for(const u of [maker,checker,viewer,foreign])await hydrateIdentityForTest(db,u);
 });
 afterAll(async()=>{
  for(const t of ['customKpiDefinition','customFieldValue','marketingFieldDefinition','marketingEvent','marketingConfigPackage','settingsDocument','approval','auditEvent'] as const)
   await (db as any)[t].deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  // ConfigReleaseApplication is append-only (trigger): its rows and their organization stay behind.
  await db.user.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
  await db.$disconnect();
 });

 it('applies an independently approved package atomically, verifies it, and rolls it back',async()=>{
  const before=await displayName();
  const p=await approvedPackage('Nile Health Marketing');
  expect(p.status).toBe('REVIEW_ACCEPTED_NOT_APPLIED');
  await expect(svc.releaseApply(viewer,p.id,{expectedVersion:p.version})).rejects.toThrow('Marketing permission denied: config:manage');
  await expect(svc.releaseApply(foreign,p.id,{expectedVersion:p.version})).rejects.toThrow('Configuration package not found');
  await expect(svc.releaseApply(maker,p.id,{expectedVersion:p.version+3})).rejects.toThrow('changed since you opened it');
  const applied=await svc.releaseApply(maker,p.id,{expectedVersion:p.version});
  expect(applied).toMatchObject({status:'APPLIED',verification:{ok:true,mismatches:[]}});
  expect(await displayName()).toBe('Nile Health Marketing');
  await expect(svc.releaseApply(maker,p.id,{expectedVersion:p.version+1})).rejects.toThrow('not yet applied');
  await expect(svc.releaseRollback(maker,p.id,{expectedVersion:p.version+1,reason:'no'})).rejects.toThrow('reason');
  const rolled=await svc.releaseRollback(checker,p.id,{expectedVersion:p.version+1,reason:'Brand name not approved by legal'});
  expect(rolled).toMatchObject({status:'ROLLED_BACK',verification:{ok:true}});
  expect(await displayName()).toEqual(before);
  const history=await svc.releaseHistory(maker,p.id);
  expect(history.history.map(h=>h.action)).toEqual(['APPLY','ROLLBACK']);
  expect(await audits('CONFIG_RELEASE_APPLIED')).toBe(1);
  expect(await audits('CONFIG_RELEASE_ROLLED_BACK')).toBe(1);
  await expect(withMarketingTenant(db,a,tx=>tx.configReleaseApplication.updateMany({where:{organizationId:a},data:{reason:'rewritten'}}))).rejects.toThrow('append-only');
 });

 it('refuses to apply an unapproved package or roll back over later settings changes',async()=>{
  const draft=await x4.package(maker,{title:'Unreviewed',patch:{'org.displayName':'Unreviewed'}});
  await expect(svc.releaseApply(maker,draft.id,{expectedVersion:draft.version})).rejects.toThrow('independently approved');
  const p=await approvedPackage('Second Name');
  await svc.releaseApply(maker,p.id,{expectedVersion:p.version});
  const doc=await settings.get(maker,'ORGANIZATION','');
  await settings.update(maker,{scope:'ORGANIZATION',ref:'',expectedVersion:doc.version,patch:{'org.displayName':'Changed by hand'}});
  await expect(svc.releaseRollback(maker,p.id,{expectedVersion:p.version+1,reason:'Undo the second name'})).rejects.toThrow('Settings changed after this release');
  // A package reviewed against an older settings version cannot be applied either.
  const stale=await approvedPackage('Stale Name');
  const now=await settings.get(maker,'ORGANIZATION','');
  await settings.update(maker,{scope:'ORGANIZATION',ref:'',expectedVersion:now.version,patch:{'org.displayName':'Moved on'}});
  await expect(svc.releaseApply(maker,stale.id,{expectedVersion:stale.version})).rejects.toThrow('Settings changed after this package was reviewed');
 });

 it('validates and versions custom field values on a real owner object',async()=>{
  await x4.saveField(maker,{expectedVersion:0,definition:{objectType:'EVENT',key:'region',label:'Region',fieldType:'TEXT',required:true,options:[]}});
  await x4.saveField(maker,{expectedVersion:0,definition:{objectType:'EVENT',key:'booth_size',label:'Booth size',fieldType:'NUMBER',required:false,options:[]}});
  const ev=await withMarketingTenant(db,a,tx=>tx.marketingEvent.create({data:{organizationId:a,title:'Cardio summit',eventType:'CONFERENCE',purpose:'p',audience:'HCP',venue:'Cairo',
   virtual:false,startsAt:new Date('2026-12-10T09:00:00Z'),endsAt:new Date('2026-12-10T17:00:00Z'),timeZone:'Africa/Cairo',capacity:100,goals:{},budget:{},checklist:[],
   runOfShow:[],currency:'USD',status:'DRAFT',createdBy:maker.userId}}));
  await expect(svc.saveCustomFields(maker,'EVENT',ev.id,{expectedVersion:0,values:{booth_size:12}})).rejects.toThrow('Region');
  await expect(svc.saveCustomFields(maker,'EVENT',ev.id,{expectedVersion:0,values:{region:'North',colour:'red'}})).rejects.toThrow('Unknown custom field');
  await expect(svc.saveCustomFields(maker,'EVENT','missing-event',{expectedVersion:0,values:{region:'North'}})).rejects.toThrow('Event not found');
  await expect(svc.saveCustomFields(viewer,'EVENT',ev.id,{expectedVersion:0,values:{region:'North'}})).rejects.toThrow('Marketing permission denied: events:manage');
  await expect(svc.saveCustomFields(foreign,'EVENT',ev.id,{expectedVersion:0,values:{region:'North'}})).rejects.toThrow('Event not found');
  const saved=await svc.saveCustomFields(maker,'EVENT',ev.id,{expectedVersion:0,values:{region:'North',booth_size:12}});
  expect(saved).toMatchObject({version:1,values:{region:'North',booth_size:12}});
  await expect(svc.saveCustomFields(maker,'EVENT',ev.id,{expectedVersion:0,values:{region:'South'}})).rejects.toThrow('changed since you opened them');
  const list=await svc.customFields(maker,'EVENT');
  expect(list.objects.find(o=>o.id===ev.id)).toMatchObject({label:'Cardio summit',version:1,values:{region:'North'}});
  expect((await svc.customFields(foreign,'EVENT')).objects).toEqual([]);
  await expect(svc.customFields(maker,'INVOICE')).rejects.toThrow('objectType must be one of');
  expect(await audits('CUSTOM_FIELDS_SAVED')).toBe(1);
 });

 it('runs the custom KPI lifecycle with maker ≠ checker, lineage, missing ≠ zero and the report',async()=>{
  const k=await svc.saveKpi(maker,{expectedVersion:0,definition:{name:'Decisions this month',metricId:'approvals.decided',windowDays:30,direction:'INCREASE',target:2,warnAt:1}});
  const s=await svc.kpiAction(maker,k.id,'submit',{expectedVersion:k.version});
  expect(s.status).toBe('IN_REVIEW');
  await expect(svc.kpiAction(maker,k.id,'decide',{expectedVersion:s.version,decision:'APPROVED'})).rejects.toThrow('Independent reviewer required');
  const d=await svc.kpiAction(checker,k.id,'decide',{expectedVersion:s.version,decision:'APPROVED'});
  expect(d.status).toBe('APPROVED');
  await expect(svc.saveKpi(maker,{id:k.id,expectedVersion:d.version,definition:{name:'Edited',metricId:'approvals.decided',windowDays:30,direction:'INCREASE',target:3}}))
   .rejects.toThrow('Only a draft KPI can be edited');
  // A KPI on a source with no records is NO_DATA, never zero.
  const empty=await svc.saveKpi(maker,{expectedVersion:0,definition:{name:'Leads this month',metricId:'leads.created',windowDays:30,direction:'INCREASE',target:10}});
  const es=await svc.kpiAction(maker,empty.id,'submit',{expectedVersion:empty.version});
  await svc.kpiAction(checker,empty.id,'decide',{expectedVersion:es.version,decision:'APPROVED'});
  const view=await svc.kpis(maker);
  const decided=view.kpis.find(x=>x.id===k.id)!.result as {value:number;status:string;lineage:{source:string}};
  expect(decided.value).toBeGreaterThanOrEqual(2);
  expect(decided).toMatchObject({status:'ON_TRACK',lineage:{source:'Approval'}});
  expect(view.kpis.find(x=>x.id===empty.id)!.result).toMatchObject({value:null,status:'NO_DATA'});
  await expect(svc.saveKpi(viewer,{expectedVersion:0,definition:{name:'Nope',metricId:'approvals.decided',windowDays:7,direction:'INCREASE',target:1}}))
   .rejects.toThrow('Marketing permission denied: reports:manage');
  expect((await svc.kpis(foreign)).kpis).toEqual([]);
  const report=await new ReportingService(integrationRuntime).run(maker,'custom-kpis',{from:'2026-11-01',to:'2026-11-29'});
  expect(report.rows.map(r=>r.kpi)).toEqual(expect.arrayContaining(['Decisions this month','Leads this month']));
  expect(report.rows.find(r=>r.kpi==='Leads this month')).toMatchObject({value:null,status:'NO_DATA'});
  const r=await svc.kpiAction(maker,k.id,'retire',{expectedVersion:d.version,reason:'Replaced by a quarterly KPI'});
  expect(r.status).toBe('RETIRED');
  expect(await audits('CUSTOM_KPI_RETIRE')).toBe(1);
 });

 it('Part XV WF75: a ratio KPI divides two governed metrics and a zero denominator is NO_DATA, never zero or infinity',async()=>{
  const def=parseKpiDefinition({name:'Decisions per completed event',description:'',metricId:'approvals.decided',windowDays:30,direction:'INCREASE',target:1,
   per:{metricId:'events.completed'}});
  const at=new Date();
  const ev=(outcome:unknown)=>withMarketingTenant(db,a,tx=>tx.marketingEvent.create({data:{organizationId:a,title:'Ratio event',eventType:'CONFERENCE',purpose:'p',audience:'HCP',venue:'Cairo',
   virtual:false,startsAt:new Date(at.getTime()-2*86400000),endsAt:new Date(at.getTime()-86400000),timeZone:'Africa/Cairo',capacity:10,goals:{},budget:{},checklist:[],
   runOfShow:[],currency:'USD',status:'DRAFT',createdBy:maker.userId,...(outcome===undefined?{}:{outcome:outcome as never})}}));
  const decided=await withMarketingTenant(db,a,tx=>tx.approval.count({where:{organizationId:a,decision:{not:'PENDING'},decidedAt:{gte:new Date(at.getTime()-31*86400000)}}}));
  expect(decided).toBeGreaterThan(0);
  await ev(undefined);
  const none=await withMarketingTenant(db,a,tx=>evaluateKpi(tx,a,def,at));
  expect(none).toMatchObject({value:null,status:'NO_DATA',unit:'ratio',lineage:{per:{metricId:'events.completed',denominator:0}}});
  await ev({attendees:40});await ev({attendees:20});
  const two=await withMarketingTenant(db,a,tx=>evaluateKpi(tx,a,def,at));
  expect(two).toMatchObject({value:Math.round(decided/2*10000)/10000,unit:'ratio',lineage:{metricId:'approvals.decided',per:{numerator:decided,denominator:2}}});
  // Another tenant's events never reach this tenant's denominator.
  expect(await withMarketingTenant(db,b,tx=>evaluateKpi(tx,b,def,at))).toMatchObject({value:null,status:'NO_DATA'});
 });
});
