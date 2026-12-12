import {describe,expect,it} from 'vitest';
import {
 DISCOVERY_SECTIONS,brandOnboardingPlan,discoveryCoverage,discoveryDigest,discoveryQuestions,parseDiscovery,
 type DiscoveryAnswers,
} from './brand-discovery.js';

const complete:DiscoveryAnswers={
 IDENTITY:{legalName:'Nile Bio Supplies',tradingName:'Nile Bio',locations:'Egypt',foundedYear:'2014'},
 OFFER:{productsServices:'Research reagents and instruments',priceBand:'EGP 5,000-250,000',
  differentiators:'Local stock and same-week service',proofPoints:'ISO 9001 certificate; two university references'},
 AUDIENCE:{primaryAudience:'University research laboratories',audienceNeeds:'Reliable reagent supply without import delay',
  buyingProcess:'Lab manager proposes, procurement signs'},
 MARKET:{countries:'EG',languages:'en, ar',seasonality:'University term starts'},
 COMPETITORS:{namedCompetitors:'Two regional distributors'},
 BRAND:{brandVoice:'Precise, practical, unhurried'},
 COMPLIANCE:{regulatoryRegimes:'EG_EDA',approvalOwner:'Rana (regulatory)'},
 CHANNELS:{paidChannels:'SEARCH'},
 GOALS:{primaryObjective:'Fill the pipeline with qualified laboratory leads',targetMetric:'qualified leads per month'},
 MEASUREMENT:{conversionDefinition:'A laboratory requests a quote with a named reagent',attributionRule:'LAST_TOUCH'},
 OPERATIONS:{approvers:'Hana (marketing), Omar (commercial)'},
};
const plan=(over:Partial<Parameters<typeof brandOnboardingPlan>[0]>={})=>brandOnboardingPlan({
 answers:complete,brandApproved:true,proposedBy:'hana',approvedBy:'omar',...over});

describe('WF02 in-house business discovery',()=>{
 it('covers every section and reports completeness without inventing an answer',()=>{
  const coverage=discoveryCoverage(parseDiscovery(complete));
  expect(coverage.complete).toBe(true);
  expect(coverage.percent).toBe(100);
  expect(coverage.sections).toHaveLength(DISCOVERY_SECTIONS.length);
  expect(coverage.sections.every(s=>s.status==='COMPLETE')).toBe(true);
  const partial=discoveryCoverage(parseDiscovery({...complete,IDENTITY:{tradingName:'Nile Bio'}}));
  expect(partial.complete).toBe(false);
  expect(partial.percent).toBeLessThan(100);
  expect(partial.sections.find(s=>s.id==='IDENTITY')).toMatchObject({status:'PARTIAL',missingRequired:['legalName']});
  expect(discoveryQuestions(parseDiscovery({...complete,IDENTITY:{tradingName:'Nile Bio'}})))
   .toContainEqual(expect.objectContaining({field:'legalName',required:true,blocks:'REVIEW_DECLARED_FACTS'}));
 });

 it('refuses unknown sections, unknown fields, blank answers and control characters',()=>{
  expect(()=>parseDiscovery({...complete,UNKNOWN:{x:'y'}})).toThrow('Unknown discovery section');
  expect(()=>parseDiscovery({...complete,IDENTITY:{legalName:'x',favouriteColour:'blue'}})).toThrow('Unknown field');
  expect(()=>parseDiscovery({...complete,IDENTITY:{legalName:'   '}})).toThrow('Invalid');
  expect(()=>parseDiscovery({...complete,IDENTITY:{legalName:'Nile\u0000Bio'}})).toThrow('Invalid');
  expect(()=>parseDiscovery([])).toThrow('object');
 });

 it('binds a digest to the exact declared answers',()=>{
  const base=discoveryDigest(parseDiscovery(complete));
  expect(base).toMatch(/^sha256:[0-9a-f]{64}$/);
  expect(discoveryDigest(parseDiscovery(complete))).toBe(base);
  const changed=discoveryDigest(parseDiscovery({...complete,OFFER:{...complete.OFFER,differentiators:'Lowest price'}}));
  expect(changed).not.toBe(base);
 });
});

