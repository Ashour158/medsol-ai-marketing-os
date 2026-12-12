// Blueprint: WF32
import {describe,expect,it,vi} from 'vitest';
import type {PrismaService} from './prisma.service.js';
import {SyntheticConversionService} from './synthetic-conversion.service.js';
import {consentDigest} from './lead-capture.js';

/** Fake transaction: exercises the hosted intake orchestration without claiming database behaviour. */
const consentText='I agree to be contacted about my enquiry.';
const formId='form-1',contentDigest='sha256:'+'a'.repeat(64);
function harness(overrides:{approved?:boolean;consent?:string}={}){
 const calls:{model:string;method:string;args:unknown}[]=[];
 const form={id:formId,organizationId:'org-1',campaignId:'camp-1',brandId:'brand-1',campaignVersion:2,
  formKey:'fixture-acceptance',headline:'Book a review',cta:'Request a review',contentDigest,
  approvalId:'approval-1',createdBy:'author-1',
  approval:{objectType:'MarketingConversionForm',objectId:formId,decision:overrides.approved===false?'PENDING':'APPROVED',
   scopeDigest:contentDigest,decidedBy:'reviewer-1',requestedBy:'author-1'}};
 const tx={
  $queryRaw:vi.fn(()=>Promise.resolve([])),
  marketingTrackingLink:{findFirst:vi.fn(()=>Promise.resolve({id:'link-1',organizationId:'org-1',code:'AbCdEf123456',
   campaignId:'camp-1',channel:'EMAIL',publicationId:null,adRef:null,variant:null,createdBy:'author-1'}))},
  marketingConversionForm:{findFirst:vi.fn((args:unknown)=>{calls.push({model:'form',method:'findFirst',args});
   return Promise.resolve(overrides.approved===false?null:form);})},
  campaign:{findFirst:vi.fn(()=>Promise.resolve({id:'camp-1',version:2}))},
  brand:{findFirst:vi.fn(()=>Promise.resolve({id:'brand-1'}))},
  approval:{findFirst:vi.fn(()=>Promise.resolve({decidedBy:'reviewer-1',requestedBy:'author-1'}))},
  settingsDocument:{findUnique:vi.fn(()=>Promise.resolve({values:{'growth.leadConsentText':overrides.consent??consentText,'org.displayName':'Medsol'}}))},
  marketingLeadCapture:{count:vi.fn(()=>Promise.resolve(0)),findFirst:vi.fn(()=>Promise.resolve(null)),
   create:vi.fn((args:unknown)=>{calls.push({model:'capture',method:'create',args});return Promise.resolve({id:'capture-1'});})},
  marketingLeadRecord:{findFirst:vi.fn(()=>Promise.resolve(null)),
   create:vi.fn((args:unknown)=>{calls.push({model:'lead',method:'create',args});return Promise.resolve({id:'lead-1'});})},
  auditEvent:{create:vi.fn((args:unknown)=>{calls.push({model:'audit',method:'create',args});return Promise.resolve({});})},
  outboxEvent:{create:vi.fn((args:unknown)=>{calls.push({model:'outbox',method:'create',args});return Promise.resolve({});})},
 };
 const db={$transaction:vi.fn(async(work:(t:unknown)=>Promise<unknown>)=>work(tx))} as unknown as PrismaService;
 return{service:new SyntheticConversionService(db),calls,tx};
}
const body={name:'Nour Hassan',phone:'+201005550123',email:'nour@example.com',consent:true,
 consentDigest:consentDigest(consentText),formDigest:contentDigest};

describe('WF32 hosted intake orchestration',()=>{
 it('accepts a consented submission against the exact approved revision and records the evidence',async()=>{
  const{service,calls}=harness();
  const result=await service.hostedIntake('AbCdEf123456',body,'client-accept');
  expect(result).toMatchObject({accepted:true,deduplicated:false,captureId:'capture-1',leadRecordId:'lead-1',
   formDigest:contentDigest,consentDigest:consentDigest(consentText),
   realConsentVerified:false,consentVerifiedExternally:false,externalEffectsAuthorized:false});
  const lead=calls.find(c=>c.model==='lead'&&c.method==='create')!;
  expect((lead.args as {data:Record<string,unknown>}).data).toMatchObject({organizationId:'org-1',name:'Nour Hassan',
   source:'FORM:'+formId,ownerId:'author-1',createdBy:'public-hosted-form-intake'});
  const capture=calls.find(c=>c.model==='capture'&&c.method==='create')!;
  expect((capture.args as {data:Record<string,unknown>}).data).toMatchObject({linkId:'link-1',organizationId:'org-1',
   consentText,consentTextDigest:consentDigest(consentText),consentPurpose:'MARKETING_FOLLOW_UP',origin:'REAL',campaignId:'camp-1'});
  const audit=calls.find(c=>c.model==='audit')!;
  expect((audit.args as {data:Record<string,unknown>}).data).toMatchObject({action:'WF32_HOSTED_FORM_INTAKE_ACCEPTED',
   objectType:'MarketingConversionForm',objectId:formId,actorType:'SYSTEM'});
  const outbox=calls.find(c=>c.model==='outbox')!;
  expect((outbox.args as {data:Record<string,unknown>}).data).toMatchObject({eventType:'conversion.form.intake.accepted',
   aggregateType:'MarketingLeadCapture',aggregateId:'capture-1'});
 });

 it('refuses a submission that referenced consent text the tenant no longer publishes, before any lead write',async()=>{
  const{service,calls}=harness({consent:consentText+' Updated 2027.'});
  await expect(service.hostedIntake('AbCdEf123456',body,'client-stale'))
   .rejects.toThrow('The consent text has changed. Reload the page and review it again.');
  expect(calls.some(c=>c.model==='lead'||c.model==='capture'||c.model==='audit')).toBe(false);
 });

 it('refuses a submission when no consent text is published, and when the form is not approved',async()=>{
  const{service}=harness({consent:'   '});
  await expect(service.hostedIntake('AbCdEf123456',body,'client-notext'))
   .rejects.toThrow('This form is not accepting submissions yet');
  const unapproved=harness({approved:false});
  await expect(unapproved.service.hostedIntake('AbCdEf123456',body,'client-unapproved'))
   .rejects.toThrow('No approved form is published for this page');
 });

 it('refuses a submission for a different form revision',async()=>{
  const{service,calls}=harness();
  await expect(service.hostedIntake('AbCdEf123456',{...body,formDigest:'sha256:'+'b'.repeat(64)},'client-rev'))
   .rejects.toThrow('This form has changed. Reload the page and review it again.');
  expect(calls.some(c=>c.model==='lead')).toBe(false);
 });

 it('keeps the rate limit on the unauthenticated write',async()=>{
  const{service}=harness();
  const codes:string[]=[];
  for(let i=0;i<4;i++){
   try{await service.hostedIntake('AbCdEf123456',body,'same-client');}
   catch(e){(e as {getStatus?:()=>number}).getStatus&&codes.push(String((e as {getStatus:()=>number}).getStatus()));}
  }
  expect(codes).toEqual(['429']);
 });

 it('serves the hosted page from the approved revision with the consent text and its digest',async()=>{
  const{service}=harness();
  expect(await service.hostedForm('AbCdEf123456')).toMatchObject({available:true,companyName:'Medsol',
   formId,headline:'Book a review',cta:'Request a review',formDigest:contentDigest,
   consentText,consentDigest:consentDigest(consentText),publicFormHosted:true,consentRequired:true,
   realConsentVerified:false,consentVerifiedExternally:false,externalEffectsAuthorized:false});
 });
});
