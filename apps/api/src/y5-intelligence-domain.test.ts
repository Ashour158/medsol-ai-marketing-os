import {describe,it,expect} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Y5_AGENT_HOOKS} from './intelligence-quality-agent-hooks.js';
import {extractContext,selectedContext,contextAge,trendBaseline,reconcileMetric,conflictFacts,rcaTemplate,loyaltyJournal,
 voiceEditScopeDigest} from './y5-intelligence-domain.js';
describe('Y5 deterministic intelligence',()=>{
 it('extracts provenance without treating unknown fields as facts',()=>{
  const p=extractContext('Company: Example\nCountries: EG, AE\nUnrecognized: fixture\nLanguages: en, ar');
  expect(p.fields.map(f=>f.line)).toEqual([1,2,4]);
  expect(selectedContext(p.fields,[1,2],null)).toMatchObject({companyName:'Example',countries:['EG','AE'],languages:[]});
  expect(p.rejected).toHaveLength(1);
 });
 it('does not accept unknown selected lines',()=>{
  expect(()=>selectedContext(extractContext('Company: Example').fields,[2],null)).toThrow();
 });
 // Close-out Z5
 it('extracts quoted CSV fields without interpreting line breaks as extra records',()=>{
  const preview=extractContext('field,value\r\nCompany,"Example, Ltd"\r\nCountries,"EG, AE"\r\nDescription,"First\nSecond"','CSV');
  expect(preview.fields.map(field=>field.line)).toEqual([2,3,4]);
  expect(selectedContext(preview.fields,[2,3,4],null)).toMatchObject({
   companyName:'Example, Ltd',countries:['EG','AE'],description:'First\nSecond',
  });
  expect(()=>extractContext('name,amount\nExample,20','CSV')).toThrow('field and value columns');
 });
 it('labels insufficient samples and stale sections',()=>{
  const now=new Date('2025-02-01T00:00:00Z');
  expect(trendBaseline([{at:new Date('2025-01-01'),value:2}],now)).toMatchObject({rising:false,seasonality:'Insufficient history'});
  expect(contextAge(new Date('2024-01-01'),now).stale).toBe(true);
 });
 it('uses seven historical samples and explicit missing values',()=>{
  const samples=Array.from({length:9},(_,i)=>({at:new Date(Date.UTC(2025,0,i+1)),value:i===8?100:10+i%2}));
  expect(trendBaseline(samples,new Date('2025-01-10')).rising).toBe(true);
  expect(reconcileMetric(0n,null,0n).status).toBe('MISSING');
  expect(reconcileMetric(0n,0n,0n).status).toBe('MATCH');
  expect(reconcileMetric(10n,15n,1n).status).toBe('DISCREPANCY');
 });
 it('requires human review even with a preferred authority',()=>{
  const rows=conflictFacts([{id:'approved',authority:3,content:'Market: EG'},{id:'observation',authority:1,content:'Market: AE'}]);
  expect(rows[0]).toMatchObject({proposedSourceId:'approved',reviewRequired:true,externalEffectsAuthorized:false});
 });
 it('pins voice review to the exact edit and evidence revision',()=>{
  const pair={id:'example',draftId:'draft',draftVersion:2,beforeContent:{body:'Before'},afterContent:{body:'After',title:'Title'}};
  const digest=voiceEditScopeDigest(pair,1);
  expect(voiceEditScopeDigest({...pair,afterContent:{title:'Title',body:'After'}},1)).toBe(digest);
  expect(voiceEditScopeDigest({...pair,draftVersion:3},1)).not.toBe(digest);
  expect(voiceEditScopeDigest({...pair,afterContent:{...pair.afterContent,body:'Changed'}},1)).not.toBe(digest);
  expect(voiceEditScopeDigest(pair,2)).not.toBe(digest);
 });
 it('checks RCA shape and balances fictional double entry',()=>{
  expect(()=>rcaTemplate('FIVE_WHYS',['one'])).toThrow();
  expect(rcaTemplate('FIVE_WHYS',['one','two','three','four','five'])).toHaveLength(5);
  const j=loyaltyJournal([{approvalId:'a',kind:'EARN',points:100},{approvalId:'b',kind:'REDEEM',points:40}]);
  expect(j.debits).toBe(j.credits);
  expect(j.outstandingPoints).toBe(60);
  expect(j.financialLiabilityCreated).toBe(false);
 });
 it('validates advisory hooks',()=>{
  expect(validateAgentHooks(Y5_AGENT_HOOKS,isPermissionId)).toHaveLength(7);
  expect([...new Set(Y5_AGENT_HOOKS.flatMap(h=>h.blueprintIds))].sort()).toEqual(['E01','E44','WF26','WF44','WF50','WF63','WF64','WF66','WF84']);
 });
});
