import {describe,expect,it} from 'vitest';
import {
 SOURCE_AUTHORITY_REVIEW,assertVerifiedSource,canonicalSourceJson,parsePinnedSourceAuthority,parseSourceAuthorityScope,
 pinSourceAuthority,readSourceAuthorityScope,sourceAuthorityDigest,sourceAuthorityReasonText,sourceAuthorityState,
 sourceFamilyOf,validateSourceAuthorityRequest,validateSourceAuthorityWithdrawal,type SourceAuthorityRecord,
} from './source-authority.js';

const NOW=new Date('2026-12-12T00:00:00.000Z');
const VALID_UNTIL='2027-06-01T00:00:00.000Z';
const DIGEST='sha256:'+'a'.repeat(64);
const request={label:'Google Ads account 123-456-7890',statement:'Paid search spend for the pilot brands is reported from this account',
 evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'ads-account-settings-export-2026-12',digest:DIGEST}],
 covers:['spend','impressions','clicks'],validUntil:VALID_UNTIL};
const scope=(sourceId='provider:google-ads',requestedBy='maker')=>validateSourceAuthorityRequest(sourceId,request,requestedBy,NOW);
const record=(over:Partial<SourceAuthorityRecord>&{scope?:unknown}={}):SourceAuthorityRecord=>{
 const pinned=over.scope??scope();
 return{id:'approval-1',objectType:SOURCE_AUTHORITY_REVIEW,objectId:'provider:google-ads',requestedBy:'maker',
  scope:pinned,scopeDigest:sourceAuthorityDigest(pinned as never),decision:'APPROVED',decidedBy:'verifier',
  decidedAt:new Date('2026-12-12T00:00:00.000Z'),...over};
};

