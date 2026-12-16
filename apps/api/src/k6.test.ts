import {describe,expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {contextBriefForAgents,contextCompleteness,digestOf,proposeBrandFoundation,scoreVoice,validateMarketingContext,validateVoiceProfile} from './k6-context.js';
import {STARTER_RULEBOOKS,approvalCode,approvalWindow,runRulebookChecks,validateMaterialContent,validateRulebook} from './k6-compliance.js';
import {competitorBenchmark,trendCards,trendDraftBrief,validateObservation} from './k6-intel.js';
import {assertTransition,dataQualityFindings,detectSafetySignals} from './k6-quality.js';
import {K6_AGENT_HOOKS} from './k6-agent-hooks.js';
import {permissionForMarketingRoute} from './marketing-permissions.js';

const ctxRaw={companyName:'Nile Clinics',description:'Physiotherapy and diagnostics clinics',industries:['HEALTHCARE'],countries:['EG','SA'],languages:['en','ar'],
 products:[{name:'Online physio booking',category:'service',lifecycle:'LAUNCH',markets:['EG']}],audiences:[{name:'Adults with back pain',type:'PATIENT_CONSUMER',needs:'Fast appointments'}],
 competitors:[{name:'CairoCare',notes:''}],goals:[{text:'Grow bookings',metric:'bookings',target:'+20%',by:'2027-06-30'}],annualBudget:{amountMinor:500000000,currency:'EGP'},
 channels:['INSTAGRAM','WEBSITE'],regulatoryRegimes:['EG_EDA'],team:{size:6,agencies:['Studio A']},brandSummary:'Caring, expert, quick.'};
describe('K6a marketing context and brand voice',()=>{
 it('validates strictly, never guesses, and summarizes unknowns for agents',()=>{
  const c=validateMarketingContext(ctxRaw);
  expect(contextCompleteness(c).percent).toBe(100);
  const sparse=validateMarketingContext({companyName:'X Co',industries:['LIFE_SCIENCES']});
  const comp=contextCompleteness(sparse);
  expect(comp.unknown).toContain('Products and services');
  expect(comp.warnings[0]).toMatch(/regulated industry/);
  expect(contextBriefForAgents(sparse,1)).toMatch(/Unknown \(do not guess\)/);
  for(const bad of [{...ctxRaw,organizationId:'x'},{...ctxRaw,industries:['NOPE']},{...ctxRaw,countries:['Egypt']},{...ctxRaw,annualBudget:{amountMinor:1.5,currency:'EGP'}},
   {...ctxRaw,channels:['FAX']},{companyName:''}])expect(()=>validateMarketingContext(bad)).toThrow();
  expect(digestOf({b:1,a:[2,{d:1,c:2}]})).toBe(digestOf({a:[2,{c:2,d:1}],b:1}));
 });
 it('scores voice heuristically with explainable reasons',()=>{
  const p=validateVoiceProfile({traits:{formality:2,energy:-2,technicality:-2},preferredWords:['care'],bannedWords:['cheap']});
  const bad=scoreVoice('Cheap deals!!! Book now 😀 it\'s great, we\'re fast, you\'ll love it, they\'re happy.',p);
  expect(bad.band).toBe('OFF_VOICE');
  expect(bad.reasons.map(r=>r.code)).toEqual(expect.arrayContaining(['VOICE_BANNED_WORD','VOICE_TOO_ENERGETIC','VOICE_TOO_CASUAL']));
  expect(scoreVoice('We take care of your recovery. Book a visit today.',p)).toMatchObject({band:'ON_VOICE',method:'HEURISTIC'});
  expect(()=>validateVoiceProfile({preferredWords:['x'],bannedWords:['x']})).toThrow('both preferred and banned');
  expect(()=>validateVoiceProfile({traits:{formality:3}})).toThrow();
  const f=proposeBrandFoundation(validateMarketingContext(ctxRaw),{values:['Care'],personality:['caring']});
  expect(f.positioning).toContain('Nile Clinics');expect(f.palette[0]!.hex).toMatch(/^#/);
  expect(()=>proposeBrandFoundation(validateMarketingContext(ctxRaw),{values:[],personality:['weird']})).toThrow();
 });
});
describe('K6b regulated review',()=>{
 const rb=validateRulebook({...STARTER_RULEBOOKS[0]!,validatedBy:'Dr Reviewer'});
 const now=new Date('2027-01-10T00:00:00Z');
 const refs=[{id:'r1',status:'ACTIVE',validUntil:new Date('2027-06-01T00:00:00Z'),claimText:'Reduces pain'}];
 const good=validateMaterialContent({headline:'Relief for adults',body:'Indicated for adults.',claims:[{text:'Reduces pain scores',claimRefId:'r1'}],
  sections:{indication:'Approved indication text here.',safetyInformation:'Important safety information text.',prescribingInformationRef:'See full prescribing information.',
   references:'1. Study ABC 2024.',audienceStatement:'For healthcare professionals only.'}});
 it('passes deterministic checks but never certifies and keeps human checks open',()=>{
  const r=runRulebookChecks(rb,good,refs,now);
  expect(r.verdict).toBe('CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED');
  expect(r.certifiesCompliance).toBe(false);
  expect(r.needsHuman).toBeGreaterThan(0);
 });
 it('blocks unreferenced claims, absolute wording, missing sections, expired references and blocked audiences',()=>{
  const bad=validateMaterialContent({headline:'Guaranteed cure',claims:[{text:'Works',claimRefId:null}],sections:{}});
  const r=runRulebookChecks(rb,bad,[],now);
  expect(r.verdict).toBe('BLOCKED');
  expect(r.results.filter(x=>x.outcome==='FAIL').map(x=>x.id)).toEqual(expect.arrayContaining(['claims-referenced','no-absolute-claims','safety-info','indication']));
  expect(runRulebookChecks(rb,good,[{...refs[0]!,validUntil:new Date('2026-01-01T00:00:00Z')}],now).verdict).toBe('BLOCKED');
  const eu=validateRulebook({...STARTER_RULEBOOKS.find(x=>x.jurisdiction==='EU'&&x.audience==='PATIENT_CONSUMER')!,validatedBy:'x'});
  expect(runRulebookChecks(eu,good,refs,now).verdict).toBe('BLOCKED');
  expect(runRulebookChecks(null,good,refs,now).verdict).toBe('NO_APPROVED_RULEBOOK');
 });
 it('limits approval validity by the earliest reference expiry and issues stable codes',()=>{
  const w=approvalWindow(rb,refs,now);
  expect(w.expiresAt.toISOString().slice(0,10)).toBe('2027-06-01');
  expect(w.reviewDueAt.toISOString().slice(0,10)).toBe('2027-05-02');
  expect(approvalCode('nile-clinics',now,7)).toBe('NILECL-2027-0007');
  expect(()=>validateRulebook({...rb,checks:[{id:'x',label:'X',type:'FORBID_TERMS',severity:'BLOCKER',guidance:''}]})).toThrow('terms');
 });
});
describe('K6c trends and competitors',()=>{
 const now=new Date('2027-03-15T00:00:00Z');
 const o=(subject:string,day:string,mentions:number,notes?:string)=>validateObservation({kind:'TREND',subject,sourceLabel:'Manual',observedAt:day,metrics:{mentions},...(notes?{notes}:{})},now);
 it('does not call a trend rising when there is no earlier week to compare, and opens no window',()=>{
  const c=validateMarketingContext(ctxRaw);
  const card=trendCards([o('back pain at work','2027-03-12',3)],c,now).find(x=>x.subject==='back pain at work')!;
  expect(card).toMatchObject({status:'NEW',hasBaseline:false,velocityPct:0,priorVolume:0,actBy:null});
 });
 it('ranks by relevance and velocity, flags sensitive topics and closes the fast lane for them',()=>{
  const c=validateMarketingContext(ctxRaw);
  const cards=trendCards([o('back pain at work','2027-03-12',300),o('back pain at work','2027-03-03',100),o('flood relief','2027-03-13',900,'flood disaster')],c,now);
  const back=cards.find(x=>x.subject==='back pain at work')!;
  expect(back).toMatchObject({velocityPct:200,status:'RISING_FAST'});
  expect(back.relevance).toBeGreaterThan(0);expect(back.actBy).toBe('2027-03-18');
  const flood=cards.find(x=>x.subject==='flood relief')!;
  expect(flood.safetyFlags[0]).toMatch(/SENSITIVE/);expect(flood.actBy).toBeNull();
  expect(()=>trendDraftBrief(flood,c)).toThrow('sensitive');
  expect(trendDraftBrief(back,c)).toContain('Nile Clinics');
  expect(()=>validateObservation({kind:'TREND',subject:'x',sourceLabel:'s',observedAt:'2030-01-01',metrics:{mentions:1}},now)).toThrow('future');
  expect(()=>validateObservation({kind:'COMPETITOR',subject:'x',sourceLabel:'s',observedAt:'2027-01-01',metrics:{mentions:1}},now)).toThrow('Unknown metric');
 });
 it('benchmarks competitors against our own latest observation',()=>{
  const c=(s:string,m:Record<string,number>)=>validateObservation({kind:'COMPETITOR',subject:s,sourceLabel:'Manual',observedAt:'2027-03-01',metrics:m},now);
  const b=competitorBenchmark([c('Nile Clinics',{postsPerWeek:2,avgEngagementRate:1}),c('CairoCare',{postsPerWeek:6,avgEngagementRate:3.5})],'Nile Clinics');
  expect(b.own!.name).toBe('Nile Clinics');
  expect(b.competitors[0]!.gaps).toHaveLength(2);expect(b.competitors[0]!.responseIdeas).toHaveLength(2);
 });
});
describe('K6d quality and safety',()=>{
 it('screens safety signals without assessing them, in English and Arabic',()=>{
  expect(detectSafetySignals('My son had a rash and went to hospital after taking it')).toMatchObject({escalate:true,severity:'CRITICAL',dueHours:4});
  expect(detectSafetySignals('عندي حساسية من المنتج').escalate).toBe(true);
  expect(detectSafetySignals('Great service, thank you').escalate).toBe(false);
  expect(detectSafetySignals('x').disclaimer).toMatch(/does not assess/);
 });
 it('enforces case flows and builds data-quality findings',()=>{
  expect(()=>assertTransition('CAPA','OPEN','CLOSED')).toThrow();
  expect(()=>assertTransition('CAPA','CLOSED','INVESTIGATING')).not.toThrow();
  expect(()=>assertTransition('SAFETY','ACKNOWLEDGED','FORWARDED')).not.toThrow();
  const d=new Date('2027-01-01T00:00:00Z');
  expect(dataQualityFindings({staleReservations:[{id:'u',agentId:'MKT-CONT-001',createdAt:d}],oldPendingApprovals:[],expiredActiveClaimRefs:[{id:'c',claimText:'Claim',validUntil:d}],
   expiredApprovedMaterials:[],futureObservations:[]}).map(f=>f.sourceRef)).toEqual(['ModelUsage:u','ClaimReference:c']);
 });
});
describe('K6 wiring',()=>{
 it('declares valid advisory hooks covering every delivered registry ID',()=>{
  validateAgentHooks(K6_AGENT_HOOKS,isPermissionId);
  const covered=new Set(K6_AGENT_HOOKS.flatMap(h=>h.blueprintIds));
  for(const idv of ['E40','E44','WF44','WF45','WF47','WF50','WF63','WF64','WF66','WF77'])expect(covered.has(idv),idv).toBe(true);
 });
 it('maps every K6 route to a coarse floor and refuses unknown shapes',()=>{
  expect(permissionForMarketingRoute('POST','/marketing/compliance/materials/m1/decide')).toBe('DECIDE_APPROVAL');
  expect(permissionForMarketingRoute('POST','/marketing/company/context/p1/decide')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('GET','/marketing/trends')).toBe('READ_PORTFOLIO');
  expect(()=>permissionForMarketingRoute('POST','/marketing/compliance/materials/m1/publish')).toThrow();
  expect(()=>permissionForMarketingRoute('GET','/marketing/company/context/p1')).toThrow();
 });
});
