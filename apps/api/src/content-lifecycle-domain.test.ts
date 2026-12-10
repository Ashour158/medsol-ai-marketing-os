import {describe,it,expect} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Y1_AGENT_HOOKS} from './content-lifecycle-agent-hooks.js';
import {contrast,contentQuality,derivativeContent,evergreenProposal,slotDefinitions,templateFit,populateTemplate} from './content-lifecycle-domain.js';
const spec={format:'SQUARE',title:'Source title',body:'Source copy',accent:'#114488'};
describe('Y1 pure content lifecycle',()=>{
 it('keeps unavailable rights and stale source separate from freshness',()=>{
  const now=new Date('2020-01-01');
  expect(evergreenProposal('APPROVED',true,true,new Date('2020-02-01'),now)).toBe('KEEP');
  expect(evergreenProposal('APPROVED',true,true,now,now)).toBe('REFRESH');
  expect(evergreenProposal('APPROVED',true,false,now,now)).toBe('RETIRE');
 });
 it('flags direction, factual and glossary gaps without certifying compliance',()=>{
  const copy=derivativeContent({headline:'Cheap',body:'A claim.',cta:'',direction:'ltr',altText:'',
   foreground:'#eeeeee',background:'#ffffff',claims:[{text:'A claim',claimRefId:null}],sections:{},links:[]});
  expect(contentQuality(copy,'Source','ar-EG',[],['cheap'],[])).toMatchObject({
   certifiesCompliance:false,directionMatches:false,contrastPass:false,altTextPresent:false,
   missingClaimReferences:['A claim'],bannedTerms:['cheap']});
  expect(contrast('#000000','#ffffff')).toBe(21);
 });
 it('rejects nonexistent layers, scripts and incompatible layouts',()=>{
  expect(()=>slotDefinitions([{layer:'image',type:'IMAGE',maxLength:20}])).toThrow();
  const slots=[{layer:'headline',type:'TEXT',maxLength:30}];
  expect(templateFit(spec,slots,['SQUARE'],['en-EG']).fixtureRenderPassed).toBe(true);
  expect(()=>populateTemplate(spec,slots,['SQUARE'],['en-EG'],
   {format:'SQUARE',locale:'en-EG',values:{headline:'<script>'}})).toThrow();
  expect(populateTemplate(spec,slots,['SQUARE'],['en-EG'],
   {format:'SQUARE',locale:'en-EG',values:{headline:'New draft'}}).spec.title).toBe('New draft');
 });
 it('wires every delivered ID through validated hooks',()=>{
  expect(validateAgentHooks(Y1_AGENT_HOOKS,isPermissionId)).toHaveLength(4);
  expect([...new Set(Y1_AGENT_HOOKS.flatMap(h=>h.blueprintIds))].sort()).toEqual(['E10','E12','E13','WF60','WF67','WF82']);
 });
});