describe('E09/E20 source authority record',()=>{
 it('pins a provider or finance request to its evidence and a bounded validity window',()=>{
  const pinned=scope();
  expect(pinned).toMatchObject({policy:'SOURCE_AUTHORITY_V1',sourceId:'provider:google-ads',family:'PROVIDER',
   covers:['spend','impressions','clicks'],validUntil:VALID_UNTIL,revoked:false,requestedBy:'maker'});
  expect(sourceFamilyOf('finance:erp-ledger')).toBe('FINANCE');
  expect(validateSourceAuthorityRequest('finance:erp-ledger',{...request,label:'ERP ledger'},'maker',NOW).family).toBe('FINANCE');
 });
 it('refuses unbounded, undated, credential-bearing or out-of-window requests',()=>{
  const bad=(body:unknown)=>expect(()=>validateSourceAuthorityRequest('provider:google-ads',body,'maker',NOW)).toThrow();
  bad({...request,validUntil:'2026-12-11T00:00:00.000Z'}); // already expired
  bad({...request,validUntil:'2028-01-01T00:00:00.000Z'}); // longer than a year
  bad({...request,validUntil:'2027-06-01'}); // not a canonical instant
  bad({...request,evidence:[]}); // no evidence
  bad({...request,evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'https://admin:hunter2@ads.example.test/report',digest:DIGEST}]});
  bad({...request,evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'doc',digest:'sha256:nothex'}]});
  bad({...request,evidence:[{type:'SCREENSHOT',reference:'doc',digest:DIGEST}]});
  bad({...request,covers:['spend','spend']});
  bad({...request,covers:[]});
  bad({...request,apiKey:'sk-live-123'});
  expect(()=>validateSourceAuthorityRequest('google-ads',request,'maker',NOW)).toThrow(/provider:/);
  expect(()=>validateSourceAuthorityRequest('provider:Google Ads',request,'maker',NOW)).toThrow(/provider:/);
 });
 it('keeps the digest stable across JSONB key order and refuses a record that no longer matches it',()=>{
  const pinned=scope();
  const reordered={requestedBy:pinned.requestedBy,revoked:pinned.revoked,validUntil:pinned.validUntil,covers:pinned.covers,
   evidence:pinned.evidence,statement:pinned.statement,label:pinned.label,family:pinned.family,sourceId:pinned.sourceId,policy:pinned.policy};
  expect(canonicalSourceJson(reordered)).toBe(canonicalSourceJson(pinned));
  expect(sourceAuthorityDigest(reordered as never)).toBe(sourceAuthorityDigest(pinned));
  expect(readSourceAuthorityScope(record())).toMatchObject({sourceId:'provider:google-ads'});
  // The scope was edited after approval: its digest no longer describes what the verifier read.
  expect(readSourceAuthorityScope(record({scope:{...pinned,validUntil:'2030-01-01T00:00:00.000Z'},scopeDigest:sourceAuthorityDigest(pinned)}))).toBeNull();
  expect(readSourceAuthorityScope(record({requestedBy:'someone-else'}))).toBeNull();
  expect(readSourceAuthorityScope(record({objectId:'provider:meta-ads'}))).toBeNull();
 });
 it('reads one state per source and names the reason when it is not verified',()=>{
  const missing=sourceAuthorityState([],'provider:google-ads',NOW);
  expect(missing).toMatchObject({verified:false,reason:'NOT_RECORDED',sourceId:'provider:google-ads'});
  expect(()=>assertVerifiedSource(missing,'analytics')).toThrow(/not a verified source for analytics: no verification record exists/);

  const pending=sourceAuthorityState([record({decision:'PENDING',decidedBy:null,decidedAt:null})],'provider:google-ads',NOW);
  expect(pending).toMatchObject({verified:false,reason:'AWAITING_REVIEW'});
  expect(()=>assertVerifiedSource(pending,'analytics')).toThrow(/awaiting an independent decision/);

  const rejected=sourceAuthorityState([record({decision:'REJECTED'})],'provider:google-ads',NOW);
  expect(rejected.reason).toBe('REJECTED');

  const verified=sourceAuthorityState([record()],'provider:google-ads',NOW);
  expect(verified).toMatchObject({verified:true,reason:'VERIFIED',verifiedBy:'verifier',
   verifiedAt:'2026-12-12T00:00:00.000Z',covers:['spend','impressions','clicks'],
   evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'ads-account-settings-export-2026-12',digest:DIGEST}]});
  expect(assertVerifiedSource(verified,'analytics').sourceId).toBe('provider:google-ads');
 });
 it('fails closed on expiry, withdrawal and a tampered scope',()=>{
  const expired=sourceAuthorityState([record()],'provider:google-ads',new Date('2027-06-02T00:00:00.000Z'));
  expect(expired).toMatchObject({verified:false,reason:'EXPIRED'});
  expect(sourceAuthorityReasonText(expired.reason)).toBe('the authority has expired');
  const withdrawal=validateSourceAuthorityWithdrawal('provider:google-ads',{label:request.label,statement:'The account stopped reporting spend in January'},'maker');
  const withdrawn=sourceAuthorityState([record({scope:withdrawal})],'provider:google-ads',NOW);
  expect(withdrawn).toMatchObject({verified:false,reason:'WITHDRAWN'});
  const tampered=sourceAuthorityState([record({scopeDigest:'sha256:'+'b'.repeat(64)})],'provider:google-ads',NOW);
  expect(tampered).toMatchObject({verified:false,reason:'RECORD_MISMATCH'});
  expect(()=>assertVerifiedSource(tampered,'analytics')).toThrow(/does not match the evidence/);
 });
 it('keeps the standing verification when a withdrawal is refused',()=>{
  const withdrawal=validateSourceAuthorityWithdrawal('provider:google-ads',{label:request.label,statement:'The account stopped reporting spend in January'},'maker');
  const refused=record({id:'approval-2',scope:withdrawal,decision:'REJECTED',decidedBy:'verifier'});
  const standing=sourceAuthorityState([refused,record()],'provider:google-ads',NOW);
  expect(standing).toMatchObject({verified:true,reason:'VERIFIED',reviewId:'approval-1',verifiedBy:'verifier'});
  // A refused verification, by contrast, leaves the source unverified.
  expect(sourceAuthorityState([record({id:'approval-3',decision:'REJECTED'}),record()],'provider:google-ads',NOW))
   .toMatchObject({verified:false,reason:'REJECTED',reviewId:'approval-3'});
 });
 it('pins the exact authority a downstream record relied on',()=>{
  const pinned=pinSourceAuthority(sourceAuthorityState([record()],'provider:google-ads',NOW));
  expect(parsePinnedSourceAuthority(pinned)).toMatchObject({sourceId:'provider:google-ads',verified:true,reason:'VERIFIED',
   verifiedBy:'verifier',evidence:[{digest:DIGEST}],covers:['spend','impressions','clicks']});
  expect(parsePinnedSourceAuthority({...pinned,verified:true,reason:'NOT_RECORDED'})).toBeNull();
  expect(parsePinnedSourceAuthority({...pinned,verified:false})).toBeNull();
  expect(parsePinnedSourceAuthority({...pinned,family:'FINANCE'})).toBeNull();
  expect(parsePinnedSourceAuthority({...pinned,apiKey:'sk-live-123'})).toBeNull();
 });
 it('parses only the stored shape it wrote',()=>{
  expect(parseSourceAuthorityScope(scope())).toMatchObject({policy:'SOURCE_AUTHORITY_V1'});
  expect(parseSourceAuthorityScope({...scope(),policy:'SOURCE_AUTHORITY_V0'})).toBeNull();
  expect(parseSourceAuthorityScope({...scope(),validUntil:null})).toBeNull();
  expect(parseSourceAuthorityScope({...scope(),family:'FINANCE'})).toBeNull();
 });
});
