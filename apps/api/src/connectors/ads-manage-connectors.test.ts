import {describe,expect,it,vi} from 'vitest';
import {MetaAdsManageAdapter} from './ads-manage-meta.js';
import {GoogleAdsManageAdapter} from './ads-manage-google.js';
import {ConnectorBlockedError} from './live-connector-transport.js';

const on=(id:string,token:string)=>({env:{MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:id,[token]:'fake-token-for-tests-only'} as Record<string,string>,
 companySettings:{'integrations.liveConnectors':[id],'features.killSwitchExternalEffects':false} as Record<string,unknown>});
const payload={accountRef:'123456',identityRef:'1234567',name:'WF92 Test',headline:'Book a consult today',body:'Extended clinic hours',cta:'BOOK_NOW',creativeRef:'hash1',
 audience:{countries:['EG'],ageMin:25,ageMax:55,interests:[]},dailyBudgetMinor:5000,currency:'EGP',startsAt:new Date('2026-12-08T00:00:00Z'),
 endsAt:new Date('2026-12-30T00:00:00Z'),destinationUrl:'https://clinic.example/book',requestKey:'req-12345678'};
const res=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'x-fb-trace-id':'trace'}});

describe.each([
 {id:'ads.meta.manage',credential:'MARKETING_CONNECTOR_META_ADS_MANAGE_TOKEN',Adapter:MetaAdsManageAdapter,accountRef:'123456'},
 {id:'ads.google.manage',credential:'MARKETING_CONNECTOR_GOOGLE_ADS_MANAGE_TOKEN',Adapter:GoogleAdsManageAdapter,accountRef:'1234567890'},
])('WF92 live launch gate for $id',({id,credential,Adapter,accountRef})=>{
 it.each([
  {block:'DEPLOYMENT_EFFECTS_OFF',env:{MARKETING_EXTERNAL_EFFECTS_ENABLED:'false'},settings:{}},
  {block:'OPERATOR_NOT_ENABLED',env:{MARKETING_LIVE_CONNECTORS:''},settings:{}},
  {block:'CREDENTIAL_MISSING',env:{[credential]:''},settings:{}},
  {block:'COMPANY_GLOBAL_STOP_ON',env:{},settings:{'features.killSwitchExternalEffects':true}},
  {block:'COMPANY_NOT_ALLOWED',env:{},settings:{'integrations.liveConnectors':[]}},
 ])('denies the launch before transport when $block',async({block,env,settings})=>{
  const ready=on(id,credential),transport=vi.fn();
  const adapter=new Adapter({env:{...ready.env,...env},companySettings:{...ready.companySettings,...settings},transport});
  await expect(adapter.launch({...payload,accountRef})).rejects.toMatchObject({blocks:[block]});
  expect(transport).not.toHaveBeenCalled();
 });
});

describe('ads.*.manage adapters',()=>{
 it('blocked gate never calls the transport',async()=>{
  const transport=vi.fn();
  const meta=new MetaAdsManageAdapter({env:{},companySettings:{},transport});
  await expect(meta.launch(payload)).rejects.toBeInstanceOf(ConnectorBlockedError);
  const g=new GoogleAdsManageAdapter({env:{},companySettings:{},transport});
  await expect(g.setDailyBudget({accountRef:'1234567890',budgetRef:'customers/1234567890/campaignBudgets/1',dailyBudgetMinor:1,currency:'EGP',requestKey:'k'})).rejects.toBeInstanceOf(ConnectorBlockedError);
  expect(transport).not.toHaveBeenCalled();
 });
 it('Meta launches paused objects with the approved budget, activates, and reads back',async()=>{
  const calls:{url:string;body:unknown}[]=[];let n=1000;
  const transport=vi.fn(async(u:URL,i:RequestInit)=>{calls.push({url:u.toString(),body:i.body?JSON.parse(String(i.body)):null});
   if(i.method==='GET')return res({daily_budget:'5000',effective_status:'ACTIVE'});return res({id:String(++n),success:true});});
  const s=on('ads.meta.manage','MARKETING_CONNECTOR_META_ADS_MANAGE_TOKEN');
  const out=await new MetaAdsManageAdapter({...s,transport}).launch(payload);
  if(!out.ok)console.log(out,calls);
  expect(out).toMatchObject({ok:true,campaignRef:'1001',budgetRef:'1002',adRef:'1004',readback:{matches:true,dailyBudgetMinor:5000}});
  expect(calls.every(c=>c.url.startsWith('https://graph.facebook.com/'))).toBe(true);
  expect(calls[1]!.body).toMatchObject({daily_budget:'5000',status:'PAUSED'});
  expect(calls.filter(c=>(c.body as {status?:string}|null)?.status==='ACTIVE')).toHaveLength(3);
 });
 it('Meta records a failure without throwing when the provider rejects',async()=>{
  const transport=vi.fn(async()=>res({error:{message:'x'}},400));
  const out=await new MetaAdsManageAdapter({...on('ads.meta.manage','MARKETING_CONNECTOR_META_ADS_MANAGE_TOKEN'),transport}).launch(payload);
  expect(out).toMatchObject({ok:false,campaignRef:null,failure:'campaign failed (HTTP 400)'});
 });
 it('Google mutates budget in micros and reads back',async()=>{
  const bodies:unknown[]=[];let n=0;
  const transport=vi.fn(async(u:URL,i:RequestInit)=>{const b=JSON.parse(String(i.body));bodies.push(b);
   if(u.pathname.endsWith('googleAds:search'))return res({results:[{campaign:{status:'ENABLED'},campaignBudget:{amountMicros:'50000000'}}]});
   return res({results:[{resourceName:`customers/1234567890/x/${++n}`}]});});
  const s=on('ads.google.manage','MARKETING_CONNECTOR_GOOGLE_ADS_MANAGE_TOKEN');
  const out=await new GoogleAdsManageAdapter({...s,transport}).launch({...payload,accountRef:'1234567890'});
  expect(out).toMatchObject({ok:true,readback:{matches:true,dailyBudgetMinor:5000}});
  expect(JSON.stringify(bodies[0])).toContain('"amountMicros":"50000000"');
  const b=await new GoogleAdsManageAdapter({...s,transport}).setDailyBudget({accountRef:'1234567890',budgetRef:'customers/1234567890/campaignBudgets/1',dailyBudgetMinor:5000,currency:'EGP',requestKey:'k'});
  expect(b).toMatchObject({ok:true,readbackDailyBudgetMinor:5000});
 });
});
