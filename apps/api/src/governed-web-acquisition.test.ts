import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {authoriseGovernedFetch,openGovernedFetchSession,assertGovernedFetchReceipt,
 isPublicAddress,GovernedFetchRefused,GOVERNED_FETCH_MAX_BYTES} from './governed-web-acquisition.js';

const now=new Date('2026-12-12T00:00:00.000Z');
const declaration={rightsBasis:'LICENSED_CONTENT',scope:'TEXT_EXCERPT',permissionReference:'internal:source-rights/license-record',
 collectionPermitted:true,noPersonalData:true,permissionExpiresAt:'2027-01-11T00:00:00.000Z',sourceHost:'example.org',
 operatorSupplied:true,actualNetworkRequests:0,legalRightsVerified:false,independentlyVerified:false,externalEffectsAuthorized:false};
const input=(over:Record<string,unknown>={})=>({organizationId:'org_1',requestedBy:'user_req',approvedBy:'user_app',
 declaration,targetUrl:'https://example.org/market/2026',now,...over} as Parameters<typeof authoriseGovernedFetch>[0]);

function fakeResponse(body:string,{status=200,contentType='text/html',url='https://example.org/market/2026'}={}){
 const stream=new Response(body).body;
 return {ok:status>=200&&status<300,status,url,headers:new Headers(contentType?{'content-type':contentType}:{}),
  body:stream} as unknown as Response;
}
function harness(over:{request?:any;resolveHost?:any;record?:any;clock?:()=>Date}={}){
 const records:any[]=[];const calls:{url:string;init:any}[]=[];
 const inner=over.request??(async()=>fakeResponse('<html><script>track()</script><body>Market   size 2026</body></html>'));
 const deps={request:async(url:URL,init:any)=>{calls.push({url:url.href,init});return inner(url,init);},
  resolveHost:over.resolveHost??(async()=>['93.184.216.34']),
  record:over.record??((record:any)=>{records.push(record);}),now:over.clock??(()=>now)};
 return {deps,records,calls};
}

