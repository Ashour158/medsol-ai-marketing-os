import {describe,it,expect} from 'vitest';
import {contentDirection,parseClaims,availableRights,lifecycleActions} from './content-lifecycle';
describe('Y1 content form helpers',()=>{
 it('chooses RTL for supported Arabic locales',()=>expect(contentDirection('ar-EG')).toBe('rtl'));
 it('preserves missing claim evidence explicitly',()=>expect(parseClaims('Claim one|ref1\nClaim two')).toEqual([
  {text:'Claim one',claimRefId:'ref1'},{text:'Claim two',claimRefId:null}]));
 it('filters rights by the exact source reference',()=>expect(availableRights([{sourceRef:'A'},{sourceRef:'B'}],'B')).toEqual([{sourceRef:'B'}]));
 it('offers regional decisions only to an independent reviewer for the current source',()=>{
  const pending={localization:true,status:'IN_REVIEW',sourceCurrent:true,maker:false,
   canEdit:true,canApprove:true,translationReviewerId:'translation-reviewer',actorId:'regional-reviewer'};
  expect(lifecycleActions(pending)).toContain('DECIDE');
  expect(lifecycleActions({...pending,actorId:'translation-reviewer'})).not.toContain('DECIDE');
  expect(lifecycleActions({...pending,sourceCurrent:false})).not.toContain('DECIDE');
 });
});
