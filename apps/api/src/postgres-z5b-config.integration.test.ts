import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import type {PrismaService} from './prisma.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {Y2AdminOperations} from './y2-admin-operations.js';
import {Y2KitOperations} from './y2-kit-operations.js';
import {Y2ImportOperations} from './y2-import-operations.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {SyntheticAudienceEmailService} from './synthetic-audience-email.service.js';
import {digestOf,validateMarketingContext} from './k6-context.js';
import {communityElapsedPolicy} from './wf69-sla-clock.js';
import {saveServiceCatalogIn} from './x1-work-operations.js';
import {NotificationService} from './notification.service.js';
import {DashboardService} from './dashboard.service.js';
import {ReportingService} from './reporting.service.js';
import type {MarketingCommandCenterService} from './marketing-command-center.service.js';
import {recordDueKpiSnapshots} from './kpi-history.js';
import {readKnowledgeStudio} from './knowledge-studio.js';
import {ConfigReportingService} from './config-reporting.service.js';
import {SettingsService} from './settings.service.js';
import {X4AdminOperations} from './x4-admin-operations.js';
import {cadenceSignals} from './agent-cadence.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z5b configuration and data in PostgreSQL',()=>{
 const db=new PrismaClient();
 const prisma=db as unknown as PrismaService;
 const org='z5b-'+randomUUID(),foreignOrg='z5b-'+randomUUID();
 const person=(role:string,organizationId=org)=>{
  const id=randomUUID();
  return {userId:id,role,organizationId,email:id+'@example.invalid',subject:id};
 };
 const maker=person('ADMIN'),checker=person('ADMIN'),viewer=person('VIEWER'),other=person('ADMIN',foreignOrg);
 const learning=new MarketingLearningService(integrationRuntime);
 const admin=new Y2AdminOperations(integrationRuntime,learning);
 const fieldAdmin=new X4AdminOperations(integrationRuntime);
 const configuration=new ConfigReportingService(integrationRuntime,new SettingsService(integrationRuntime));
 const kits=new Y2KitOperations(integrationRuntime);
 const imports=new Y2ImportOperations(integrationRuntime,new SyntheticAudienceEmailService(integrationRuntime));
 const notifications=new NotificationService(integrationRuntime);
 const reporting=new ReportingService(integrationRuntime);
 const dashboard=new DashboardService(integrationRuntime,reporting,{} as MarketingCommandCenterService);
 const approved={decision:'APPROVED',rationale:'Independent evidence review'};

 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z5b fixture'},{id:foreignOrg,name:'Z5b cross-tenant fixture'}]});
  for(const identity of [maker,checker,viewer,other]){
   await withMarketingTenant(db,identity.organizationId,tx=>tx.user.create({data:{
    id:identity.userId,organizationId:identity.organizationId,email:identity.email,
    name:identity.userId,role:identity.role,oidcSubject:identity.subject,
   }}));
   await hydrateIdentityForTest(db,identity);
  }
 });
 afterAll(()=>db.$disconnect());

 async function versionOneKit(kitId:string,label:string){
  return withMarketingTenant(db,org,async tx=>{
   const service=await saveServiceCatalogIn(tx,maker,{
    name:'Kit '+kitId+': '+label+' request',policy:communityElapsedPolicy('NORMAL'),
    requiredFields:['brief'],defaultAssigneeRole:'ADMIN',enabled:true,expectedVersion:0,
   });
   const row=await tx.managementKitInstallation.create({data:{
    organizationId:org,kitId,kitVersion:1,state:'INSTALLED',requestedBy:maker.userId,
    manifest:{services:[{id:service.id,version:service.version,name:service.name}],settings:null,preserved:[]},
   }});
   return {row,service};
  });
 }
 const proposeKit=(kitId:string,expectedVersion:number,action='UPGRADE')=>kits.propose(maker,{
  kitId,expectedVersion,action,defaultAssigneeRole:'ADMIN',
 });
 async function scheduledOffboarding(){
  const {requests}=await admin.deletion(maker) as {requests:{id:string;status:string;version:number}[]};
  const prior=requests.find(row=>row.status==='SCHEDULED'||row.status==='READY_FOR_HANDOFF');
  if(prior)await admin.decideDeletion(checker,prior.id,{decision:'CANCELLED',expectedVersion:prior.version,rationale:'Reset fixture'});
  const requested=await admin.deletion(maker,{reason:'Controlled internal handoff fixture'}) as {id:string;version:number};
  return admin.decideDeletion(checker,requested.id,{...approved,expectedVersion:requested.version});
 }
 async function approveImport(id:string,version:number){
  await imports.action(maker,id,{action:'SUBMIT',expectedVersion:version});
  await imports.action(checker,id,{...approved,action:'DECIDE',expectedVersion:version+1});
  return version+2;
 }
 const mapping={code:'code',name:'name',vendor:'vendor'};
 const productCsv=(code:string)=>'code,name,vendor\n'+code+',Fixture,Test vendor';

 it('upgrades owned v1 services in place and uninstalls only unchanged owned services',async()=>{
  const {row,service}=await versionOneKit('function-events','Events');
  const pending=await proposeKit(row.kitId,row.version);
  const upgraded=await kits.decide(checker,pending.id,{...approved,expectedVersion:pending.version});
  expect(upgraded).toMatchObject({kitVersion:2,state:'INSTALLED',externalEffectsAuthorized:false});
  const owned=await withMarketingTenant(db,org,tx=>tx.workServiceCatalog.findMany({
   where:{organizationId:org,name:{startsWith:'Kit function-events: '}},
  }));
  expect(owned).toEqual(expect.arrayContaining([
   expect.objectContaining({id:service.id,version:2,enabled:true}),
   expect.objectContaining({name:'Kit function-events: Events handoff review',requiredFields:['brief','handoffNotes']}),
  ]));
  await withMarketingTenant(db,org,tx=>saveServiceCatalogIn(tx,maker,{
   id:service.id,name:service.name,policy:communityElapsedPolicy('NORMAL'),requiredFields:['brief','tenantField'],
   defaultAssigneeRole:'ADMIN',enabled:true,expectedVersion:2,
  }));
  const removal=await proposeKit(row.kitId,upgraded.version,'UNINSTALL');
  const done=await kits.decide(checker,removal.id,{...approved,expectedVersion:removal.version});
  expect(done).toMatchObject({state:'UNINSTALLED',manifest:{preserved:[service.id]}});
  const current=await withMarketingTenant(db,org,tx=>tx.workServiceCatalog.findMany({
   where:{organizationId:org,id:{in:owned.map(row=>row.id)}},
  }));
  expect(current).toEqual(expect.arrayContaining([
   expect.objectContaining({id:service.id,enabled:true,requiredFields:['brief','tenantField']}),
   expect.objectContaining({name:'Kit function-events: Events handoff review',enabled:false}),
  ]));
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{
   organizationId:org,objectId:row.id,action:'Y2_KIT_DECIDED',
  }}))).toBe(2);
 });

 it('returns named configuration and subscription permission refusals',async()=>{
  await expect(kits.propose(viewer,{kitId:'function-events',action:'INSTALL',expectedVersion:0,defaultAssigneeRole:'ADMIN'}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('config:manage')});
  await expect(imports.preview(viewer,randomUUID(),{})).rejects.toMatchObject({status:403,message:expect.stringContaining('config:manage')});
  await expect(admin.decideDeletion(viewer,randomUUID(),{...approved,expectedVersion:1}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('settings:manage')});
 });

 it('refuses another tenant access to real kit, import and offboarding records',async()=>{
  const {row}=await versionOneKit('function-field','Field');
  const upload=await imports.stage(maker,{kind:'PRODUCT',mapping,csv:productCsv('CROSS-TENANT')});
  const handoff=await scheduledOffboarding();
  await expect(kits.decide(other,row.id,{...approved,expectedVersion:row.version})).rejects.toMatchObject({status:404});
  await expect(imports.preview(other,upload.id,{})).rejects.toMatchObject({status:404});
  await expect(imports.action(other,upload.id,{action:'COMMIT',batch:0,expectedVersion:upload.version})).rejects.toMatchObject({status:404});
  await expect(admin.decideDeletion(other,handoff.id,{...approved,expectedVersion:handoff.version})).rejects.toMatchObject({status:404});
 });

 it('returns 409 for stale versions on all three workflows',async()=>{
  const {row}=await versionOneKit('function-brand','Brand');
  await expect(proposeKit(row.kitId,row.version+1)).rejects.toMatchObject({status:409});
  const upload=await imports.stage(maker,{kind:'PRODUCT',mapping,csv:productCsv('STALE')});
  await expect(imports.action(maker,upload.id,{action:'SUBMIT',expectedVersion:upload.version+1})).rejects.toMatchObject({status:409});
  const handoff=await scheduledOffboarding();
  await expect(admin.decideDeletion(checker,handoff.id,{decision:'CANCELLED',expectedVersion:1,rationale:'Stale'}))
   .rejects.toMatchObject({status:409});
 });

 it('requires different actors for kit, import and offboarding approvals',async()=>{
  const {row}=await versionOneKit('function-social','Social');
  const kit=await proposeKit(row.kitId,row.version);
  await expect(kits.decide(maker,kit.id,{...approved,expectedVersion:kit.version})).rejects.toThrow('Independent reviewer');
  const upload=await imports.stage(maker,{kind:'PRODUCT',mapping,csv:productCsv('OWN-REVIEW')});
  await imports.action(maker,upload.id,{action:'SUBMIT',expectedVersion:upload.version});
  await expect(imports.action(maker,upload.id,{...approved,action:'DECIDE',expectedVersion:upload.version+1}))
   .rejects.toThrow('Independent reviewer');
  const handoff=await scheduledOffboarding();
  await withMarketingTenant(db,org,tx=>tx.tenantDeletionRequest.update({where:{id:handoff.id},data:{notBefore:new Date('2025-01-01')}}));
  const readiness={accessReviewRef:'Access register',retentionReviewRef:'Retention register',handoffOwnerId:checker.userId};
  await expect(admin.decideDeletion(maker,handoff.id,{
   decision:'READY_FOR_HANDOFF',expectedVersion:handoff.version,rationale:'Review fixture',readiness,
  })).rejects.toMatchObject({status:403,message:expect.stringContaining('Independent offboarding reviewer')});
 });

 it('records and cancels a verified offboarding handoff while deletion stays disabled',async()=>{
  const handoff=await scheduledOffboarding();
  const readiness={accessReviewRef:'Access review row',retentionReviewRef:'Retention review row',handoffOwnerId:checker.userId};
  const action={decision:'READY_FOR_HANDOFF',expectedVersion:handoff.version,rationale:'Review fixture',readiness};
  await expect(admin.decideDeletion(checker,handoff.id,action)).rejects.toMatchObject({status:409});
  await withMarketingTenant(db,org,tx=>tx.tenantDeletionRequest.update({where:{id:handoff.id},data:{notBefore:new Date('2025-01-01')}}));
  const ready=await admin.decideDeletion(checker,handoff.id,action);
  expect(ready).toMatchObject({status:'READY_FOR_HANDOFF',readiness:{...readiness,reviewedBy:checker.userId},deletionExecuted:false});
  const cancelled=await admin.decideDeletion(checker,ready.id,{decision:'CANCELLED',expectedVersion:ready.version,rationale:'Operator cancel'});
  expect(cancelled).toMatchObject({status:'CANCELLED',deletionExecuted:false,externalEffectsAuthorized:false});
  const audit=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({
   where:{organizationId:org,objectId:ready.id,action:{startsWith:'Y2_OFFBOARDING'}},orderBy:{occurredAt:'asc'},
  }));
  expect(audit.map(row=>row.action)).toEqual(['Y2_OFFBOARDING_HANDOFF_READY','Y2_OFFBOARDING_CANCELLED']);
  expect(await db.organization.findUnique({where:{id:org}})).toBeTruthy();
 });

 it('commits reviewed target updates, reports record-version conflicts and writes native audit',async()=>{
  const product=await withMarketingTenant(db,org,tx=>tx.marketingProduct.create({data:{organizationId:org,code:'REVISION',name:'Original'}}));
  const csv=['code,name,vendor,target,version','REVISION,Approved revision,Updated,'+product.id+',1'].join('\n');
  const updateMapping={...mapping,targetId:'target',expectedVersion:'version'};
  const staged=await imports.stage(maker,{kind:'PRODUCT',mapping:updateMapping,csv});
  const version=await approveImport(staged.id,staged.version);
  expect(await imports.action(checker,staged.id,{action:'COMMIT',batch:0,expectedVersion:version}))
   .toMatchObject({updated:1,rows:[{id:product.id,version:2,status:'UPDATED'}]});
  const stale=await imports.stage(maker,{kind:'PRODUCT',mapping:updateMapping,csv});
  const staleVersion=await approveImport(stale.id,stale.version);
  expect(await imports.action(checker,stale.id,{action:'COMMIT',batch:0,expectedVersion:staleVersion}))
   .toMatchObject({updated:0,failed:1,rows:[{httpStatus:409}]});
  const native=await withMarketingTenant(db,org,tx=>tx.marketingProduct.findFirst({where:{organizationId:org,id:product.id}}));
  expect(native).toMatchObject({version:2,name:'Approved revision'});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{
   organizationId:org,objectId:product.id,action:'Y2_PRODUCT_IMPORT_UPDATED',
  }}))).toMatchObject({actorId:checker.userId});
 });

 it('imports only explicit synthetic consent updates without changing the fixture identity',async()=>{
  const brand=await withMarketingTenant(db,org,tx=>tx.brand.create({
   data:{organizationId:org,slug:'z5b-import',name:'Synthetic fixture brand',createdBy:maker.userId},
  }));
  const contactMapping={fixtureKey:'fixture',brandId:'brand',consentEvidence:'evidence'};
  const fixture='fixture-private-z5b-contact';
  const seed=await imports.stage(maker,{
   kind:'CONTACT',mapping:contactMapping,csv:'fixture,brand,evidence\n'+fixture+','+brand.id+',',
  });
  const version=await approveImport(seed.id,seed.version);
  const result=await imports.action(checker,seed.id,{action:'COMMIT',batch:0,expectedVersion:version}) as {rows:{id:string}[]};
  const contactId=result.rows[0]!.id;
  const update=await imports.stage(maker,{
   kind:'CONTACT',mapping:{...contactMapping,targetId:'target',expectedVersion:'sequence'},
   csv:'fixture,brand,evidence,target,sequence\n'+[fixture,brand.id,'fixture-z5b-consent-case',contactId,'0'].join(','),
  });
  const revised=await approveImport(update.id,update.version);
  expect(await imports.action(checker,update.id,{action:'COMMIT',batch:0,expectedVersion:revised})).toMatchObject({
   updated:1,rows:[{id:contactId,version:1,syntheticOnly:true}],
  });
  expect(await withMarketingTenant(db,org,tx=>tx.marketingSyntheticConsent.findFirst({
   where:{organizationId:org,contactId},
  }))).toMatchObject({action:'SIMULATED_OPT_IN',sequence:1});
 });

 it('updates an editable event and preserves its native goals and budget',async()=>{
  const event=await withMarketingTenant(db,org,tx=>tx.marketingEvent.create({data:{
   organizationId:org,title:'Original event',eventType:'WORKSHOP',purpose:'Testing',audience:'Staff',venue:'Lab',
   virtual:false,startsAt:new Date('2025-01-01'),endsAt:new Date('2025-01-02'),timeZone:'UTC',capacity:100,
   status:'IDEA',goals:{leads:2,meetings:3,attendance:20,pipelineMinor:500},budget:[{name:'Internal fixture',plannedMinor:200}],
   currency:'USD',checklist:[],runOfShow:[],createdBy:maker.userId,
  }}));
  const header=['title','eventType','startsAt','endsAt','timeZone','capacity','purpose','audience','venue','targetId','expectedVersion'];
  const row=['Revised','WORKSHOP','2025-01-01T10:00:00.000Z','2025-01-01T12:00:00.000Z','UTC','20','Review','Staff','Lab',event.id,'1'];
  const staged=await imports.stage(maker,{
   kind:'EVENT',mapping:Object.fromEntries(header.map(key=>[key,key])),csv:header.join(',')+'\n'+row.join(','),
  });
  const version=await approveImport(staged.id,staged.version);
  expect(await imports.action(checker,staged.id,{action:'COMMIT',batch:0,expectedVersion:version}))
   .toMatchObject({updated:1,rows:[{id:event.id,version:2}]});
  const native=await withMarketingTenant(db,org,tx=>tx.marketingEvent.findFirst({where:{organizationId:org,id:event.id}}));
  expect(native).toMatchObject({title:'Revised',goals:event.goals,budget:[expect.objectContaining({plannedMinor:200})]});
 });

 it('stages, previews, approves and commits 10,000 real PostgreSQL import rows',async({signal})=>{
  // Keep the load rehearsal's identity cache local to this case.
  const loader={...maker},reviewer={...checker};
  const csv=['code,name,vendor',...Array.from({length:10000},(_,i)=>'LOAD-'+i+',Synthetic load fixture,')].join('\n');
  const staged=await imports.stage(loader,{kind:'PRODUCT',csv,mapping});
  expect(staged).toMatchObject({rowCount:10000,invalidCount:0});
  expect(staged.rows).toHaveLength(100);
  const preview=await imports.preview(reviewer,staged.id,{batch:'99'});
  expect(preview.rows.at(-1)).toMatchObject({line:10001,values:{code:'LOAD-9999'}});
  await imports.action(loader,staged.id,{action:'SUBMIT',expectedVersion:staged.version});
  await imports.action(reviewer,staged.id,{...approved,action:'DECIDE',expectedVersion:staged.version+1});
  const version=staged.version+2;
  for(let batch=0;batch<100;batch++){
   signal.throwIfAborted();
   expect(await imports.action(reviewer,staged.id,{action:'COMMIT',batch,expectedVersion:version}))
    .toMatchObject({created:100,failed:0,replayed:false,updated:0});
  }
  signal.throwIfAborted();
  expect(await imports.action(reviewer,staged.id,{action:'COMMIT',batch:99,expectedVersion:version}))
   .toMatchObject({created:100,replayed:true});
  expect(await withMarketingTenant(db,org,tx=>tx.marketingProduct.count({where:{organizationId:org,code:{startsWith:'LOAD-'}}}))).toBe(10000);
 // CI workers share resources. The production 100-row transaction limit still applies.
 },360_000);

 it('routes and audits weekly stale notices using each approved section age',async()=>{
  const old=validateMarketingContext({companyName:'Fixture',description:'Longstanding context',countries:['GB'],languages:['en']});
  const recent=validateMarketingContext({...old,countries:['EG']});
  const now=new Date();
  const profile=await withMarketingTenant(db,org,async tx=>{
   await tx.governedProfile.create({data:{
    organizationId:org,kind:'MARKETING_CONTEXT',scopeKey:'org',version:1,status:'SUPERSEDED',content:{...old},
    digest:digestOf(old),decidedAt:new Date(now.getTime()-200*86400000),submittedBy:maker.userId,decidedBy:checker.userId,
   }});
   return tx.governedProfile.create({data:{
    organizationId:org,kind:'MARKETING_CONTEXT',scopeKey:'org',version:2,status:'APPROVED',content:{...recent},
    digest:digestOf(recent),decidedAt:new Date(now.getTime()-86400000),submittedBy:maker.userId,decidedBy:checker.userId,
   }});
  });
  await notifications.sweep(org,now,true);
  await notifications.sweep(org,now,true);
  const rows=await withMarketingTenant(db,org,tx=>tx.notification.findMany({where:{organizationId:org,type:'company.section_stale'}}));
  expect(rows).toHaveLength(2);
  expect(rows.map(row=>row.userId).sort()).toEqual([maker.userId,checker.userId].sort());
  expect(new Set(rows.map(row=>row.title))).toEqual(new Set(['Company setup review due · Company']));
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{
   organizationId:org,objectId:profile.id,action:'COMPANY_SECTION_STALE_REMINDER',
  }}))).toBe(1);
  expect((await withMarketingTenant(db,foreignOrg,tx=>cadenceSignals(tx,foreignOrg,now)))
   .some(signal=>signal.type==='company.section_stale')).toBe(false);
 });

 it('returns ordered native sections for the exact owner and guards corresponding value audit and versions',async()=>{
  const field=(key:string,position:number)=>fieldAdmin.saveField(maker,{
   expectedVersion:0,definition:{objectType:'EVENT',key,label:key,fieldType:'TEXT',required:true,options:[],sectionLabel:'Delivery',position},
  });
  const later=await field('evidence',20);
  await field('registration',10);
  const event=await withMarketingTenant(db,org,tx=>tx.marketingEvent.create({data:{
   organizationId:org,title:'Layout fixture',eventType:'WORKSHOP',purpose:'Testing',audience:'Staff',venue:'Lab',
   virtual:false,startsAt:new Date('2025-01-01'),endsAt:new Date('2025-01-02'),timeZone:'UTC',capacity:100,
   status:'IDEA',goals:{},budget:[],currency:'USD',checklist:[],runOfShow:[],createdBy:maker.userId,
  }}));
  const layout=await configuration.customFields(maker,'EVENT',event.id);
  expect(layout.definitions.map(row=>[row.key,row.sectionLabel])).toEqual([['registration','Delivery'],['evidence','Delivery']]);
  expect(layout.objects).toEqual([{id:event.id,label:event.title,values:{},version:0}]);
  const values={registration:'Coordinator',evidence:'Internal register'};
  const stored=await configuration.saveCustomFields(maker,'EVENT',event.id,{expectedVersion:0,values});
  expect(stored).toMatchObject({version:1,values});
  await expect(configuration.saveCustomFields(viewer,'EVENT',event.id,{expectedVersion:1,values}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('events:manage')});
  await expect(configuration.customFields(other,'EVENT',event.id)).rejects.toMatchObject({status:404});
  await expect(configuration.saveCustomFields(other,'EVENT',event.id,{expectedVersion:1,values})).rejects.toMatchObject({status:404});
  await expect(configuration.saveCustomFields(maker,'EVENT',event.id,{expectedVersion:0,values})).rejects.toMatchObject({status:409});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({
   where:{organizationId:org,objectId:event.id,action:'CUSTOM_FIELDS_SAVED'},
  }))).toBe(1);
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{
   organizationId:org,objectId:later.id,action:'X4_FIELD_SAVED',
  }}))).toMatchObject({actorId:maker.userId});
 });

 it('links an encrypted vault source to its independently reviewed corpus and enforces studio access',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'medsol-z5b-vault-'));
  const previousDir=process.env.MARKETING_DOC_STORAGE_DIR;
  const previousKey=process.env.MARKETING_DOC_STORAGE_KEY;
  process.env.MARKETING_DOC_STORAGE_DIR=directory;
  process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');
  try{
   const b={name:'Corpus intake.txt',mime:'text/plain',base64:Buffer.from('Documented product availability and market context.').toString('base64')};
   const file=await admin.upload(maker,b);
   const body={expectedVersion:file.version,agentScope:['MKT-ANA-001'],expiresAt:new Date(Date.now()+86400000).toISOString()};
   await expect(admin.ingest(viewer,file.id,body)).rejects.toMatchObject({status:403,message:expect.stringContaining('knowledge:manage')});
   await expect(admin.ingest(other,file.id,body)).rejects.toMatchObject({status:404});
   await expect(admin.ingest(maker,file.id,{...body,expectedVersion:file.version+1})).rejects.toMatchObject({status:409});
   const quarantined=await admin.ingest(maker,file.id,body);
   expect((await readKnowledgeStudio(integrationRuntime,maker,{})).corpus).toEqual([]);
   const evidence='Reviewed source provenance and format.';
   await expect(learning.reviewKnowledge(org,maker,quarantined.knowledgeDocumentId,'REVIEW',evidence)).rejects.toThrow('Independent');
   await learning.reviewKnowledge(org,checker,quarantined.knowledgeDocumentId,'REVIEW',evidence);
   expect(await readKnowledgeStudio(integrationRuntime,maker,{})).toMatchObject({
    corpus:[{id:quarantined.knowledgeDocumentId,agentScope:['MKT-ANA-001']}],automaticTraining:false,externalEffectsAuthorized:false,
   });
   expect((await readKnowledgeStudio(integrationRuntime,other,{})).corpus).toEqual([]);
   const vault=await admin.vault(maker);
   expect(vault.documents).toContainEqual(expect.objectContaining({id:file.id,review:{id:quarantined.knowledgeDocumentId,
    status:'REVIEWED',expiresAt:new Date(body.expiresAt)}}));
   expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{
    organizationId:org,objectId:file.id,action:'Y2_VAULT_INGESTED',
   }}))).toMatchObject({actorId:maker.userId});
  }finally{
   if(previousDir===undefined)delete process.env.MARKETING_DOC_STORAGE_DIR;
   else process.env.MARKETING_DOC_STORAGE_DIR=previousDir;
   if(previousKey===undefined)delete process.env.MARKETING_DOC_STORAGE_KEY;
   else process.env.MARKETING_DOC_STORAGE_KEY=previousKey;
   await rm(directory,{recursive:true,force:true});
  }
 });


 it.each([
  {mediaType:'text/csv',text:'Topic,Summary\nIntake,Documented guidance'},
  {mediaType:'text/html',text:'<h1>Intake</h1><p>Documented guidance for approved service requests.</p>'},
 ])('quarantines and independently reviews $mediaType',async({mediaType,text})=>{
  const created=await learning.ingestKnowledge(org,maker,{
   sourceKey:'wf71-document-'+randomUUID(),title:'Intake guidance',text,mediaType,
   accessMode:'AGENT_SCOPED',agentScope:['MKT-ANA-001'],expiresAt:new Date(Date.now()+86400000).toISOString(),
  });
  expect(created.status).toBe('QUARANTINED');
  await expect(learning.reviewKnowledge(org,maker,created.id,'REVIEW','Reviewed intake guidance')).rejects.toThrow('Independent');
  await learning.reviewKnowledge(org,checker,created.id,'REVIEW','Reviewed intake guidance');
  const result=await readKnowledgeStudio(integrationRuntime,maker,{});
  expect(result.corpus).toContainEqual(expect.objectContaining({id:created.id}));
 });

 it('stages and verifies a canary across canonical settings and service catalog owners, then rolls back',async()=>{
  const service=(name:string)=>withMarketingTenant(db,org,tx=>saveServiceCatalogIn(tx,maker,{
   name,policy:communityElapsedPolicy('NORMAL'),requiredFields:['brief'],defaultAssigneeRole:'ADMIN',enabled:true,expectedVersion:0,
  }));
  const [first,second]=[await service('Canary native entry'),await service('Promoted native entry')];
  const read=()=>withMarketingTenant(db,org,async tx=>({
   services:await tx.workServiceCatalog.findMany({where:{organizationId:org,id:{in:[first.id,second.id]}},orderBy:{name:'asc'}}),
   settings:await tx.settingsDocument.findFirst({where:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}}),
  }));
  const created=await fieldAdmin.package(maker,{
   title:'Staged owner release',patch:{'org.locale':'fr'},
   serviceChanges:[first,second].map(item=>({id:item.id,expectedVersion:item.version,enabled:false})),
  });
  const submitted=await fieldAdmin.packageReview(maker,created.id,{expectedVersion:created.version});
  await expect(fieldAdmin.packageReview(maker,created.id,{...approved,expectedVersion:submitted.version},true))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('Independent')});
  const accepted=await fieldAdmin.packageReview(checker,created.id,{...approved,expectedVersion:submitted.version},true);
  const canary={expectedVersion:accepted.version,phase:'CANARY'};
  await expect(configuration.releaseApply(viewer,created.id,canary)).rejects.toMatchObject({
   status:403,message:expect.stringContaining('config:manage'),
  });
  await expect(configuration.releaseApply(other,created.id,canary)).rejects.toMatchObject({status:404});
  await expect(configuration.releaseApply(checker,created.id,{...canary,expectedVersion:created.version})).rejects.toMatchObject({status:409});
  const before=await read();
  expect(await configuration.releaseApply(checker,created.id,canary)).toMatchObject({status:'CANARY_APPLIED',verification:{ok:true}});
  const staged=await read();
  expect(staged.services.map(row=>row.enabled)).toEqual([false,true]);
  expect(staged.settings).toEqual(before.settings);
  expect(await configuration.releaseApply(checker,created.id,{expectedVersion:accepted.version+1,phase:'PROMOTE'}))
   .toMatchObject({status:'APPLIED',verification:{ok:true}});
  expect((await read()).services.map(row=>row.enabled)).toEqual([false,false]);
  expect((await read()).settings?.values).toMatchObject({'org.locale':'fr'});
  expect(await configuration.releaseRollback(checker,created.id,{expectedVersion:accepted.version+2,reason:'Revert fixture'}))
   .toMatchObject({status:'ROLLED_BACK',verification:{ok:true},externalEffectsAuthorized:false});
  expect((await read()).services.map(row=>row.enabled)).toEqual([true,true]);
  const {history}=await configuration.releaseHistory(checker,created.id);
  expect(history.map(entry=>entry.action)).toEqual(['CANARY','PROMOTE','ROLLBACK']);
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{
   organizationId:org,objectId:created.id,action:{in:['CONFIG_RELEASE_CANARY','CONFIG_RELEASE_PROMOTE','CONFIG_RELEASE_ROLLBACK']},
  }}))).toBe(3);
 });

 it('stores named dashboard definitions scoped to their owner and rejects stale edits',async()=>{
  const request={dashboardId:'custom-'+randomUUID(),title:'Operational review',expectedVersion:0,
   widgets:[{id:'ops1',type:'bar',source:'executive',field:'campaigns',title:'Campaign lifecycle'}]};
  const layout=await dashboard.save(maker,request);
  expect(layout).toMatchObject({title:request.title,version:1,externalEffectsAuthorized:false});
  expect((await dashboard.layouts(maker)).layouts).toContainEqual(expect.objectContaining({id:layout.id}));
  expect((await dashboard.layouts(checker)).layouts).not.toContainEqual(expect.objectContaining({id:layout.id}));
  expect((await dashboard.layouts(other)).layouts).not.toContainEqual(expect.objectContaining({id:layout.id}));
  await expect(dashboard.save(viewer,request,true)).rejects.toMatchObject({status:403,message:expect.stringContaining('dashboard:manage')});
  await expect(dashboard.save(maker,request)).rejects.toMatchObject({status:409});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{
   organizationId:org,objectId:layout.id,action:'DASHBOARD_LAYOUT_SAVED',
  }}))).toMatchObject({actorId:maker.userId});
 });

 it('pins KPI recipients in approval and rechecks history, report and dashboard access with real snapshots',async()=>{
  const definition={name:'Private reviewed decisions per hour',metricId:'approvals.decided',per:{metricId:'approvals.median_decision_hours'},windowDays:30,direction:'INCREASE',target:2};
  await expect(configuration.saveKpi(maker,{expectedVersion:0,definition,recipientIds:[other.userId]})).rejects.toMatchObject({status:400});
  const draft=await configuration.saveKpi(maker,{expectedVersion:0,definition,recipientIds:[checker.userId]});
  const review=await configuration.kpiAction(maker,draft.id,'submit',{expectedVersion:draft.version});
  await expect(configuration.kpiAction(maker,draft.id,'decide',{expectedVersion:review.version,decision:'APPROVED'}))
   .rejects.toThrow('Independent reviewer');
  await expect(configuration.kpiAction(checker,draft.id,'decide',{expectedVersion:draft.version,decision:'APPROVED'}))
   .rejects.toMatchObject({status:409});
  const live=await configuration.kpiAction(checker,draft.id,'decide',{expectedVersion:review.version,decision:'APPROVED'});
  expect(live).toMatchObject({recipientIds:[checker.userId],status:'APPROVED'});
  const dashboardId='custom-'+randomUUID();
  const widgets=[
   {id:'campaigns',type:'bar',source:'executive',field:'campaigns',title:'Campaign status'},
   {id:'private-kpi',type:'kpi',source:'custom-kpis',field:'kpi-'+live.id,title:definition.name,size:'wide'},
  ];
  const layout={dashboardId,title:'Team dashboard',expectedVersion:0,widgets};
  await expect(dashboard.save(maker,layout,true)).rejects.toMatchObject({status:403});
  await dashboard.save(checker,layout,true);
  const managerLayout=(await dashboard.layouts(checker)).layouts.find(row=>row.dashboardId===dashboardId);
  expect(managerLayout?.widgets).toEqual(widgets);
  const denied=await dashboard.layouts(maker);
  expect(denied.catalog.some(w=>w.field==='kpi-'+live.id)).toBe(false);
  expect(denied.layouts.find(row=>row.dashboardId===dashboardId)?.widgets).toEqual([
   widgets[0],{id:'private-kpi',size:'wide',hidden:true},
  ]);
  await recordDueKpiSnapshots(integrationRuntime,org);
  await recordDueKpiSnapshots(integrationRuntime,org);
  const visible=await configuration.kpiHistory(checker,live.id,{});
  expect(visible.history).toHaveLength(1);
  expect(visible.history[0]).toMatchObject({definitionVersion:live.version,result:{lineage:{
   source:'Approval',computedAt:expect.any(String),simulatedSource:false,per:{metricId:'approvals.median_decision_hours'},
  }}});
  await expect(configuration.kpiHistory(maker,live.id,{})).rejects.toMatchObject({status:403,message:expect.stringContaining('recipient')});
  await expect(configuration.kpiHistory(viewer,live.id,{})).rejects.toMatchObject({
   status:403,message:expect.stringContaining('approvals:view'),
  });
  await expect(configuration.kpiHistory(other,live.id,{})).rejects.toMatchObject({status:404});
  expect(await configuration.approvedValues(maker)).toEqual([]);
  expect((await reporting.run(maker,'custom-kpis',{})).rows).toEqual([]);
  expect((await reporting.run(checker,'custom-kpis',{})).rows).toContainEqual(expect.objectContaining({kpi:definition.name}));
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({
   where:{organizationId:org,objectId:live.id,action:'CUSTOM_KPI_SNAPSHOT'},
  }))).toBe(1);
 });

});
