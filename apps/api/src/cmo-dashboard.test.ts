import {describe,it,expect} from 'vitest';
import {approvalAging,budgetByCurrency,channelResults,currencyExponent,flightDays,cmoSummaryRows,leadTrend,minorToMajor} from './cmo-dashboard.js';
import type {RevenueRow} from './revenue-brief.js';
const d=(s:string)=>new Date(s+'T00:00:00Z');
describe('WF97 budget aggregation',()=>{
 const rows=budgetByCurrency({
  plan:[{currency:'USD',plannedMinor:100000},{currency:'USD',plannedMinor:50000},{currency:'SAR',plannedMinor:300000}],
  strategies:[{currency:'USD',budgetCapMinor:200000,tactics:[{budgetMinor:60000},{budgetMinor:40000}]}],
  commitments:[{currency:'USD',dailyMinor:1000,startsAt:d('2026-12-01'),endsAt:d('2026-12-11'),mode:'LIVE'},
   {currency:'SAR',dailyMinor:500,startsAt:d('2026-12-01'),endsAt:d('2026-12-03'),mode:'SIMULATED'}],
  spend:[{campaignId:'C',currency:'USD',micros:500_000_000n,reviewed:true,simulated:false},{campaignId:'C',currency:'USD',micros:250_000_000n,reviewed:false,simulated:false},
   {campaignId:'C',currency:'SAR',micros:9_000_000n,reviewed:true,simulated:true}]});
 it('keeps each currency separate and never converts',()=>{
  expect(rows.map(r=>r.currency)).toEqual(['SAR','USD']);
  const usd=rows.find(r=>r.currency==='USD')!,sar=rows.find(r=>r.currency==='SAR')!;
  expect(usd.approvedPlanMinor.value).toBe(150000);expect(sar.approvedPlanMinor.value).toBe(300000);
  expect(usd.strategyPlannedMinor.value).toBe(100000);expect(usd.strategyCapMinor.value).toBe(200000);expect(sar.strategyCapMinor.value).toBeNull();
  expect(usd.committedMinor.value).toBe(10000);expect(usd.committedSimulatedMinor.value).toBe(0);
  expect(sar.committedMinor.value).toBe(0);expect(sar.committedSimulatedMinor.value).toBe(1000);
  expect(usd.actualReviewedMicros.value).toBe('500000000');expect(usd.actualUnreviewedMicros.value).toBe('250000000');
  expect(sar.actualReviewedMicros.value).toBe('0');expect(sar.actualSimulatedMicros.value).toBe('9000000');
  expect(usd.bars).toEqual({plan:1500,committed:100,actualReviewed:500,actualUnreviewed:250});
 });
 it('labels review state, source and simulation on every figure',()=>{
  const usd=rows.find(r=>r.currency==='USD')!,sar=rows.find(r=>r.currency==='SAR')!;
  expect(usd.actualUnreviewedMicros).toMatchObject({reviewState:'UNREVIEWED',simulated:false});
  expect(usd.actualReviewedMicros).toMatchObject({reviewState:'REVIEWED',simulated:false});
  expect(sar.actualSimulatedMicros.simulated).toBe(true);expect(sar.committedSimulatedMinor.simulated).toBe(true);
  for(const r of rows)for(const k of ['approvedPlanMinor','committedMinor','actualReviewedMicros'] as const)expect(r[k].source).toBeTruthy();
  expect(usd.labels).toContain('UNREVIEWED_SPEND');expect(sar.labels).toContain('SIMULATED_FIGURES');
 });
 it('uses ISO minor-unit exponents and whole flight days',()=>{
  expect(currencyExponent('JPY')).toBe(0);expect(currencyExponent('KWD')).toBe(3);expect(minorToMajor(1234,'USD')).toBe(12.34);
  expect(flightDays(d('2026-12-01'),d('2026-12-01'))).toBe(1);expect(flightDays(d('2026-12-01'),d('2026-12-08'))).toBe(7);
 });
 it('flags actual over plan',()=>{
  const [r]=budgetByCurrency({plan:[{currency:'EUR',plannedMinor:100}],strategies:[],commitments:[],spend:[{campaignId:'C',currency:'EUR',micros:2_000_000n,reviewed:true,simulated:false}]});
  expect(r!.labels).toContain('ACTUAL_OVER_PLAN');
 });
});
describe('WF97 channels, trend and approvals',()=>{
 const row=(o:Partial<RevenueRow>):RevenueRow=>({key:'k',level:'SOURCE',campaignId:'C',channel:'instagram',publicationId:null,adRef:null,visits:0,leads:0,simulatedLeads:0,qualified:0,opportunities:0,customers:0,spend:[],costPerLead:[],nextSpendSuggestion:null,labels:[],creditAllocation:null,...o});
 it('sums SOURCE rows by channel and ignores CAMPAIGN rows (no double counting)',()=>{
  const out=channelResults([row({level:'CAMPAIGN',channel:null,leads:9}),row({visits:10,leads:3,qualified:2,customers:1}),row({key:'b',visits:5,leads:1}),row({key:'c',channel:'email',leads:0,simulatedLeads:4})],
   [{channel:'instagram'},{channel:null}]);
  expect(out[0]).toEqual({channel:'instagram',publications:1,visits:15,leads:4,simulatedLeads:0,qualified:2,opportunities:0,customers:1});
  expect(out.find(c=>c.channel==='email')!.simulatedLeads).toBe(4);expect(out.find(c=>c.channel==='unspecified')!.publications).toBe(1);
 });
 it('buckets leads weekly from the window start',()=>{
  const t=leadTrend([{createdAt:d('2026-12-01'),stage:'INQUIRY'},{createdAt:d('2026-12-08'),stage:'WON'},{createdAt:d('2026-11-01'),stage:'SQL'}],'2026-12-01','2026-12-10');
  expect(t).toHaveLength(2);expect(t[0]).toMatchObject({weekStart:'2026-12-01',leads:1,qualified:0});expect(t[1]).toMatchObject({leads:1,qualified:1,opportunities:1,customers:1});
 });
 it('groups approvals by type and age band',()=>{
  const now=new Date('2026-12-07T12:00:00Z'),h=(n:number)=>new Date(now.getTime()-n*3600000);
  const out=approvalAging([{objectType:'Campaign',createdAt:h(2),canVote:true},{objectType:'Campaign',createdAt:h(100)},{objectType:'CopyVariant',createdAt:h(30),workspacePath:'/app/content'}],now);
  expect(out[0]).toMatchObject({objectType:'Campaign',total:2,actionableByMe:1,oldestHours:100,bands:{'Under 24h':1,'1–3 days':0,'Over 3 days':1}});
  expect(out[1]).toMatchObject({objectType:'CopyVariant',workspacePath:'/app/content',bands:{'1–3 days':1}});
 });
});

