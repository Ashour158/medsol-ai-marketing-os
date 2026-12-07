import {describe,expect,it} from 'vitest';
import {adSpecDigest,approvalExpiry,autoApplyAllowed,budgetRuleDigest,evaluateBudgetRule,launchApprovalProblem,metricScore,microsToMinor,minorToMicros,
 normalizeAdSpec,normalizeBudgetRule,projectedAfterMove,reversalOf,simulatedPerformance,type AdPerformance} from './ads-launch-rules.js';

const now=new Date('2026-12-07T00:00:00.000Z');
const ad={provider:'META',accountRef:'act_123456',identityRef:'1234567',campaignId:'c1',headline:'Book a consult',body:'Clinic hours extended',cta:'BOOK_NOW',
 creativeRef:'abc123hash',audience:{countries:['EG'],ageMin:25,ageMax:55},dailyBudgetMinor:5000,currency:'EGP',
 startsAt:'2026-12-08T00:00:00.000Z',endsAt:'2026-12-30T00:00:00.000Z',destinationUrl:'https://clinic.example/book'};
const rule={currency:'EGP',metric:'COST_PER_LEAD' as const,minSpendMinor:1000,minImpressions:1000,maxShareBps:3000,spendCapMinor:10_000_000,minDailyBudgetMinor:100};
const p=(launchId:string,o:Partial<AdPerformance>={}):AdPerformance=>({launchId,currency:'EGP',dailyBudgetMinor:10000,spendMinor:20000,revenueMinor:0,impressions:5000,clicks:100,leads:10,source:'REVIEWED',...o});
const ctx={periodSpendMinor:0,remainingDays:10};

describe('WF92 ad spec',()=>{
 it('normalizes and binds every approved field into the digest',()=>{
  const s=normalizeAdSpec(ad,now);
  expect(s.accountRef).toBe('123456');
  const d=adSpecDigest('id',1,s);
  for(const change of [{headline:'Other'},{dailyBudgetMinor:5001},{currency:'USD'},{destinationUrl:'https://clinic.example/x'},{creativeRef:'zzz'},
   {audience:{...s.audience,ageMax:60}},{endsAt:new Date('2026-12-31T00:00:00.000Z')},{accountRef:'999999'}])
   expect(adSpecDigest('id',1,{...s,...change}),JSON.stringify(change)).not.toBe(d);
  expect(adSpecDigest('id',1,{...s})).toBe(d);
 });
 it('rejects invalid ads',()=>{
  expect(()=>normalizeAdSpec({...ad,destinationUrl:'http://x.example'},now)).toThrow(/HTTPS/);
  expect(()=>normalizeAdSpec({...ad,identityRef:undefined},now)).toThrow(/Page id/);
  expect(()=>normalizeAdSpec({...ad,endsAt:'2026-12-01T00:00:00.000Z'},now)).toThrow();
  expect(()=>normalizeAdSpec({...ad,audience:{countries:['EG'],ageMin:40,ageMax:30}},now)).toThrow(/age/);
  expect(()=>normalizeAdSpec({...ad,extra:1},now)).toThrow();
  expect(normalizeAdSpec({...ad,provider:'GOOGLE',accountRef:'123-456-7890',identityRef:undefined},now).accountRef).toBe('1234567890');
 });
 it('requires an exact, independent, unexpired approval',()=>{
  const ok={decision:'APPROVED',scopeDigest:'d',requestedBy:'maker',decidedBy:'checker',scopeExpiresAt:new Date(now.getTime()+1000)};
  expect(launchApprovalProblem(ok,'d','maker',now)).toBeNull();
  expect(launchApprovalProblem(null,'d','maker',now)).toMatch(/No approval/);
  expect(launchApprovalProblem({...ok,decision:'PENDING'},'d','maker',now)).toMatch(/not approved/);
  expect(launchApprovalProblem(ok,'other','maker',now)).toMatch(/changed/);
  expect(launchApprovalProblem({...ok,decidedBy:'maker'},'d','maker',now)).toMatch(/independent/);
  expect(launchApprovalProblem({...ok,scopeExpiresAt:now},'d','maker',now)).toMatch(/expired/);
  expect(approvalExpiry(now,new Date(now.getTime()+86400000)).getTime()).toBe(now.getTime()+86400000);
  expect(approvalExpiry(now,new Date('2027-06-01T00:00:00.000Z')).getTime()).toBe(now.getTime()+14*86400000);
 });
});

