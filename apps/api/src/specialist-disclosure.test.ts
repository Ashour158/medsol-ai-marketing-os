import {describe,it,expect} from 'vitest';
import {disclosureInput,disclosureApprovalId,disclosureClaimId,disclosureOutcomeId,disclosureOutcome} from './specialist-disclosure.js';
const outputReviewId='specialist-output-'+'a'.repeat(64),digest='sha256:'+'b'.repeat(64);
const base={action:'PREVIEW',fixtureOnly:true,outputReviewId,providerKey:'OPENAI',scenario:'SUCCESS'};
describe('offline disclosure policy',()=>{
 it('requires exact fixture commands and recognized provider/scenario',()=>{
  expect(disclosureInput(base)).toMatchObject({action:'PREVIEW',outputReviewId,providerKey:'OPENAI',scenario:'SUCCESS'});
  expect(disclosureInput({...base,action:'REQUEST',expectedDigest:digest})).toMatchObject({action:'REQUEST',expectedDigest:digest});
  for(const raw of [{...base,fixtureOnly:false},{...base,providerKey:'custom'},{...base,scenario:'LIVE'},{...base,externalDisclosureAuthorized:true},{...base,action:'REQUEST'},{...base,action:'REQUEST',expectedDigest:'forged'}])expect(()=>disclosureInput(raw)).toThrow();
 });
 it('binds tenant, output, provider, scenario and unique immutable command identities',()=>{
  const id=disclosureApprovalId('tenant-a',outputReviewId,'OPENAI','SUCCESS');
  expect(id).not.toBe(disclosureApprovalId('tenant-b',outputReviewId,'OPENAI','SUCCESS'));
  expect(id).not.toBe(disclosureApprovalId('tenant-a',outputReviewId,'LOCAL','SUCCESS'));
  expect(id).not.toBe(disclosureApprovalId('tenant-a',outputReviewId,'OPENAI','INTERRUPTED_AFTER_CLAIM'));
  expect(disclosureClaimId(id)).not.toBe(disclosureOutcomeId(id));
  expect(disclosureInput({action:'RECOVER',approvalId:id,fixtureOnly:true})).toMatchObject({action:'RECOVER',approvalId:id});
 });
 it('keeps outcome nonbillable and refuses completion of interrupted fixture',()=>{
  const claim={schema:'medsol.specialist-call-claim.v1',approvalId:disclosureApprovalId('tenant-a',outputReviewId,'OPENAI','SUCCESS'),scopeDigest:digest,requestDigest:digest,providerKey:'OPENAI' as const,scenario:'SUCCESS' as const,usageId:'usage-fixture',reserveMicros:1000,fixtureOnly:true,externalDisclosureAuthorized:false,externalEffectsAuthorized:false};
  expect(disclosureOutcome(claim,'COMPLETED',digest)).toMatchObject({status:'COMPLETED',providerRequestsMade:0,realModelInvocations:0,actualCostMicros:0,invoiceVerified:false,externalDisclosureAuthorized:false});
  expect(()=>disclosureOutcome({...claim,scenario:'INTERRUPTED_AFTER_CLAIM'},'COMPLETED',digest)).toThrow();
  expect(disclosureOutcome({...claim,scenario:'INTERRUPTED_AFTER_CLAIM'},'RECOVERED_NO_CALL',null)).toMatchObject({status:'RECOVERED_NO_CALL',draftDigest:null,actualCostMicros:0});
  expect(()=>disclosureOutcome(claim,'RECOVERED_NO_CALL',digest)).toThrow();
 });
});
