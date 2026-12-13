import {describe,expect,it} from 'vitest';
import {strategySummary,validateCampaignStrategy} from './campaign-strategy.js';
import {ALLOCATION_METHOD,formatMinorAmount} from './budget-allocation.js';
import {parseStoryboard} from './motion-storyboard.js';
import {acceptAnswer,buildDraft,detectSkill,guidedTurn,initialState,nextQuestion,parseModelDraft,parseState,prefillFromContext,redactSecrets,
 splitBudget,toBriefDetails,toCampaignStrategy,toMotionStoryboard,SKILL_QUESTIONS,type BriefDraft,type StoryboardDraft,type StrategyDraft} from './copilot-skills.js';
import {arabicShare,bannedPhrasesFrom,claimSentences,deterministicReview,isApprovedClaim,parseCritique,subjectFromAdLaunch,subjectFromBrief,subjectFromCopy,
 subjectFromDraft,subjectFromStoryboard,subjectFromStrategyPlan,type ReviewContext} from './copilot-review.js';
import {reviewSummary} from './copilot.service.js';

const ctx=(o:Partial<ReviewContext>={}):ReviewContext=>({budgetCapMinor:null,currency:null,approvedClaims:[],bannedPhrases:[],strategyApproved:true,campaignSelected:false,today:'2026-12-07',...o});
const codes=(c:{code:string}[])=>c.map(x=>x.code);