describe('E26/WF63 AI quality',()=>{
 it('counts kept, edited, discarded and in-progress drafts per source and run outcomes',async()=>{
  const {aiQuality}=await import('./cmo-dashboard.js');
  const q=aiQuality([{source:'AI_MODEL',status:'DRAFT',edited:false},{source:'AI_MODEL',status:'IN_REVIEW',edited:false},{source:'AI_MODEL',status:'DRAFT',edited:true},
   {source:'AI_MODEL',status:'ARCHIVED',edited:true},{source:'TEMPLATE',status:'ARCHIVED',edited:false}],
   [{status:'COMPLETED',count:6},{status:'NEEDS_INTERVENTION',count:1},{status:'REVIEW_REQUIRED',count:1},{status:'PENDING',count:3}]);
  expect(q.drafts).toEqual([{source:'AI_MODEL',total:4,keptAsWritten:1,edited:1,discarded:1,inProgress:1,acceptanceRate:67},
   {source:'TEMPLATE',total:1,keptAsWritten:0,edited:0,discarded:1,inProgress:0,acceptanceRate:0}]);
  expect(q.runs).toEqual({completed:6,needsPerson:2,failed:0,other:3,successRate:75});
  expect(aiQuality([],[])).toEqual({drafts:[],runs:{completed:0,needsPerson:0,failed:0,other:0,successRate:null}});
 });
});
describe('WF97 scheduled CMO summary rows',()=>{
 it('keeps currencies apart, labels unreviewed spend and simulated leads, and leaves out figures the viewer cannot see',()=>{
  const rows=cmoSummaryRows({plan:[{currency:'USD',plannedMinor:500000},{currency:'EGP',plannedMinor:100}],
   spend:[{currency:'USD',micros:1_250_000_000n,reviewed:true,simulated:false},{currency:'USD',micros:10_000_000n,reviewed:false,simulated:false}],
   leads:{real:4,simulated:2,qualified:1},approvals:{pending:3,oldestDays:5},campaigns:[{status:'IN_PROGRESS',count:2}],
   drafts:{total:5,keptAsWritten:2,edited:1,discarded:1},attributionLabel:'Last touch, 30-day window'});
  expect(rows).toContainEqual({area:'Budget',figure:'Approved plan (USD)',value:'5000.00',source:'MarketingPlanLine (APPROVED)',state:'APPROVED'});
  expect(rows).toContainEqual(expect.objectContaining({figure:'Reviewed spend (USD)',value:'1250.00'}));
  expect(rows).toContainEqual(expect.objectContaining({figure:'Unreviewed or simulated spend (USD)',value:'10.00',state:'NOT_REVIEWED'}));
  expect(rows).toContainEqual(expect.objectContaining({figure:'Reviewed spend (EGP)',value:'0.00'}));
  expect(rows).toContainEqual(expect.objectContaining({figure:'Real leads',value:'4',state:'RECORDED (Last touch, 30-day window)'}));
  expect(rows).toContainEqual(expect.objectContaining({figure:'Simulated leads (not real)',state:'SIMULATED'}));
  const limited=cmoSummaryRows({plan:null,spend:null,leads:null,approvals:{pending:0,oldestDays:null},campaigns:[],drafts:{total:0,keptAsWritten:0,edited:0,discarded:0},attributionLabel:null});
  expect(limited.map(r=>r.area)).toEqual(['Approvals','AI quality']);
 });
});
