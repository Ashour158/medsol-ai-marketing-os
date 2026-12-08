import {describe,expect,it} from 'vitest';
import {proposeFromResults,strategyChannel} from './strategy-feedback.js';
import {validateCampaignStrategy,type CampaignStrategy} from './campaign-strategy.js';

const tactic=(id:string,channel:string,budgetMinor:number)=>({id,name:id+' tactic',channel,objective:'Grow qualified leads',startDate:'2026-12-01',endDate:'2026-12-31',budgetMinor,kpi:{name:'Leads',target:10,unit:'leads'}});
const plan=():CampaignStrategy=>validateCampaignStrategy({program:'Winter program',positioning:'Trusted partner for clinics',currency:'EGP',budgetCapMinor:300000,
 audiences:[{name:'Clinic owners',insight:'Need predictable supply'}],keyMessages:[{message:'Reliable supply every week',proofPoint:'Approved claim'}],
 tactics:[tactic('social-ads','SOCIAL',100000),tactic('email-drip','EMAIL',100000),tactic('search-ads','SEARCH',100000)],
 scenarios:[{kind:'BASE',assumptions:['Normal demand'],expectedOutcome:'Plan leads',probability:0.6},{kind:'DOWNSIDE',assumptions:['Slow season'],expectedOutcome:'Fewer leads',probability:0.2}],decisions:[],risks:[]});

describe('E23/WF11 results → strategy proposal',()=>{
 it('maps link channels to strategy channels',()=>{
  expect(strategyChannel('linkedin')).toBe('SOCIAL');expect(strategyChannel('newsletter')).toBe('EMAIL');expect(strategyChannel('search')).toBe('SEARCH');expect(strategyChannel('carrier-pigeon')).toBe('OTHER');expect(strategyChannel(null)).toBe('OTHER');
 });
 it('needs enough real leads; simulated leads never count',()=>{
  const f=proposeFromResults(plan(),[{linkChannel:'linkedin',leads:5,simulatedLeads:35,qualified:0}],'2026-12-07');
  expect(f.status).toBe('INSUFFICIENT_EVIDENCE');expect(f.proposed).toBeNull();expect(f.autoApplied).toBe(false);
 });
 it('keeps the plan when channels convert similarly',()=>{
  const f=proposeFromResults(plan(),[{linkChannel:'facebook',leads:6,simulatedLeads:0,qualified:1},{linkChannel:'email',leads:5,simulatedLeads:0,qualified:1},{linkChannel:'google',leads:4,simulatedLeads:0,qualified:1}],'2026-12-07');
  expect(f.status).toBe('NO_CHANGE');
 });
 it('moves 20% of the weakest channel to the strongest, total and cap unchanged, and the result still validates',()=>{
  const s=plan();
  const f=proposeFromResults(s,[{linkChannel:'facebook',leads:20,simulatedLeads:0,qualified:5},{linkChannel:'email',leads:6,simulatedLeads:0,qualified:1},{linkChannel:'google',leads:1,simulatedLeads:0,qualified:0}],'2026-12-07');
  expect(f.status).toBe('PROPOSED');
  expect(f.changes).toEqual([{tacticId:'search-ads',tacticName:'search-ads tactic',channel:'SEARCH',fromMinor:100000,toMinor:80000},{tacticId:'social-ads',tacticName:'social-ads tactic',channel:'SOCIAL',fromMinor:100000,toMinor:120000}]);
  const p=validateCampaignStrategy(f.proposed);
  expect(p.tactics.reduce((t,x)=>t+x.budgetMinor,0)).toBe(300000);
  expect(p.decisions.at(-1)).toMatchObject({id:'results-20261207',chosen:'Rebalance as proposed'});
  expect(s.tactics[2]!.budgetMinor).toBe(100000); // input untouched
  expect(f).toMatchObject({aiGenerated:false,autoApplied:false,requiresHumanApproval:true,externalEffectsAuthorized:false});
 });
});
