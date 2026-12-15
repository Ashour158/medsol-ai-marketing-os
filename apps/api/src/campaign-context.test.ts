import {describe,expect,it,vi} from 'vitest';
import {assertStrategyApproved,contextPromptBlock,loadApprovedCampaignContext,type ApprovedCampaignContext} from './campaign-context.js';
import type {VerifiedIdentity} from './oidc-identity.js';

const identity={organizationId:'org-1',userId:'u1',email:'a@b.c',role:'MARKETING_MANAGER',subject:'s'} as VerifiedIdentity;
const strategy={program:'Spring',positioning:'Trusted local care',currency:'EGP',budgetCapMinor:500000,
 audiences:[{name:'Parents',insight:'Want fast appointments'}],keyMessages:[{message:'Book a same-day visit',proofPoint:null}],
 tactics:[{id:'social',name:'Social push',channel:'SOCIAL',objective:'Drive bookings',startDate:'2027-01-01',endDate:'2027-01-31',budgetMinor:300000,kpi:{name:'Leads',target:100,unit:'leads'}}],
 scenarios:[{kind:'BASE',assumptions:['x'],expectedOutcome:'ok',probability:0.6}],decisions:[],risks:[]};
function fakeTx(o:{strategy?:unknown;master?:unknown;voice?:unknown;company?:unknown;claims?:string[];campaign?:unknown}){
 const calls:unknown[]=[];
 const tx={
  $queryRaw:vi.fn(async()=>[]),
  campaign:{findFirst:vi.fn(async(q:unknown)=>{calls.push(q);return o.campaign===undefined?{id:'c1',name:'Spring launch',brandId:'b1',objective:{name:'Grow bookings',description:'More visits'}}:o.campaign;})},
  governedProfile:{findFirst:vi.fn(async({where}:{where:{kind:string;status:string}})=>{
   expect(where.status).toBe('APPROVED');
   const content=where.kind==='CAMPAIGN_STRATEGY'?o.strategy:where.kind==='MARKETING_CONTEXT'?o.company:o.voice;
   return content?{id:'p',kind:where.kind,scopeKey:'x',version:3,status:'APPROVED',content,digest:'d',submittedBy:'u',approvalId:null,decidedBy:null,decidedAt:null,createdAt:new Date()}:null;})},
  brandMasterRevision:{findFirst:vi.fn(async({where}:{where:{status:string}})=>{expect(where.status).toBe('APPROVED');return o.master??null;})},
  claimReference:{findMany:vi.fn(async({where}:{where:{status:string;organizationId:string}})=>{expect(where).toMatchObject({status:'ACTIVE',organizationId:'org-1'});return (o.claims??[]).map(claimText=>({claimText}));})},
 };
 return{tx,calls};
}

describe('Part XIV approved campaign context',()=>{
 it('loads only approved strategy, brand master, voice and claims, tenant from identity',async()=>{
  const {tx,calls}=fakeTx({strategy,master:{version:4,rules:{voice:'Warm',prohibitedClaims:['cures'],requiredDisclaimers:['Consult a doctor']}},
   voice:{personality:'Calm and clear',preferredWords:['care'],bannedWords:['cheap']},claims:['Open 7 days a week','Open 7 days a week ']});
  const ctx=await loadApprovedCampaignContext(tx as never,identity,'c1');
  expect(calls[0]).toMatchObject({where:{organizationId:'org-1',id:'c1'}});
  expect(ctx).toMatchObject({organizationId:'org-1',campaignId:'c1',strategyApproved:true,missing:[],approvedClaims:['Open 7 days a week'],
   strategy:{budgetCapMinor:500000,currency:'EGP',messages:['Book a same-day visit'],objectives:['Grow bookings: More visits','Drive bookings']},
   brand:{brandId:'b1',masterVersion:4,rules:['Prohibited claim: cures','Required disclaimer: Consult a doctor']}});
  expect(ctx.brand?.voice).toContain('Never use: cheap');
  const block=contextPromptBlock(ctx);
  expect(block).toContain('Audience: Parents (Want fast appointments)');
  expect(block).toContain('"Open 7 days a week"');
  expect(block).toContain('Brand Master v4');
  expect(()=>assertStrategyApproved(ctx)).not.toThrow();
 });
 it('lists what is missing and refuses with a message naming it',async()=>{
  const {tx}=fakeTx({});
  const ctx=await loadApprovedCampaignContext(tx as never,identity,'c1');
  expect(ctx.strategyApproved).toBe(false);
  expect(ctx.missing).toEqual(['approved campaign strategy','approved Brand Master','approved brand voice']);
  expect(contextPromptBlock(ctx)).toContain('none — make no claims');
  expect(()=>assertStrategyApproved(ctx,'AI drafting')).toThrow(/AI drafting for campaign "Spring launch" is blocked until it has: approved campaign strategy, approved Brand Master, approved brand voice/);
 });
 it('rejects bad ids and unknown campaigns',async()=>{
  await expect(loadApprovedCampaignContext(fakeTx({}).tx as never,identity,'bad id')).rejects.toThrow('Invalid campaignId');
  await expect(loadApprovedCampaignContext(fakeTx({campaign:null}).tx as never,identity,'c9')).rejects.toThrow('Campaign not found');
 });
 it('prompt block is compact and flags unapproved strategy',()=>{
  const ctx:ApprovedCampaignContext={organizationId:'o',campaignId:'c',campaignName:'X'.repeat(300),strategyApproved:false,strategy:null,brand:null,approvedClaims:[],missing:['approved campaign strategy']};
  const b=contextPromptBlock(ctx);
  expect(b).toContain('strategy NOT approved');
  expect(b).toContain('Missing approvals: approved campaign strategy');
  expect(b.length).toBeLessThan(400);
 });
});
describe('E55 brand core reaches the agent context',()=>{
 const foundation={positioning:'Trusted care',values:['care'],personality:['caring'],palette:[{name:'Teal',hex:'#0E7490',use:'Primary'}],
  typography:{heading:'Inter',body:'Inter',arabic:'Noto Naskh Arabic'},logoBrief:'A calm mark',guidelinesOutline:[]};
 it('adds industry, offerings, palette and fonts from the approved company context and voice foundation',async()=>{
  const {tx}=fakeTx({strategy,voice:{personality:'warm',preferredWords:[],bannedWords:['cheap'],foundation},
   company:{industries:['DENTAL_CARE'],products:[{name:'Implants'}],audiences:[]}});
  const ctx=await loadApprovedCampaignContext(tx as never,identity,'c1');
  expect(ctx.brand?.rules).toEqual(expect.arrayContaining(['Industry: DENTAL CARE','Offerings: Implants','Brand colours: Primary Teal #0E7490']));
  expect(contextPromptBlock(ctx)).toContain('Fonts: heading Inter, body Inter, Arabic Noto Naskh Arabic');
 });
 it('adds nothing when the company context or foundation is not approved',async()=>{
  const {tx}=fakeTx({strategy,voice:{personality:'warm',preferredWords:[],bannedWords:[],foundation:null}});
  const ctx=await loadApprovedCampaignContext(tx as never,identity,'c1');
  expect((ctx.brand?.rules??[]).some(x=>x.startsWith('Industry')||x.startsWith('Brand colours'))).toBe(false);
 });
});
