import {integrationRuntime} from './integration-runtime.test-helper.js';
import type {PrismaService} from './prisma.service.js';
import {afterEach,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CompanyBrandService,ComplianceService,MarketIntelService,QualityService} from './k6.service.js';
import {ContentDraftingService} from './content-drafting.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {GovernedModelService} from './governed-model.service.js';
import {ApprovalService} from './approval.service.js';
import {STARTER_RULEBOOKS} from './k6-compliance.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const env={...process.env};
afterEach(()=>{process.env={...env};});
describe.skipIf(!enabled)('Build-24 K6 PostgreSQL: context, voice, regulated review, trends, quality',()=>{
 it('governs every K6 flow with independent approval, versions, audit and tenant isolation',async()=>{
  process.env.MARKETING_MODEL_PROVIDER='disabled';
  const db=new PrismaClient();
  const a='k6-a-'+randomUUID(),b='k6-b-'+randomUUID();
  const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),manager=mk('MARKETING_DIRECTOR'),foreign=mk('ADMIN',b);
  try{
   await db.organization.createMany({data:[{id:a,name:'K6 A'},{id:b,name:'K6 B'}]});
   await db.user.createMany({data:[maker,checker,viewer,manager,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [maker,checker,viewer,manager,foreign])await hydrateIdentityForTest(db,u);
   const profiles=new GovernedProfileService(integrationRuntime);
   const company=new CompanyBrandService(integrationRuntime,profiles),compliance=new ComplianceService(integrationRuntime,profiles),quality=new QualityService(integrationRuntime);
   const budgets=new ModelBudgetService(integrationRuntime);
   const intel=new MarketIntelService(integrationRuntime,new ContentDraftingService(integrationRuntime,new GovernedModelService(budgets),budgets));

   // WF44: draft -> submit -> self-approval refused -> independent approval; viewer and foreign tenant denied.
   expect((await company.context(maker)).setupRequired).toBe(true);
   const draft=await company.saveContext(maker,{expectedVersion:0,context:{companyName:'Nile Clinics',industries:['HEALTHCARE'],countries:['EG'],languages:['en','ar'],
    products:[{name:'Online physio booking',category:'service',lifecycle:'LAUNCH',markets:['EG']}],audiences:[{name:'Adults with back pain',type:'PATIENT_CONSUMER',needs:'Fast care'}],
    competitors:[{name:'CairoCare',notes:''}],channels:['INSTAGRAM'],regulatoryRegimes:['EG_EDA']}});
   await expect(company.saveContext(maker,{expectedVersion:0,context:{companyName:'Race'}})).rejects.toThrow('changed');
   await expect(company.saveContext(viewer,{expectedVersion:1,context:{companyName:'Viewer'}})).rejects.toThrow('company:manage');
   await expect(company.saveContext(maker,{expectedVersion:1,organizationId:b,context:{companyName:'Spoof'}})).rejects.toThrow('organizationId');
   const submitted=await company.submitContext(maker,draft.id);
   expect(submitted.status).toBe('IN_REVIEW');
   await expect(company.decideContext(maker,draft.id,{decision:'APPROVED'})).rejects.toThrow('Independent reviewer');
   await expect(company.decideContext(foreign,draft.id,{decision:'APPROVED'})).rejects.toThrow('not found');
   // The generic approvals route cannot decide a governed approval behind the owner's back.
   await expect(new ApprovalService(integrationRuntime,{} as any).approve({organizationId:a,approvalId:submitted.approvalId!,approverUserId:checker.userId,decision:'APPROVED',
    commandId:randomUUID(),rationale:'x'} as any)).rejects.toThrow('its own workspace');
   expect((await company.decideContext(checker,draft.id,{decision:'APPROVED'})).status).toBe('APPROVED');
   const ctx=await company.context(viewer);
   expect(ctx.approved!.version).toBe(1);expect(ctx.agentBrief).toContain('Nile Clinics');

   // WF50: voice profile approval, then every new draft is voice-scored; builder works from the approved context.
   const v=await company.saveVoice(maker,{expectedVersion:0,profile:{traits:{formality:1,energy:-1},bannedWords:['cheap'],preferredWords:['care']}});
   await company.submitVoice(maker,v.id);await company.decideVoice(checker,v.id,{decision:'APPROVED'});
   expect(await company.score(viewer,{text:'Cheap!!! deals'})).toMatchObject({scored:true,band:'OFF_VOICE'});
   expect((await company.proposeFoundation(maker,{values:['Care'],personality:['caring']})).proposal.positioning).toContain('Nile Clinics');

   // E40/WF45: no rulebook -> blocked; adopt starter (needs validator) -> approved; claim refs; material lifecycle.
   const sel={jurisdiction:'US',productType:'RX_DRUG',audience:'PROFESSIONAL'};
   expect((await compliance.check(viewer,{...sel,content:{headline:'x'}}).catch(e=>e)).message).toMatch(/compliance:view/);
   expect((await compliance.check(maker,{...sel,content:{headline:'x'}})).verdict).toBe('NO_APPROVED_RULEBOOK');
   const rbDraft=await compliance.saveRulebook(maker,{expectedVersion:0,rulebook:STARTER_RULEBOOKS[0]});
   await expect(compliance.submitRulebook(maker,rbDraft.id)).rejects.toThrow('validatedBy');
   const rb2=await compliance.saveRulebook(maker,{expectedVersion:1,rulebook:{...STARTER_RULEBOOKS[0],validatedBy:'Dr Reviewer, regulatory affairs'}});
   await compliance.submitRulebook(maker,rb2.id);await compliance.decideRulebook(checker,rb2.id,{decision:'APPROVED'});
   const ref=await compliance.addClaimRef(maker,{claimText:'Reduces pain scores',referenceType:'STUDY',citation:'Study ABC 2024',validUntil:'2099-12-31'});
   const content={headline:'Relief for adults',body:'Indicated for adults.',claims:[{text:'Reduces pain scores',claimRefId:ref.id}],
    sections:{indication:'Approved indication text here.',safetyInformation:'Important safety information text.',prescribingInformationRef:'See full prescribing information.',
     references:'1. Study ABC 2024.',audienceStatement:'For healthcare professionals only.'}};
   const badMat=await compliance.saveMaterial(manager,{...sel,title:'Bad flyer',content:{...content,headline:'Guaranteed cure'}});
   expect(badMat.status).toBe('CHECKS_FAILED');
   await expect(compliance.submitMaterial(manager,badMat.id)).rejects.toThrow('failed checks');
   const mat=await compliance.saveMaterial(manager,{...sel,title:'HCP flyer',content});
   expect(mat.status).toBe('READY_FOR_REVIEW');
   await compliance.submitMaterial(manager,mat.id);
   await expect(compliance.decideMaterial(manager,mat.id,{decision:'APPROVED',humanChecksConfirmed:true})).rejects.toThrow('claims:review');
   await expect(compliance.decideMaterial(checker,mat.id,{decision:'APPROVED'})).rejects.toThrow('humanChecksConfirmed');
   const approved=await compliance.decideMaterial(checker,mat.id,{decision:'APPROVED',humanChecksConfirmed:true});
   expect(approved.status).toBe('APPROVED');expect(approved.approvalCode).toMatch(/-\d{4}-0001$/);expect(approved.certifiesCompliance).toBe(false);
   // Editing after approval voids it; retiring a reference re-opens dependants.
   const revised=await compliance.saveMaterial(manager,{...sel,id:mat.id,expectedVersion:approved.version,title:'HCP flyer v2',content});
   expect([revised.status,revised.approvalCode]).toEqual(['READY_FOR_REVIEW',null]);
   await compliance.submitMaterial(manager,mat.id);
   const re=await compliance.retireClaimRef(maker,ref.id,{reason:'Study superseded'});
   expect(re.materialsReopened.map((m:{id:string})=>m.id)).toContain(mat.id);
   expect((await compliance.materials(viewer).catch(e=>e)).message).toMatch(/compliance:view/);
   expect((await compliance.materials(foreign)).materials).toHaveLength(0);

   // E44: observations, trend cards with relevance, fast lane produces a reviewed (template) draft; competitors.
   for(const [d,n] of [[2,300],[10,100]] as const)await intel.record(manager,{kind:'TREND',subject:'back pain at work',sourceLabel:'Manual social listening',
    observedAt:new Date(Date.now()-d*86400000).toISOString().slice(0,10),metrics:{mentions:n}});
   await expect(intel.record(viewer,{kind:'TREND',subject:'x',sourceLabel:'s',observedAt:'2027-01-01',metrics:{mentions:1}})).rejects.toThrow('trends:manage');
   const t=await intel.trends(viewer);
   expect(t.cards[0]).toMatchObject({subject:'back pain at work',status:'RISING_FAST'});
   expect(t.cards[0]!.relevance).toBeGreaterThan(0);
   const fl=await intel.fastLane(manager,{subject:'back pain at work'});
   expect([fl.draft.source,fl.draft.published]).toEqual(['TEMPLATE',false]);
   expect(fl.draft.qualityFlags.map((f:{code:string})=>f.code)).toContain('VOICE_SCORE');
   expect((await intel.trends(foreign)).cards).toHaveLength(0);
   await intel.record(manager,{kind:'COMPETITOR',subject:'Nile Clinics',sourceLabel:'Manual',observedAt:new Date(Date.now()-86400000).toISOString().slice(0,10),metrics:{postsPerWeek:2}});
   await intel.record(manager,{kind:'COMPETITOR',subject:'CairoCare',sourceLabel:'Manual',observedAt:new Date(Date.now()-86400000).toISOString().slice(0,10),metrics:{postsPerWeek:6}});
   const cb=await intel.competitors(viewer);
   expect(cb.own!.name).toBe('Nile Clinics');expect(cb.competitors[0]!.gaps[0]).toMatch(/Posting frequency/);

   // WF64/WF63/WF66: safety intake escalates, independent closure, data-quality cases dedupe.
   const s=await quality.safetyIntake(manager,{text:'After the session my back swelling got worse and I went to hospital',sourceRef:'comment:123'});
   expect(s.escalated).toBe(true);
   const caseId=(s as {case:{id:string;severity:string;version:number}}).case.id;
   expect((s as {case:{severity:string}}).case.severity).toBe('CRITICAL');
   let c=await quality.transition(maker,caseId,{status:'ACKNOWLEDGED',expectedVersion:1});
   await expect(quality.transition(maker,caseId,{status:'FORWARDED',expectedVersion:c.version})).rejects.toThrow('forwarded');
   c=await quality.transition(maker,caseId,{status:'FORWARDED',expectedVersion:c.version,note:'PV database ref 2027-001'});
   const own=await quality.open(maker,{kind:'CAPA',title:'Wrong price on flyer',description:'Printed flyer had an outdated price.'});
   await expect(quality.transition(maker,own.id,{status:'CLOSED',expectedVersion:1})).rejects.toThrow();
   expect((await quality.runDataChecks(maker)).opened).toBeGreaterThanOrEqual(0);
   const again=await quality.runDataChecks(maker);expect(again.opened).toBe(0);
   expect((await quality.list(foreign)).cases).toHaveLength(0);
   const actions=await db.auditEvent.findMany({where:{organizationId:a},select:{action:true}});
   expect(actions.map(x=>x.action)).toEqual(expect.arrayContaining(['MARKETING_CONTEXT_APPROVED','BRAND_VOICE_APPROVED','RULEBOOK_APPROVED','REGULATED_MATERIAL_APPROVED',
    'CLAIM_REFERENCE_RETIRED','MARKET_OBSERVATION_RECORDED','QUALITY_CASE_OPENED','APPROVAL_APPROVED']));
  }finally{
   for(const t of ['qualityCase','marketObservation','regulatedMaterial','claimReference','governedProfile','contentDraft','approval','auditEvent'] as const)
    await (db as any)[t].deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
   await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
   await db.$disconnect();
  }
 },120000);
});