describe('WF96 co-pilot skills',()=>{
 it('detects intent in English and Arabic',()=>{
  expect(detectSkill('please review this copy for mistakes')).toBe('REVIEW');
  expect(detectSkill('build a storyboard for a 15s video')).toBe('STORYBOARD');
  expect(detectSkill('write a brief')).toBe('BRIEF');
  expect(detectSkill('draft a caption')).toBe('COPY');
  expect(detectSkill('help me with the strategy')).toBe('STRATEGY');
  expect(detectSkill('اكتب استراتيجية')).toBe('STRATEGY');
  expect(detectSkill('hello')).toBeNull();
 });
 it('redacts secrets before prompts and transcripts',()=>{
  const out=redactSecrets('key sk-abcdefghijklmnop1234 and Bearer abcdefghijklmnopqrstu api_key=XYZ123 AKIAABCDEFGHIJKLMNOP '+'a'.repeat(40));
  expect(out).not.toMatch(/sk-abc|abcdefghijklmnopqrstu|XYZ123|AKIAABCD|aaaaaaaa/);
  expect(redactSecrets('normal text 2026-12-07')).toBe('normal text 2026-12-07');
 });
 it('validates answers by kind',()=>{
  const q=(k:string)=>SKILL_QUESTIONS.STRATEGY.find(x=>x.key===k)!;
  expect(acceptAnswer(q('budget'),'50,000')).toEqual({ok:true,value:'50000'});
  expect(acceptAnswer(q('budget'),'lots').ok).toBe(false);
  expect(acceptAnswer(q('startDate'),'2027-02-30').ok).toBe(false);
  expect(acceptAnswer(q('startDate'),'2027-01-10')).toEqual({ok:true,value:'2027-01-10'});
  expect(acceptAnswer(SKILL_QUESTIONS.STORYBOARD[1]!,'AR')).toEqual({ok:true,value:'ar'});
  expect(acceptAnswer(q('objectives'),' a ; b ;')).toEqual({ok:true,value:'a; b'});
  expect(acceptAnswer(q('audience'),'  ').ok).toBe(false);
 });
 it('splits budget into whole minor units without losing any',()=>{
  const s=splitBudget(1000,['SOCIAL','EMAIL','WEB']);
  expect(s.reduce((t,x)=>t+x.amountMinor,0)).toBe(1000);
  expect(s[0]!.amountMinor).toBe(334);
  expect(splitBudget(10,[])).toEqual([]);
 });
 it('guided mode asks each missing question and then fills a draft',()=>{
  let st=initialState();
  let t=guidedTurn(st,'I need a strategy');
  expect(t.state.skill).toBe('STRATEGY');expect(t.question?.key).toBe('objectives');
  const answers=['Grow awareness; Book consultations','Women 30-50 in Cairo','Expert care; Easy booking','social; email; nonsense','30000','egp','2027-01-10','2027-02-10'];
  for(const a of answers){st=t.state;t=guidedTurn(st,a);}
  expect(t.draft?.kind).toBe('STRATEGY');
  const d=t.draft as StrategyDraft;
  expect(d.tactics.map(x=>x.channel)).toEqual(['SOCIAL','EMAIL']);
  expect(d.budgetMinor).toBe(3000000);expect(d.currency).toBe('EGP');
  t=guidedTurn(t.state,'budget: 20000');
  expect((t.draft as StrategyDraft).budgetMinor).toBe(2000000);
 });
 it('re-asks on an invalid answer and resets on start over',()=>{
  const t=guidedTurn({skill:'BRIEF',answers:{title:'x',objective:'y',audience:'z',keyMessage:'k',deliverables:'d'},pendingKey:'deadline',draft:null},'next week');
  expect(t.reply).toMatch(/YYYY-MM-DD/);expect(t.state.pendingKey).toBe('deadline');
  expect(guidedTurn(t.state,'start over').state).toEqual(initialState());
 });
 it('uses approved context to skip questions',()=>{
  const pre=prefillFromContext('STRATEGY',{strategy:{objectives:['Grow'],audience:'Doctors',messages:['Care'],currency:'SAR'}});
  expect(nextQuestion('STRATEGY',pre)?.key).toBe('channels');
  expect(prefillFromContext('COPY',null)).toEqual({});
 });
 it('review intent triggers the review checks',()=>{
  expect(guidedTurn(initialState(),'check this for mistakes').runReview).toBe(true);
 });
 it('converts the budget with the currency minor-unit exponent (JPY 0, EGP 2, KWD 3)',()=>{
  const at=(currency:string)=>(buildDraft('STRATEGY',{objectives:'Grow awareness',audience:'Women 30-50',messages:'Expert care close to home',channels:'SOCIAL',budget:'1000',currency,startDate:'2027-01-01',endDate:'2027-01-31'}) as StrategyDraft).budgetMinor;
  expect(at('JPY')).toBe(1000);
  expect(at('EGP')).toBe(100000);
  expect(at('KWD')).toBe(1000000);
 });
 it('formats KWD and BHD with three decimals in reviewer sentences',()=>{
  expect(formatMinorAmount(1000000,'KWD')).toBe('1,000.000 KWD');
  expect(formatMinorAmount(1000,'JPY')).toBe('1,000 JPY');
 });
 it('maps a strategy draft to a plan the E06 owner accepts',()=>{
  const d=buildDraft('STRATEGY',{objectives:'Grow awareness',audience:'Women 30-50',messages:'Expert care close to home',channels:'SOCIAL; SEARCH',budget:'1000',currency:'EGP',startDate:'2027-01-01',endDate:'2027-01-31'}) as StrategyDraft;
  const plan=toCampaignStrategy(d,500000);
  expect(validateCampaignStrategy(plan).tactics).toHaveLength(2);
  expect(()=>toCampaignStrategy({...d,startDate:''},null)).toThrow(/start and end date/);
 });
 it('the strategy draft allocates by prior weight, not by channel count',()=>{
  const d=buildDraft('STRATEGY',{objectives:'Grow awareness of the clinic',audience:'Women 30-50',messages:'Expert care close to home',channels:'SOCIAL; EMAIL',
   budget:'10000',currency:'EGP',startDate:'2027-01-01',endDate:'2027-01-31'}) as StrategyDraft;
  const social=d.tactics.find(t=>t.channel==='SOCIAL')!,email=d.tactics.find(t=>t.channel==='EMAIL')!;
  expect(social.budgetMinor+email.budgetMinor).toBe(1_000_000);
  expect(social.budgetMinor).toBeGreaterThan(email.budgetMinor);
  expect(d.budgetSplit.map(x=>x.amountMinor)).toEqual([social.budgetMinor,email.budgetMinor]);
 });
 it('every tactic in the draft has a non-zero KPI target and a stated basis',()=>{
  const d=buildDraft('STRATEGY',{objectives:'Generate qualified leads for the clinic',audience:'Women 30-50',messages:'Expert care close to home',channels:'SOCIAL; SEARCH; EMAIL',
   budget:'50000',currency:'EGP',startDate:'2027-01-01',endDate:'2027-01-31'}) as StrategyDraft;
  for(const t of d.tactics){
   expect(t.kpi.target).toBeGreaterThanOrEqual(1);
   expect(t.kpi.unit).toBe('leads');
   expect(t.kpi.basis.method).toBe(ALLOCATION_METHOD);
   expect(t.kpi.basis.assumption.length).toBeGreaterThan(20);
  }
 });
 it('the draft carries BASE, UPSIDE and DOWNSIDE and one recorded allocation decision',()=>{
  const d=buildDraft('STRATEGY',{objectives:'Grow awareness',audience:'Women 30-50',messages:'Expert care close to home',channels:'SOCIAL; EMAIL',
   budget:'10000',currency:'EGP',startDate:'2027-01-01',endDate:'2027-01-31'}) as StrategyDraft;
  const plan=toCampaignStrategy(d,500000,new Date('2026-12-10T00:00:00Z'));
  expect(plan.scenarios.map(x=>x.kind)).toEqual(['BASE','UPSIDE','DOWNSIDE']);
  expect(plan.scenarios.reduce((t,x)=>t+x.probability,0)).toBeCloseTo(1,10);
  expect(plan.decisions).toHaveLength(1);
  expect(plan.decisions[0]!.question).toMatch(/budget split/i);
  expect(plan.decisions[0]!.options).toContain('Equal split');
  expect(plan.decisions[0]!.chosen).toContain(ALLOCATION_METHOD);
  expect(plan.decisions[0]!.decidedOn).toBe('2026-12-10');
 });
 it('the draft passes validateCampaignStrategy, and a zero target keeps it out of review',()=>{
  const d=buildDraft('STRATEGY',{objectives:'Grow awareness',audience:'Women 30-50',messages:'Expert care close to home',channels:'SOCIAL; EMAIL',
   budget:'10000',currency:'EGP',startDate:'2027-01-01',endDate:'2027-01-31'}) as StrategyDraft;
  const plan=validateCampaignStrategy(toCampaignStrategy(d,500000,new Date('2026-12-10T00:00:00Z')));
  expect(plan.method?.source).toBe('DETERMINISTIC');
  expect(strategySummary(plan).checks.find(c=>c.id==='KPI_TARGETS_SET')?.ok).toBe(true);
  const zeroed=validateCampaignStrategy({...plan,tactics:plan.tactics.map(t=>({...t,kpi:{...t.kpi,target:0}}))});
  const summary=strategySummary(zeroed);
  expect(summary.checks.find(c=>c.id==='KPI_TARGETS_SET')).toMatchObject({ok:false,detail:'2 of 2 tactics have no KPI target yet'});
  expect(summary.readyForReview).toBe(false);
  const unplannable=validateCampaignStrategy({...plan,method:{allocation:'UNPLANNABLE',version:'1',source:'DETERMINISTIC',assumptions:['No measurable outcome'],confidence:'LOW'}});
  expect(strategySummary(unplannable).checks.find(c=>c.id==='OBJECTIVE_MEASURABLE')?.ok).toBe(false);
 });
 it('maps a storyboard draft to a storyboard the M1 owner accepts',()=>{
  const d=buildDraft('STORYBOARD',{title:'Clinic launch',locale:'ar',headline:'رعاية قريبة منك',benefits:'مواعيد سريعة',cta:'احجز الآن',durationSeconds:'15'}) as StoryboardDraft;
  expect(d.scenes.map(s=>s.template)).toEqual(['TITLE','FEATURE_LIST','END_CARD']);
  expect(d.totalSeconds).toBe(15);
  expect(parseStoryboard(toMotionStoryboard(d)).shots).toHaveLength(3);
 });
 it('maps a brief to service fields and lists what is missing',()=>{
  const d=buildDraft('BRIEF',{title:'T',objective:'Grow',audience:'A',keyMessage:'K',deliverables:'D',deadline:'2027-01-01',mandatories:'logo'}) as BriefDraft;
  expect(toBriefDetails(d,['Goal','Audience','budget'])).toEqual({details:{Goal:'Grow',Audience:'A'},missing:['budget']});
 });
 it('accepts a model draft only in the same shape',()=>{
  const fb=buildDraft('COPY',{channel:'SOCIAL',message:'Hello there.',cta:'Book',link:'none'});
  expect(parseModelDraft('COPY','x {"kind":"COPY","channel":"SOCIAL","headline":"H","body":"B","cta":"C","link":null,"extra":1}',fb)).toEqual({kind:'COPY',channel:'SOCIAL',headline:'H',body:'B',cta:'C',link:null});
  expect(parseModelDraft('COPY','{"kind":"BRIEF"}',fb)).toBeNull();
  expect(parseModelDraft('COPY','not json',fb)).toBeNull();
  expect(parseModelDraft('COPY','{"kind":"COPY","channel":1,"headline":"H","body":"B","cta":"C","link":null}',fb)).toBeNull();
 });
 it('parses stored state defensively',()=>{
  expect(parseState(null)).toEqual(initialState());
  expect(parseState({skill:'BAD',answers:{a:1,b:'x'}}).answers).toEqual({b:'x'});
 });
});

