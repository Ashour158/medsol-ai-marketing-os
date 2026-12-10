import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {draftBrandId,sameBrandDraftPin} from './brand-draft-policy.js';
import {Z6_AGENT_HOOKS} from './brand-draft-agent-hooks.js';

it('recognizes an explicit brand and rejects request tenant overrides',()=>{
 expect(draftBrandId({})).toBeNull();
 expect(draftBrandId({brandId:'brand-a'})).toBe('brand-a');
 expect(()=>draftBrandId({brandId:'brand-a',organizationId:'other'})).toThrow('Unexpected organizationId');
 expect(()=>draftBrandId({brandId:['brand-a']})).toThrow('Invalid drafting brand');
});
it('checks every pinned policy component',()=>{
 const pin={brandName:'Example',masterVersion:1,voiceVersion:2,voiceProfileId:'profile-a'};
 expect(sameBrandDraftPin(pin,pin)).toBe(true);
 expect(sameBrandDraftPin({...pin,masterVersion:2},pin)).toBe(false);
 expect(sameBrandDraftPin({...pin,voiceProfileId:'profile-b'},pin)).toBe(false);
 expect(sameBrandDraftPin({...pin,brandName:'Other'},pin)).toBe(false);
 expect(sameBrandDraftPin(null,pin)).toBe(false);
 expect(()=>validateAgentHooks(Z6_AGENT_HOOKS,isPermissionId)).not.toThrow();
 expect(Z6_AGENT_HOOKS.flatMap(hook=>hook.blueprintIds)).toEqual(['WF50','E38']);
});