describe('WF02 brand-specific onboarding plan',()=>{
 it('derives a brand-specific plan from declared facts and never names an external source',()=>{
  const result=plan();
  expect(result.readiness).toBe('READY_FOR_BRAND_REVIEW');
  expect(result.blockers).toEqual([]);
  expect(result.sourceAuthority).toBe('TENANT_DECLARED');
  expect(result.webRetrieval).toBe(false);
  expect(result.licenceRequired).toBe(false);
  expect(result.externalDataSources).toEqual([]);
  expect(result.verified).toBe(false);
  expect(result.steps.every(s=>s.externalDependency===null)).toBe(true);
  expect(JSON.stringify(result)).not.toMatch(/https?:\/\//);
  const ids=result.steps.map(s=>s.id);
  expect(ids).toEqual(['REVIEW_DECLARED_FACTS','CLAIMS_REVIEW','BRAND_VOICE','COLLECT_PROOF','DIFFERENTIATION',
   'LOCALIZATION','RECORD_ATTRIBUTION_RULE','CONVERSION_DEFINITION','SEGREGATE_APPROVERS','BRAND_MASTER_APPROVAL','FIRST_BRIEF']);
  expect(result.steps.find(s=>s.id==='CLAIMS_REVIEW')!.reason).toContain('EG_EDA');
  expect(result.steps.find(s=>s.id==='CLAIMS_REVIEW')!.gate).toBe('HUMAN_APPROVAL');
 });

 it('blocks the step that waits on an unanswered required question',()=>{
  const result=plan({answers:{...complete,MEASUREMENT:{attributionRule:'LAST_TOUCH'}}});
  expect(result.readiness).toBe('BLOCKED');
  expect(result.questions).toContainEqual(expect.objectContaining({field:'conversionDefinition',blocks:'CONVERSION_DEFINITION'}));
  expect(result.steps.find(s=>s.id==='CONVERSION_DEFINITION')).toMatchObject({status:'BLOCKED'});
  expect(result.blockers.join(' ')).toContain('What counts as a conversion');
  expect(result.nextAction).toBe('Review the declared business facts');
 });

 it('refuses paid channels without an attribution rule and labels the rule it is given',()=>{
  const missing=plan({answers:{...complete,MEASUREMENT:{conversionDefinition:complete.MEASUREMENT!.conversionDefinition!}}});
  expect(missing.steps.find(s=>s.id==='RECORD_ATTRIBUTION_RULE')).toMatchObject({status:'BLOCKED',gate:'HUMAN_APPROVAL'});
  expect(missing.steps.find(s=>s.id==='RECORD_ATTRIBUTION_RULE')!.reason).toContain('read as attribution');
  const declared=plan();
  expect(declared.steps.find(s=>s.id==='RECORD_ATTRIBUTION_RULE')).toMatchObject({status:'READY'});
  expect(declared.steps.find(s=>s.id==='RECORD_ATTRIBUTION_RULE')!.reason)
   .toContain('credit allocation and not an attributed conversion');
  const noPaid=plan({answers:{...complete,CHANNELS:{}}});
  expect(noPaid.steps.some(s=>s.id==='RECORD_ATTRIBUTION_RULE')).toBe(false);
 });

 it('refuses a brand revision approved by the person who proposed it',()=>{
  const self=plan({proposedBy:'hana',approvedBy:'hana'});
  expect(self.steps.find(s=>s.id==='BRAND_MASTER_APPROVAL')).toMatchObject({status:'BLOCKED'});
  expect(self.steps.find(s=>s.id==='BRAND_MASTER_APPROVAL')!.reason).toContain('cannot be approved by its author');
  expect(self.readiness).toBe('BLOCKED');
  const unapproved=plan({brandApproved:false,approvedBy:null});
  expect(unapproved.steps.find(s=>s.id==='BRAND_MASTER_APPROVAL')).toMatchObject({status:'BLOCKED'});
 });

 it('adds a localization step only for a second language and refuses a single approver',()=>{
  expect(plan({answers:{...complete,MARKET:{...complete.MARKET,languages:'en'}}}).steps.some(s=>s.id==='LOCALIZATION')).toBe(false);
  expect(plan().steps.some(s=>s.id==='LOCALIZATION')).toBe(true);
  const one=plan({answers:{...complete,OPERATIONS:{approvers:'Hana (marketing)'}}});
  expect(one.steps.find(s=>s.id==='SEGREGATE_APPROVERS')).toMatchObject({status:'BLOCKED'});
  expect(one.readiness).toBe('BLOCKED');
 });
});