describe('WF96 co-pilot review checks',()=>{
 it('flags missing fields, reversed and past dates',()=>{
  const s=subjectFromDraft(buildDraft('STRATEGY',{objectives:'',channels:'SOCIAL',budget:'0',startDate:'2026-12-01',endDate:'2026-11-01'}));
  const c=deterministicReview(s,ctx());
  expect(codes(c)).toEqual(expect.arrayContaining(['MISSING_FIELD','DATES_REVERSED','START_IN_PAST']));
  expect(c[0]!.severity).toBe('BLOCKER');
 });
 it('flags budget over the approved cap and currency mismatch',()=>{
  const s=subjectFromStrategyPlan({program:'P',audiences:[{}],keyMessages:[{message:'m'}],currency:'USD',tactics:[{startDate:'2027-01-01',endDate:'2027-01-02',budgetMinor:600},{startDate:'2027-01-01',endDate:'2027-01-03',budgetMinor:500}]});
  const c=deterministicReview(s,ctx({budgetCapMinor:1000,currency:'EGP',campaignSelected:true}));
  expect(c.find(x=>x.code==='BUDGET_OVER_CAP')).toMatchObject({severity:'BLOCKER',field:'tactics.budgetMinor'});
  expect(codes(c)).toContain('CURRENCY_MISMATCH');
  expect(codes(deterministicReview(s,ctx({campaignSelected:true})))).toContain('NO_APPROVED_BUDGET');
 });
 it('flags unapproved claims but allows approved ones',()=>{
  expect(claimSentences('Hello. 90% of patients recover faster! Visit us.')).toEqual(['90% of patients recover faster!']);
  expect(isApprovedClaim('90% of patients recover faster!',['90% of patients recover faster'])).toBe(true);
  const s=subjectFromCopy({channel:'PRINT',content:{headline:'The best clinic',body:'Clinically proven care.',cta:'Call'}});
  expect(deterministicReview(s,ctx()).filter(c=>c.code==='UNAPPROVED_CLAIM')).toHaveLength(2);
  expect(deterministicReview(s,ctx({approvedClaims:['The best clinic','Clinically proven care']})).filter(c=>c.code==='UNAPPROVED_CLAIM')).toHaveLength(0);
 });
 it('flags banned phrases from brand rules and voice',()=>{
  expect(bannedPhrasesFrom(['Never use: cheap, "miracle"','Be warm'],['cure'])).toEqual(['cure','cheap','miracle']);
  const s=subjectFromCopy({channel:'PRINT',content:{headline:'Cheap care',body:'A miracle for you',cta:'Go'}});
  expect(deterministicReview(s,ctx({bannedPhrases:['cheap','miracle']})).filter(c=>c.code==='OFF_BRAND_PHRASE').map(c=>c.field)).toEqual(['headline','body']);
 });
 it('flags missing CTA, link and email consent',()=>{
  const s=subjectFromCopy({channel:'EMAIL',content:{headline:'Hi',body:'Book a visit with us soon',cta:''}});
  expect(codes(deterministicReview(s,ctx()))).toEqual(expect.arrayContaining(['MISSING_CTA','MISSING_LINK','MISSING_CONSENT']));
  const ok=subjectFromCopy({channel:'EMAIL',content:{headline:'Hi',body:'Book at https://example.org/x . Unsubscribe any time',cta:'Book'}});
  expect(codes(deterministicReview(ok,ctx()))).toEqual([]);
  expect(codes(deterministicReview(subjectFromCopy({channel:'WEB',content:{headline:'h',body:'b',cta:'c'},link:'http://x.y'}),ctx()))).toContain('INVALID_LINK');
 });
 it('flags Arabic/English mismatch',()=>{
  expect(arabicShare('short')).toBeNull();
  const s=subjectFromStoryboard({title:'T',locale:'ar',shots:[{template:'TITLE',fields:{title:'Book your appointment today please'}},{template:'END_CARD',fields:{cta:'احجز الآن'}}]});
  expect(deterministicReview(s,ctx()).find(c=>c.code==='LANGUAGE_MISMATCH')?.field).toBe('shots[0].fields.title');
  expect(codes(deterministicReview(subjectFromStoryboard({title:'T',locale:'en',shots:[{template:'TITLE',fields:{title:'Hi'}}]}),ctx()))).toContain('MISSING_CTA');
 });
 it('flags passed brief deadlines and unapproved strategy for downstream work',()=>{
  const s=subjectFromBrief({title:'Brief',details:{objective:'Grow',deadline:'2026-01-01',audience:''}});
  const c=deterministicReview(s,ctx({strategyApproved:false,campaignSelected:true}));
  expect(codes(c)).toEqual(expect.arrayContaining(['DEADLINE_PASSED','MISSING_FIELD','STRATEGY_NOT_APPROVED']));
 });
 it('reviews an ad launch against the cap over its whole flight',()=>{
  const s=subjectFromAdLaunch({headline:'H',body:'B',cta:'Go',destinationUrl:'https://x.org',currency:'EGP',dailyBudgetMinor:100,
   startsAt:new Date('2027-01-01T00:00:00Z'),endsAt:new Date('2027-01-11T00:00:00Z'),audience:{age:[30,50]}});
  expect(deterministicReview(s,ctx({budgetCapMinor:900,currency:'EGP'})).map(c=>c.code)).toEqual(['BUDGET_OVER_CAP']);
 });
 it('keeps model critique advisory and bounded',()=>{
  const s=subjectFromCopy({channel:'PRINT',content:{headline:'h',body:'b',cta:'c'}});
  const c=parseCritique('{"comments":[{"field":"body","severity":"BLOCKER","message":"too short"},{"field":"nope","message":"x"},{"message":""}]}',s);
  expect(c).toEqual([{code:'MODEL_CRITIQUE',severity:'WARNING',field:'body',message:'too short',source:'AI_MODEL'},{code:'MODEL_CRITIQUE',severity:'WARNING',field:'general',message:'x',source:'AI_MODEL'}]);
  expect(parseCritique('garbage',s)).toEqual([]);
 });
 it('summarises comments',()=>{
  expect(reviewSummary([])).toMatch(/No problems/);
  expect(reviewSummary([{code:'A',severity:'BLOCKER',field:'f',message:'m',source:'RULE'}])).toMatch(/1 blocker/);
 });
});

