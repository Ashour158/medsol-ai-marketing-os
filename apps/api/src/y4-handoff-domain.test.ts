import {describe,expect,it} from 'vitest';
import {checklist,relativeDue,acceptanceStatus,mayConvert} from './y4-handoff-domain.js';
describe('Y4 handoff domain',()=>{
 it('adds mandatory disclosure work for regulated packs',()=>expect(checklist('EVENT','BOOTH',true)).toHaveLength(4));
 it('rejects an incompatible template',()=>expect(()=>checklist('STOCK','WEBINAR',false)).toThrow());
 it('calculates relative UTC deadlines',()=>expect(relativeDue(new Date('2026-12-15T12:00:00Z'),-2)).toBe('2026-12-13T12:00:00.000Z'));
 it('rejects unconsented or unconfirmed attendees',()=>expect(mayConvert({consent:false,consentAt:null,status:'CHECKED_IN'})).toBe(false));
 it('requires finished tasks for delivery',()=>expect(()=>acceptanceStatus('DELIVERED',1,0)).toThrow());
 it('requires deviation evidence',()=>expect(()=>acceptanceStatus('DEVIATION',0,0)).toThrow());
});
