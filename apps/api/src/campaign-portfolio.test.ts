import {describe,expect,it} from 'vitest';
import {assemblePortfolio,moneyFor,resultsFor} from './campaign-portfolio.js';
describe('campaign portfolio',()=>{
 it('adds approved budget, committed and invoiced spend per campaign in one currency',()=>{
  expect(moneyFor([{id:'l1',campaignId:'c',currency:'EGP',plannedMinor:100_00},{id:'l2',campaignId:'c',currency:'EGP',plannedMinor:50_00}],
   [{planLineId:'l1',committedMinor:40_00,actualMinor:30_00},{planLineId:'other',committedMinor:9,actualMinor:9}]))
   .toEqual({currency:'EGP',plannedMinor:150_00,committedMinor:40_00,actualMinor:30_00});
  expect(moneyFor([],[])).toBeNull();
  expect(moneyFor([{id:'a',campaignId:'c',currency:'EGP',plannedMinor:1},{id:'b',campaignId:'c',currency:'USD',plannedMinor:1}],[])).toEqual({currency:'MIXED'});
 });
 it('reports return on spend and cost per lead only from same-currency reviewed figures, and NO_DATA otherwise',()=>{
  const r=resultsFor([{campaignId:'c',metricKey:'spend_micros',currency:'EGP',value:2_000_000n},{campaignId:'c',metricKey:'reported_revenue_micros',currency:'EGP',value:5_000_000n},
   {campaignId:'c',metricKey:'leads',currency:null,value:4n}]);
  expect(r).toMatchObject({status:'REPORTED',returnOnSpend:2.5,spendMicrosPerLead:'500000',currency:'EGP'});
  expect(resultsFor([])).toMatchObject({status:'NO_DATA',returnOnSpend:null,leads:null});
  expect(resultsFor([{campaignId:'c',metricKey:'spend_micros',currency:'EGP',value:1n},{campaignId:'c',metricKey:'reported_revenue_micros',currency:'USD',value:1n}]))
   .toMatchObject({status:'MIXED_CURRENCY',returnOnSpend:null});
 });
 it('gives every campaign its gated moves and totals the board only in one currency',()=>{
  const p=assemblePortfolio({campaigns:[{id:'a',status:'PLANNING',version:3},{id:'b',status:'IDEA',version:1}],facts:new Map(),
   planLines:[{id:'l',campaignId:'a',currency:'EGP',plannedMinor:10}],purchases:[],metrics:[]});
  expect(p.campaigns[0]!.moves[0]).toMatchObject({to:'IN_PRODUCTION',ready:false});
  expect(p.campaigns[1]!.next?.tab).toBe("campaigns");expect(p.campaigns[0]!.strategyApproved).toBe(false);
  expect(p.totals).toEqual({currency:'EGP',plannedMinor:10,committedMinor:0,actualMinor:0});
 });
});

it('lists currencies independently even when one campaign uses more than one',()=>{
 const result=assemblePortfolio({campaigns:[{id:'c',status:'LIVE',version:1}],facts:new Map(),
  planLines:[{id:'l1',campaignId:'c',currency:'EGP',plannedMinor:1000},
   {id:'l2',campaignId:'c',currency:'KWD',plannedMinor:15000}],purchases:[],
  metrics:[{campaignId:'c',metricKey:'spend_micros',currency:'EGP',value:3_000_000n},
   {campaignId:'c',metricKey:'spend_micros',currency:'KWD',value:1_200_000n}]});
 expect(result.totals).toBeNull();
 expect(result.budgetsByCurrency.map(row=>[row.currency,row.plannedMinor])).toEqual([['EGP',1000],['KWD',15000]]);
 expect(result.campaigns[0]?.resultsByCurrency.map(row=>[row.currency,row.spendMicros]))
  .toEqual([['EGP','3000000'],['KWD','1200000']]);
});
import {resultsBreakdown as breakdownR6b,resultsFor as resultsR6b} from './campaign-portfolio.js';
describe('R6b executive return uses matched evidence only',()=>{
 it('never divides one campaign\'s revenue by another campaign\'s spend, and never adds currencies',()=>{
  const m=(campaignId:string,metricKey:string,value:bigint,currency='EGP')=>({campaignId,metricKey,currency,value});
  // Release-review fixture: revenue on A only, spend on B only → no ratio anywhere.
  expect(breakdownR6b([m('A','reported_revenue_micros',1_200_000_000n),m('B','spend_micros',1_000_000n)]))
   .toEqual([{currency:'EGP',spendMicros:'1000000',revenueMicros:'1200000000',returnOnSpend:null,returnBasisCampaigns:0}]);
  // A matched campaign forms the ratio; the unmatched one does not distort it.
  expect(breakdownR6b([m('A','reported_revenue_micros',300n),m('A','spend_micros',100n),m('B','spend_micros',900n)])[0])
   .toMatchObject({returnOnSpend:3,returnBasisCampaigns:1});
  // Mixed currencies: no combined amount.
  expect(resultsR6b([m('A','spend_micros',2n,'EGP'),m('A','spend_micros',3n,'USD')])).toMatchObject({status:'MIXED_CURRENCY',spendMicros:null,currency:null});
 });
});
