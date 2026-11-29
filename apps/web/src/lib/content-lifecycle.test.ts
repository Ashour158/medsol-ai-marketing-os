import {describe,it,expect} from 'vitest';
import {contentDirection,parseClaims,availableRights} from './content-lifecycle';
describe('Y1 content form helpers',()=>{
 it('chooses RTL for supported Arabic locales',()=>expect(contentDirection('ar-EG')).toBe('rtl'));
 it('preserves missing claim evidence explicitly',()=>expect(parseClaims('Claim one|ref1\nClaim two')).toEqual([
  {text:'Claim one',claimRefId:'ref1'},{text:'Claim two',claimRefId:null}]));
 it('filters rights by the exact source reference',()=>expect(availableRights([{sourceRef:'A'},{sourceRef:'B'}],'B')).toEqual([{sourceRef:'B'}]));
});
