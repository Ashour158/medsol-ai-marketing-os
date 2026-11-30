import {expect,it} from 'vitest';
import {pinCalendarObservances} from './market-sla-calendar.js';

it('pins exact national dates only for the calendar market while retaining manually approved dates',()=>{
 const calendar={id:'local',version:1,timeZone:'UTC',market:'EG',includeMarketObservances:true,
  windows:[{weekday:1,startMinute:0,endMinute:1440}],holidays:['2026-07-21']};
 const pinned=pinCalendarObservances(calendar,new Date('2026-07-20T12:00:00.000Z'));
 expect(pinned.holidays).toEqual(expect.arrayContaining(['2026-07-21','2026-07-23']));
 expect(pinned.holidays).not.toContain('2026-09-23');
 expect(calendar.holidays).toEqual(['2026-07-21']);
});