describe('WF92 budget rule',()=>{
 it('normalizes defaults (48h window, 30% share) and digests',()=>{
  const r=normalizeBudgetRule({name:'CPL rule',provider:'META',accountRef:'123456',currency:'EGP',metric:'COST_PER_LEAD',spendCapMinor:500000,launchIds:['a','b']});
  expect(r).toMatchObject({windowHours:48,maxShareBps:3000,periodDays:30});
  expect(budgetRuleDigest('x',1,r)).not.toBe(budgetRuleDigest('x',1,{...r,spendCapMinor:1}));
  expect(()=>normalizeBudgetRule({name:'CPL rule',provider:'META',accountRef:'123456',currency:'EGP',metric:'COST_PER_LEAD',spendCapMinor:1,launchIds:['a','a']})).toThrow();
  expect(()=>normalizeBudgetRule({name:'CPL rule',provider:'META',accountRef:'123456',currency:'EGP',metric:'COST_PER_LEAD',spendCapMinor:1,launchIds:['a','b'],maxSharePercent:80})).toThrow();
 });
 it('scores each metric with higher = better',()=>{
  expect(metricScore('COST_PER_LEAD',p('a',{spendMinor:1000,leads:10}))).toBe(-100);
  expect(metricScore('COST_PER_LEAD',p('a',{leads:0}))).toBeNull();
  expect(metricScore('ROAS',p('a',{spendMinor:1000,revenueMinor:3000}))).toBe(3);
  expect(metricScore('ROAS',p('a',{spendMinor:0}))).toBeNull();
  expect(metricScore('CTR',p('a',{impressions:1000,clicks:25}))).toBe(0.025);
 });
 it('moves at most the max share from worst to best, zero-sum',()=>{
  const r=evaluateBudgetRule(rule,[p('good',{leads:20}),p('bad',{leads:4}),p('mid',{leads:10})],ctx);
  expect(r.status).toBe('MOVE_PROPOSED');
  expect(r.move).toMatchObject({kind:'REALLOCATE',fromLaunchId:'bad',toLaunchId:'good',amountMinor:3000});
  expect(r.move!.budgets).toEqual([{launchId:'bad',beforeMinor:10000,afterMinor:7000},{launchId:'good',beforeMinor:10000,afterMinor:13000}]);
  expect(r.move!.budgets.reduce((s,b)=>s+b.afterMinor-b.beforeMinor,0)).toBe(0);
 });
 it('respects the minimum daily budget and reports no move at the floor',()=>{
  const r=evaluateBudgetRule({...rule,minDailyBudgetMinor:9000},[p('good',{leads:20}),p('bad',{leads:4})],ctx);
  expect(r.move!.amountMinor).toBe(1000);
  expect(evaluateBudgetRule({...rule,minDailyBudgetMinor:10000},[p('good',{leads:20}),p('bad',{leads:4})],ctx).status).toBe('NO_MOVE');
 });
 it('requires minimum data on at least two ads',()=>{
  const r=evaluateBudgetRule(rule,[p('good',{leads:20}),p('thin',{impressions:10}),p('cheap',{spendMinor:10})],ctx);
  expect(r.status).toBe('INSUFFICIENT_DATA');
  expect(r.scored.map(s=>s.reason)).toEqual([null,'BELOW_MIN_IMPRESSIONS','BELOW_MIN_SPEND']);
  expect(evaluateBudgetRule(rule,[p('a'),p('b')],ctx).status).toBe('NO_MOVE');
 });
 it('never moves across currencies',()=>{
  const r=evaluateBudgetRule(rule,[p('good',{leads:20}),p('usd',{currency:'USD',leads:1}),p('bad',{leads:4})],ctx);
  expect(r.excludedForCurrency).toEqual(['usd']);
  expect(r.move!.budgets.map(b=>b.launchId)).not.toContain('usd');
  expect(evaluateBudgetRule(rule,[p('good',{leads:20}),p('usd',{currency:'USD',leads:1})],ctx).status).toBe('INSUFFICIENT_DATA');
 });
 it('enforces the hard spend cap by trimming before any reallocation',()=>{
  // 2 ads × 10000/day × 10 days + 50000 already = 250000 > cap 150000 → allowed 10000/day total.
  const r=evaluateBudgetRule({...rule,spendCapMinor:150000},[p('good',{leads:20}),p('bad',{leads:4})],{periodSpendMinor:50000,remainingDays:10});
  expect(r.status).toBe('CAP_TRIM');expect(r.withinCap).toBe(false);
  expect(r.move!.budgets.map(b=>b.afterMinor)).toEqual([5000,5000]);
  expect(projectedAfterMove(50000,10,[{launchId:'good',dailyBudgetMinor:10000},{launchId:'bad',dailyBudgetMinor:10000}],r.move!)).toBeLessThanOrEqual(150000);
  const spent=evaluateBudgetRule({...rule,spendCapMinor:150000},[p('a'),p('b')],{periodSpendMinor:200000,remainingDays:5});
  expect(spent.move!.budgets.every(b=>b.afterMinor===0)).toBe(true);
 });
 it('auto-applies only when every condition holds',()=>{
  const all={ruleApproved:true,withinCapAfterMove:true,gateAllowed:true,sources:['REVIEWED' as const]};
  expect(autoApplyAllowed(all)).toBe(true);
  expect(autoApplyAllowed({...all,ruleApproved:false})).toBe(false);
  expect(autoApplyAllowed({...all,withinCapAfterMove:false})).toBe(false);
  expect(autoApplyAllowed({...all,gateAllowed:false})).toBe(false);
  expect(autoApplyAllowed({...all,sources:['REVIEWED','PROVIDER_OBSERVED']})).toBe(false);
  expect(autoApplyAllowed({...all,sources:['SIMULATED']})).toBe(false);
  expect(autoApplyAllowed({...all,sources:[]})).toBe(false);
 });
 it('reverses to the previous budgets',()=>{
  const r=reversalOf({budgets:[{launchId:'a',beforeMinor:10000,afterMinor:7000},{launchId:'b',beforeMinor:10000,afterMinor:13000}]});
  expect(r.budgets).toEqual([{launchId:'a',beforeMinor:7000,afterMinor:10000},{launchId:'b',beforeMinor:13000,afterMinor:10000}]);
  expect(r.amountMinor).toBe(3000);
 });
 it('converts micros by currency exponent and makes labelled synthetic data',()=>{
  expect(microsToMinor(12_345_678n,'EGP')).toBe(1234);
  expect(microsToMinor(12_345_678n,'KWD')).toBe(12345);
  expect(minorToMicros(1234,'JPY')).toBe(1_234_000_000n);
  const s=simulatedPerformance('x',  'EGP',1000,48);
  expect(s.source).toBe('SIMULATED');expect(simulatedPerformance('x','EGP',1000,48)).toEqual(s);
 });
});

