import {expect,it} from 'vitest';
import {actionDate,recordStatus} from './content-reuse';
import {evidenceReview,recordedDay} from './finance-evidence';
import {marketPriority} from './product-portfolio';

it('keeps the first distinct market as primary',()=>{
 expect(marketPriority('EG gb, eg')).toEqual([{market:'EG',priority:'PRIMARY'},{market:'GB',priority:'SECONDARY'}]);
});

it('builds versioned evidence decisions and canonical dates',()=>{
 expect(evidenceReview({id:'claim',version:3},'APPROVED','Reviewed')).toMatchObject({action:'DECIDE',expectedVersion:3,decision:'APPROVED'});
 expect(recordedDay('2025-01-01')).toBe('2025-01-01T00:00:00.000Z');
 expect(actionDate('2025-01-01T11:30:00Z')).toBe('2025-01-01T11:30:00.000Z');
 expect(recordStatus('SOURCE_HOLD')).toBe('source hold');
});
