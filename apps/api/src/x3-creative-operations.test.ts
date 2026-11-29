import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {X3_AGENT_HOOKS} from './creative-rights-agent-hooks.js';
import {describe,it,expect} from 'vitest';
import {collateralContent,draftPreview,editRecipe,rightsInput,rightsUsable} from './x3-creative-operations.js';
describe('X3 creative draft and rights boundaries',()=>{
 it('produces RTL structured internal preview only',()=>{const p=draftPreview({title:'Flyer',format:'A4',locale:'ar-EG',content:{headline:'Title',body:'Body',bullets:[],footer:'',references:[]}});expect(p).toMatchObject({dir:'rtl',watermark:'DRAFT – NOT APPROVED',renderedFile:false,externalEffectsAuthorized:false});expect(()=>collateralContent({...p.content,script:'bad'})).toThrow();});
 it('validates crop and trim without a render claim',()=>{expect(()=>editRecipe({kind:'PHOTO',preset:'SQUARE',crop:{x:9000,y:0,width:2000,height:100}})).toThrow();expect(editRecipe({kind:'PHOTO',preset:'STORY',backgroundRemoval:true})).toMatchObject({backgroundRemoval:'REQUIRES_ENGINE'});expect(()=>editRecipe({kind:'VIDEO',preset:'STORY',trimStartMs:50,trimEndMs:20})).toThrow();});
 it('fails closed for minors, expiry and rights scope',()=>{const expiresAt=new Date(Date.now()+86400000),input={channels:['EMAIL'],territories:['EG'],expiresAt:expiresAt.toISOString(),evidence:'Reviewed licensing reference',minor:true,guardianEvidence:''};expect(()=>rightsInput(input)).toThrow();const rights=rightsInput({...input,guardianEvidence:'Guardian release evidence'});expect(rightsUsable({status:'GRANTED',expiresAt,rights},'EMAIL','EG')).toBe(true);expect(rightsUsable({status:'GRANTED',expiresAt,rights},'SOCIAL','EG')).toBe(false);expect(rightsUsable({status:'WITHDRAWN',expiresAt,rights},'EMAIL','EG')).toBe(false);});
});

it('validates X3 hook coverage',()=>{expect(validateAgentHooks(X3_AGENT_HOOKS,isPermissionId)).toHaveLength(3);expect([...new Set(X3_AGENT_HOOKS.flatMap(h=>h.blueprintIds))].sort()).toEqual(['E41','E42','E43','WF46','WF48','WF81']);});