// ── Blueprint v2.8 Part XIV: approved campaign budget conformance ──
import {campaignLimitMinor,launchBudgetProblem,moveCampaignBudgetProblem,plannedDays,ruleBudgetProblem,type CampaignBudgetContext} from './ads-launch-rules.js';
const camp=(o:Partial<CampaignBudgetContext['strategy']&object>={},approved=true):CampaignBudgetContext=>({campaignId:'c1',campaignName:'Spring',strategyApproved:approved,
 strategy:approved?{currency:'EGP',budgetCapMinor:100_000,tactics:[{name:'Social',channel:'SOCIAL',budgetMinor:60_000},{name:'Search',channel:'SEARCH',budgetMinor:40_000}],...o}:null});
const plannedAd=(daily:number,days=10,provider:'META'|'GOOGLE'='META',currency='EGP')=>({provider,dailyBudgetMinor:daily,currency,startsAt:new Date('2027-01-01T00:00:00.000Z'),endsAt:new Date(Date.parse('2027-01-01T00:00:00.000Z')+days*86400000)});
describe('Part XIV campaign budget conformance',()=>{
 it('planned days round up and limit falls back to tactic total',()=>{
  expect(plannedDays(new Date(0),new Date(86400000*2.5))).toBe(3);
  expect(campaignLimitMinor(camp({budgetCapMinor:undefined as never}))).toBe(100_000);
  expect(campaignLimitMinor(camp({},false))).toBeNull();
 });
 it('launch must fit the campaign cap and the matching tactic budget',()=>{
  expect(launchBudgetProblem(camp(),plannedAd(6_000))).toBeNull();
  expect(launchBudgetProblem(camp(),plannedAd(6_001))).toMatch(/approved tactic budget of 60000/);
  expect(launchBudgetProblem(camp(),plannedAd(4_000,10,'GOOGLE'))).toBeNull();
  expect(launchBudgetProblem(camp(),plannedAd(4_000,10,'GOOGLE'),{campaignMinor:0,channelMinor:1})).toMatch(/tactic budget/);
  expect(launchBudgetProblem(camp({budgetCapMinor:50_000}),plannedAd(6_000))).toMatch(/approved campaign budget of 50000/);
  expect(launchBudgetProblem(camp(),plannedAd(1_000),{campaignMinor:95_000,channelMinor:0})).toMatch(/campaign budget/);
 });
 it('refuses other currencies, unapproved strategies and channels with no tactic',()=>{
  expect(launchBudgetProblem(camp(),plannedAd(10,1,'META','USD'))).toMatch(/in USD but campaign "Spring" budget is approved in EGP/);
  expect(launchBudgetProblem(camp({},false),plannedAd(10))).toMatch(/no approved strategy/);
  expect(launchBudgetProblem(camp({tactics:[{name:'Search',channel:'SEARCH',budgetMinor:100_000}]}),plannedAd(10))).toMatch(/no tactic on SOCIAL\/DISPLAY\/VIDEO/);
 });
 it('rule cap must not exceed the approved campaign budgets',()=>{
  expect(ruleBudgetProblem([camp()],{currency:'EGP',spendCapMinor:100_000})).toBeNull();
  expect(ruleBudgetProblem([camp()],{currency:'EGP',spendCapMinor:100_001})).toMatch(/exceeds the approved campaign budget of 100000/);
  expect(ruleBudgetProblem([camp(),{...camp(),campaignId:'c2'}],{currency:'EGP',spendCapMinor:200_000})).toBeNull();
  expect(ruleBudgetProblem([camp()],{currency:'USD',spendCapMinor:1})).toMatch(/never converted/);
 });
 it('moves keep each campaign within its approved budget',()=>{
  const launches=[{launchId:'a',campaignId:'c1',dailyBudgetMinor:1000},{launchId:'b',campaignId:'c2',dailyBudgetMinor:1000}];
  const move={kind:'REALLOCATE' as const,budgets:[{launchId:'a',beforeMinor:1000,afterMinor:700},{launchId:'b',beforeMinor:1000,afterMinor:1300}]};
  expect(moveCampaignBudgetProblem(move,launches,new Map([['c1',10_000],['c2',13_000]]),10)).toBeNull();
  expect(moveCampaignBudgetProblem(move,launches,new Map([['c1',10_000],['c2',12_999]]),10)).toMatch(/campaign c2 would plan 13000/);
  expect(moveCampaignBudgetProblem(move,launches,new Map([['c1',10_000],['c2',null]]),10)).toMatch(/no approved budget/);
  expect(moveCampaignBudgetProblem({kind:'REALLOCATE',budgets:[{launchId:'a',beforeMinor:1000,afterMinor:1100}]},launches,new Map([['c1',1e9],['c2',1e9]]),1)).toMatch(/raises total/);
  expect(moveCampaignBudgetProblem({kind:'CAP_TRIM',budgets:[{launchId:'a',beforeMinor:1000,afterMinor:900}]},launches,new Map([['c1',1],['c2',1]]),10)).toBeNull();
 });
});