describe('Part XV co-pilot depth: suggested fixes and regulated wording',()=>{
 const ctx={budgetCapMinor:null,currency:null,approvedClaims:['Median wait for a physio is 3 days'],bannedPhrases:['cheap'],strategyApproved:true,campaignSelected:false,today:'2026-12-07',
  regulatedTopics:[{topic:'back pain',industry:'Healthcare',reviewer:'Medical reviewer',regulated:true}]};
 const subject=(text:string)=>({objectType:'COPY' as const,locale:'en',required:[],texts:[{field:'body',text}],window:null,deadline:null,budget:null,
  cta:{field:'cta',value:''},link:{field:'link',value:'http://example.com/x'},consent:null});
 it('suggests the closest approved claim, flags regulated topics and proposes fixes',async()=>{
  const {closestApprovedClaim}=await import('./copilot-review.js');
  expect(closestApprovedClaim('Our physio wait is only 2 days, the fastest.',ctx.approvedClaims)).toBe('Median wait for a physio is 3 days');
  expect(closestApprovedClaim('We are the best.',ctx.approvedClaims)).toBeNull();
  const c=deterministicReview(subject('Cheap care for back pain. Our physio wait is only 2 days, the fastest.'),ctx);
  const by=(code:string)=>c.find(x=>x.code===code);
  expect(by('UNAPPROVED_CLAIM')?.fix).toContain('Median wait for a physio is 3 days');
  expect(by('REGULATED_TOPIC')).toMatchObject({severity:'BLOCKER',fix:expect.stringContaining('Medical reviewer')});
  expect(by('OFF_BRAND_PHRASE')?.fix).toContain('cheap');
  expect(by('MISSING_CTA')?.fix).toBeTruthy();
  expect(by('INVALID_LINK')?.fix).toBe('Use https://example.com/x');
  expect(deterministicReview(subject('Hello.'),{...ctx,regulatedTopics:[]}).some(x=>x.code==='REGULATED_TOPIC')).toBe(false);
 });
});
