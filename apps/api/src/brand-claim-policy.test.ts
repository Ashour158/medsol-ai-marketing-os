import {describe,expect,it} from 'vitest';
import {enforceBrandClaimPolicy} from './brand-claim-policy.js';

const row=(rules:unknown)=>({id:'p1',kind:'BRAND_POLICY',scopeKey:'b1',version:2,status:'APPROVED',digest:'d',submittedBy:'u',approvalId:null,decidedBy:'r',
 decidedAt:new Date(),createdAt:new Date(),content:{sourceReference:'internal:policy/v2',rules}});
const tx=(rules:unknown|null)=>({governedProfile:{findFirst:async()=>rules===null?null:row(rules)},claimReference:{findMany:async()=>[]}}) as never;
const rules={voice:'Verified',primaryColor:'#004488',prohibitedClaims:['guaranteed cure','no false positives'],requiredDisclaimers:[]};

describe('G1-004 brand claim policy on copy',()=>{
 it('refuses copy that makes a prohibited claim and names the claim',async()=>{
  await expect(enforceBrandClaimPolicy(tx(rules),'o','b1',{headline:'A GUARANTEED CURE starts here',body:'x'}))
   .rejects.toThrow(/prohibits the claim "guaranteed cure"/);
  await expect(enforceBrandClaimPolicy(tx(rules),'o','b1',{headline:'Screening',body:'We promise no false positives.'}))
   .rejects.toThrow(/no false positives/);
 });
 it('lets clean copy through and does nothing when the brand has no approved policy',async()=>{
  await expect(enforceBrandClaimPolicy(tx(rules),'o','b1',{headline:'Early screening',body:'Ask your doctor.'})).resolves.toMatchObject({id:'p1',version:2});
  await expect(enforceBrandClaimPolicy(tx(null),'o','b1',{headline:'A guaranteed cure',body:'x'})).resolves.toBeNull();
 });
 it('requires a disclaimer the policy lists',async()=>{
  const r={...rules,prohibitedClaims:[],requiredDisclaimers:['Results vary']};
  await expect(enforceBrandClaimPolicy(tx(r),'o','b1',{headline:'Screening',body:'Book now'})).rejects.toThrow(/requires a disclaimer/);
  await expect(enforceBrandClaimPolicy(tx(r),'o','b1',{headline:'Screening',body:'Book now. Results vary.'})).resolves.toMatchObject({id:'p1'});
 });
});
