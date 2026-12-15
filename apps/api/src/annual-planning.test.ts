import {beforeEach,describe,expect,it,vi} from 'vitest';
const audits:string[]=[];
vi.mock('./x1-work-planning-domain.js',async(orig)=>({...await orig<typeof import('./x1-work-planning-domain.js')>(),
 authorize:vi.fn(async()=>undefined),lock:vi.fn(async()=>undefined),audit:vi.fn(async(_t:unknown,_a:unknown,action:string)=>{audits.push(action);})}));
vi.mock('./approval.service.js',()=>({createGovernedApproval:vi.fn(async()=>({id:'ap1'})),
 decideGovernedApproval:vi.fn(async(_tx:unknown,a:{decision:string})=>({id:'ap1',decision:a.decision}))}));
import {annualPlanView,reviewAnnualPlan,saveAnnualPlanDraft} from './annual-planning.js';
import type {VerifiedIdentity} from './oidc-identity.js';

const who=(userId:string)=>({organizationId:'org-1',userId,email:'x@y.z',role:'MARKETING_MANAGER',subject:'s'}) as VerifiedIdentity;
function fakeTx(){
 let plan:Record<string,any>|null=null,targets:Record<string,any>[]=[];
 const tx={
  annualPlan:{
   findFirst:vi.fn(async()=>plan?{...plan,targets:[...targets]}:null),
   create:vi.fn(async({data}:{data:Record<string,any>})=>{plan={id:'plan-1',status:'DRAFT',version:1,approvalId:null,...data};return plan;}),
   update:vi.fn(async({data}:{data:Record<string,any>})=>{const{version,...rest}=data;plan={...plan!,...rest,...(version?{version:plan!.version+1}:{})};return plan;}),
  },
  annualPlanTarget:{deleteMany:vi.fn(async()=>{targets=[];}),createMany:vi.fn(async({data}:{data:Record<string,any>[]})=>{targets=data;})},
 };
 return{tx:tx as never,state:()=>({plan,targets})};
}
const input={year:2027,budgetMinor:1_000_000,currency:'EGP',goals:[{text:'Grow leads',metric:'leads',target:'+30%'}],strategies:[],channels:['FACEBOOK','LINKEDIN','PAID_ADS']};
beforeEach(()=>{audits.length=0;});

describe('E54 annual plan service',()=>{
 it('drafts a template plan, writes an audit event and makes no model call',async()=>{
  const {tx,state}=fakeTx();
  const r=await saveAnnualPlanDraft(tx,who('cmo'),input);
  expect(state().plan).toMatchObject({status:'DRAFT',draftSource:'TEMPLATE',year:2027});
  expect(state().targets.map(t=>t.channel)).toEqual(['FACEBOOK','LINKEDIN','PAID_ADS']);
  expect(audits).toEqual(['ANNUAL_PLAN_DRAFTED']);
  expect(r).toMatchObject({year:2027,modelCall:false,externalEffectsAuthorized:false});
  expect(r.plan?.summary.allocatedMinor).toBe(1_000_000);
 });
 it('refuses targets that add up to more than the budget',async()=>{
  const {tx}=fakeTx();
  const t={roleKey:'social-manager',channel:'FACEBOOK',deliverable:'POST',cadence:'DAY',count:10,budgetMinor:2_000_000};
  await expect(saveAnnualPlanDraft(tx,who('cmo'),{...input,targets:[t]})).rejects.toThrow('more than the plan budget');
 });
 it('keeps manual targets and marks the draft as manual',async()=>{
  const {tx,state}=fakeTx();
  await saveAnnualPlanDraft(tx,who('cmo'),{...input,targets:[{roleKey:'social-manager',channel:'FACEBOOK',deliverable:'POST',cadence:'DAY',count:10,budgetMinor:100}]});
  expect(state().plan?.draftSource).toBe('MANUAL');expect(state().targets[0]).toMatchObject({count:10,cadence:'DAY'});
 });
 it('lets only the drafter change the draft, and bumps the version',async()=>{
  const {tx,state}=fakeTx();
  await saveAnnualPlanDraft(tx,who('cmo'),input);
  await expect(saveAnnualPlanDraft(tx,who('someone-else'),input)).rejects.toThrow('Only the drafter');
  await saveAnnualPlanDraft(tx,who('cmo'),{...input,expectedVersion:1});
  expect(state().plan?.version).toBe(2);
  await expect(saveAnnualPlanDraft(tx,who('cmo'),{...input,expectedVersion:1})).rejects.toThrow('Version changed');
 });
 it('needs a different person to approve, then locks the plan',async()=>{
  const {tx,state}=fakeTx();
  await saveAnnualPlanDraft(tx,who('cmo'),input);
  await expect(reviewAnnualPlan(tx,who('director'),'plan-1',{action:'SUBMIT'})).rejects.toThrow('Plan drafter required');
  await reviewAnnualPlan(tx,who('cmo'),'plan-1',{action:'SUBMIT'});
  expect(state().plan?.status).toBe('IN_REVIEW');
  await expect(reviewAnnualPlan(tx,who('cmo'),'plan-1',{action:'APPROVED',rationale:'looks right to me'})).rejects.toThrow('Independent reviewer');
  await reviewAnnualPlan(tx,who('director'),'plan-1',{action:'APPROVED',rationale:'Budget and targets are sound'});
  expect(state().plan).toMatchObject({status:'APPROVED',approvedBy:'director'});
  await expect(saveAnnualPlanDraft(tx,who('cmo'),input)).rejects.toThrow('Only a draft plan can be changed');
  expect(audits).toEqual(['ANNUAL_PLAN_DRAFTED','ANNUAL_PLAN_SUBMITTED','ANNUAL_PLAN_DECIDED']);
 });
 it('returns a rejected plan to draft so it can be fixed',async()=>{
  const {tx,state}=fakeTx();
  await saveAnnualPlanDraft(tx,who('cmo'),input);
  await reviewAnnualPlan(tx,who('cmo'),'plan-1',{action:'SUBMIT'});
  await reviewAnnualPlan(tx,who('director'),'plan-1',{action:'REJECTED',rationale:'Budget too thin for paid ads'});
  expect(state().plan).toMatchObject({status:'DRAFT',approvalId:null});
 });
 it('keeps the plan in review while more approval steps are pending',async()=>{
  const {decideGovernedApproval}=await import('./approval.service.js');
  vi.mocked(decideGovernedApproval).mockResolvedValueOnce({id:'ap1',decision:'PENDING'} as never);
  const {tx,state}=fakeTx();
  await saveAnnualPlanDraft(tx,who('cmo'),input);
  await reviewAnnualPlan(tx,who('cmo'),'plan-1',{action:'SUBMIT'});
  await reviewAnnualPlan(tx,who('director'),'plan-1',{action:'APPROVED',rationale:'First step is fine'});
  expect(state().plan?.status).toBe('IN_REVIEW');
  expect(audits.at(-1)).toBe('ANNUAL_PLAN_STEP_RECORDED');
 });
 it('validates the year and the action',async()=>{
  const {tx}=fakeTx();
  await expect(annualPlanView(tx,who('cmo'),'abc')).rejects.toThrow('plan year');
  await expect(reviewAnnualPlan(tx,who('cmo'),'plan-1',{action:'DELETE'})).rejects.toThrow('Invalid plan action');
  await expect(reviewAnnualPlan(tx,who('cmo'),'missing',{action:'SUBMIT'})).rejects.toThrow('not found');
 });
});