describe('E01/E33 governed web acquisition',()=>{
 it('refuses to fetch without an authorisation record this module issued',()=>{
  const {deps}=harness();
  const forged={authorisationId:'gfa_x',organizationId:'org_1',requestedBy:'user_req',approvedBy:'user_app',
   targetUrl:'https://example.org/market/2026',host:'example.org',scope:'TEXT_EXCERPT',rightsBasis:'LICENSED_CONTENT',
   permissionReference:'internal:source-rights/license-record',declarationExpiresAt:'2027-01-11T00:00:00.000Z',
   declarationClaimsLegalVerification:false,expiresAt:'2026-12-12T00:10:00.000Z',maxBytes:1024,authorisedAt:now.toISOString()};
  for(const value of [undefined,null,{},forged])
   expect(()=>openGovernedFetchSession(value,deps)).toThrow(/authorisation record/i);
  try{openGovernedFetchSession(forged,deps);}catch(error){expect((error as GovernedFetchRefused).code).toBe('NO_AUTHORISATION');}
 });

 it('refuses a fetch that would not be recorded',()=>{
  const authorisation=authoriseGovernedFetch(input());
  expect(()=>openGovernedFetchSession(authorisation,{record:undefined as any})).toThrow(/record sink/i);
 });

 it('requires a recorded, bounded, internal declaration and a second approver',()=>{
  const codes=(over:Record<string,unknown>)=>{try{authoriseGovernedFetch(input(over));return 'AUTHORISED';}
   catch(error){return (error as GovernedFetchRefused).code;}};
  expect(codes({declaration:undefined})).toBe('DECLARATION_INVALID');
  expect(codes({declaration:{...declaration,collectionPermitted:false}})).toBe('DECLARATION_INVALID');
  expect(codes({declaration:{...declaration,rightsBasis:'BECAUSE_I_SAID_SO'}})).toBe('DECLARATION_INVALID');
  expect(codes({declaration:{...declaration,scope:'FULL_CRAWL'}})).toBe('DECLARATION_INVALID');
  expect(codes({declaration:{...declaration,permissionReference:'verbal-ok'}})).toBe('DECLARATION_INVALID');
  expect(codes({declaration:{...declaration,permissionExpiresAt:'2026-12-11T00:00:00.000Z'}})).toBe('DECLARATION_EXPIRED');
  expect(codes({declaration:{...declaration,permissionExpiresAt:'2029-12-11T00:00:00.000Z'}})).toBe('DECLARATION_INVALID');
  expect(codes({declaration:{...declaration,permissionExpiresAt:'soon'}})).toBe('DECLARATION_INVALID');
  expect(codes({approvedBy:'user_req'})).toBe('SELF_APPROVAL');
  expect(codes({organizationId:'  '})).toBe('DECLARATION_INVALID');
  expect(codes({})).toBe('AUTHORISED');
 });

 it('refuses a private host, a mismatched host and a credential-bearing URL',()=>{
  const codes=(over:Record<string,unknown>)=>{try{authoriseGovernedFetch(input(over));return 'AUTHORISED';}
   catch(error){return (error as GovernedFetchRefused).code;}};
  for(const sourceHost of ['localhost','127.0.0.1','[::1]','intranet','example.local','10.0.0.5'])
   expect(codes({declaration:{...declaration,sourceHost}})).toBe('DECLARATION_INVALID');
  for(const targetUrl of ['http://example.org/market','https://example.org:8443/market','https://user:pass@example.org/market',
   'https://example.org/market#frag','https://other.example.net/market','https://example.org/?access_token=abc',
   'https://example.org/?x=1&signature=deadbeef','not a url'])
   expect(codes({targetUrl})).toBe('URL_NOT_AUTHORISED');
  expect(codes({maxBytes:GOVERNED_FETCH_MAX_BYTES+1})).toBe('URL_NOT_AUTHORISED');
 });

 it('fetches exactly the authorised URL once and records what it fetched and under what authority',async()=>{
  const {deps,records,calls}=harness();
  const authorisation=authoriseGovernedFetch(input());
  const session=openGovernedFetchSession(authorisation,deps);
  const result=await session.fetch();
  expect(calls).toHaveLength(1);
  expect(calls[0]?.url).toBe('https://example.org/market/2026');
  expect(calls[0]?.init).toMatchObject({method:'GET',redirect:'error'});
  expect(Object.keys(calls[0]?.init.headers??{}).map(h=>h.toLowerCase())).toEqual(['accept','cache-control']);
  expect(result.excerpt).toBe('Market size 2026');
  expect(result.sha256).toBe(createHash('sha256').update('<html><script>track()</script><body>Market   size 2026</body></html>').digest('hex'));
  expect(records).toHaveLength(1);
  expect(records[0]).toMatchObject({kind:'GOVERNED_WEB_FETCH',outcome:'FETCHED',refusalCode:null,method:'GET',
   url:'https://example.org/market/2026',host:'example.org',httpStatus:200,contentType:'text/html',
   networkRequests:1,rightsBasis:'LICENSED_CONTENT',scope:'TEXT_EXCERPT',
   permissionReference:'internal:source-rights/license-record',requestedBy:'user_req',approvedBy:'user_app',
   legalRightsVerified:false,declarationIsProof:false,independentlyVerified:false,
   requiresIndependentReview:true,contentQuarantined:true,excerptChars:16});
  expect(records[0].recordId).toBe(result.receipt.record.recordId);
 });

 it('returns no text at all under a metadata-only declaration',async()=>{
  const {deps,records}=harness();
  const session=openGovernedFetchSession(authoriseGovernedFetch(input({declaration:{...declaration,scope:'METADATA_ONLY'}})),deps);
  const result=await session.fetch();
  expect(result.excerpt).toBeNull();
  expect(result.excerptChars).toBe(0);
  expect(records[0]).toMatchObject({scope:'METADATA_ONLY',excerptChars:0,sha256:result.sha256});
 });

 it('permits one request per authorisation and stops after close or expiry',async()=>{
  const {deps}=harness();
  const session=openGovernedFetchSession(authoriseGovernedFetch(input()),deps);
  await session.fetch();
  await expect(session.fetch()).rejects.toThrow(/exactly one request/);
  const closed=openGovernedFetchSession(authoriseGovernedFetch(input()),deps);
  closed.close();
  await expect(closed.fetch()).rejects.toThrow(/closed/i);
  let clock=now;
  const expiring=harness({clock:()=>clock});
  const timed=openGovernedFetchSession(authoriseGovernedFetch(input()),expiring.deps);
  clock=new Date(now.getTime()+11*60000);
  await expect(timed.fetch()).rejects.toThrow(/expired/i);
  expect(expiring.records[0]).toMatchObject({outcome:'REFUSED',refusalCode:'AUTHORISATION_EXPIRED',networkRequests:0,
   startedAt:'2026-12-12T00:11:00.000Z',finishedAt:'2026-12-12T00:11:00.000Z'});
  expect(expiring.calls).toHaveLength(0);
 });

 it('refuses a private resolution before any request and records the refusal',async()=>{
  for(const addresses of [['127.0.0.1'],['93.184.216.34','10.1.2.3'],['::1'],['169.254.169.254'],[]]){
   const {deps,records,calls}=harness({resolveHost:async()=>addresses});
   const session=openGovernedFetchSession(authoriseGovernedFetch(input()),deps);
   await expect(session.fetch()).rejects.toBeInstanceOf(GovernedFetchRefused);
   expect(calls).toHaveLength(0);
   expect(records).toHaveLength(1);
   expect(records[0]).toMatchObject({outcome:'REFUSED',networkRequests:0});
   expect(['PRIVATE_ADDRESS','HOST_NOT_RESOLVABLE']).toContain(records[0].refusalCode);
  }
  const {deps,records}=harness({resolveHost:async()=>{throw Error('dns down');}});
  await expect(openGovernedFetchSession(authoriseGovernedFetch(input()),deps).fetch()).rejects.toThrow(/did not resolve/i);
  expect(records[0]).toMatchObject({refusalCode:'HOST_NOT_RESOLVABLE'});
 });

 it('refuses redirects, non-success statuses, foreign content types and oversized bodies',async()=>{
  const cases:[string,any,RegExp][]=[
   ['REDIRECT_REFUSED',async()=>fakeResponse('ok',{url:'https://elsewhere.example.net/market'}),/redirect/i],
   ['HTTP_STATUS',async()=>fakeResponse('nope',{status:404}),/non-success status/i],
   ['UNSUPPORTED_CONTENT_TYPE',async()=>fakeResponse('\u0000\u0001binary',{contentType:'image/png'}),/content type/i],
   ['RESPONSE_TOO_LARGE',async()=>fakeResponse('x'.repeat(2000),{contentType:'text/plain'}),/byte limit/i]
  ];
  for(const [code,request,message] of cases){
   const {deps,records,calls}=harness({request});
   const session=openGovernedFetchSession(authoriseGovernedFetch(input({maxBytes:1024})),deps);
   await expect(session.fetch()).rejects.toThrow(message);
   expect(calls).toHaveLength(1);
   expect(records[0].refusalCode).toBe(code);
   expect(records[0].networkRequests).toBe(1);
  }
 });

 it('reports an unreachable source as a failed, recorded attempt',async()=>{
  const {deps,records}=harness({request:async()=>{throw Error('ECONNRESET');}});
  await expect(openGovernedFetchSession(authoriseGovernedFetch(input()),deps).fetch()).rejects.toThrow(/did not complete/i);
  expect(records[0]).toMatchObject({outcome:'FAILED',refusalCode:'NETWORK_ERROR',networkRequests:1,sha256:null});
 });

 it('returns nothing when the fetch could not be recorded',async()=>{
  const {deps}=harness({record:async()=>{throw Error('ledger down');}});
  const session=openGovernedFetchSession(authoriseGovernedFetch(input()),deps);
  await expect(session.fetch()).rejects.toThrow(/not recorded/i);
  expect(session.recorded().some(record=>record.outcome==='FETCHED')).toBe(false);
 });

 it('seals the receipt so a consumer can refuse a fabricated one',async()=>{
  const {deps,records}=harness();
  const result=await openGovernedFetchSession(authoriseGovernedFetch(input()),deps).fetch();
  expect(assertGovernedFetchReceipt(result.receipt)).toMatchObject({outcome:'FETCHED',sha256:result.sha256});
  const forged={record:{...records[0]}};
  for(const value of [undefined,null,{},forged,{...result.receipt},records[0]])
   expect(()=>assertGovernedFetchReceipt(value)).toThrow(/authorised path|receipt is required/i);
  expect(Object.isFrozen(result.receipt)).toBe(true);
  expect(Object.isFrozen(records[0])).toBe(true);
 });

 it('classifies addresses rather than trusting the host name',()=>{
  for(const address of ['10.0.0.1','127.0.0.1','169.254.169.254','172.16.4.4','192.168.1.1','100.64.0.1','0.0.0.0','224.0.0.1','::1','::','fd00::1','fe80::1','ff02::1','::ffff:10.0.0.1','2001:db8::1'])
   expect(isPublicAddress(address)).toBe(false);
  for(const address of ['93.184.216.34','8.8.8.8','2606:4700:4700::1111','::ffff:93.184.216.34'])
   expect(isPublicAddress(address)).toBe(true);
 });
});
