import {describe,expect,it} from 'vitest';
import {CLOSEOUT_REMAINING,EXTERNAL_DECISIONS} from './closeout-remaining.js';
import {TARGET_ENGINES,TARGET_STUDIOS,TARGET_WORKFLOWS} from './blueprint-v2.js';

/** Close-out Z8: every PARTIAL registry item carries exactly one honest classification of what remains. */
const partial=([...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly {id:string;state:string}[]).filter(x=>x.state==='PARTIAL'||x.state==='BUILT_AWAITING_ACCEPTANCE').map(x=>x.id);

describe('Close-out Z8 remaining-work classification',()=>{
 it('classifies every PARTIAL item exactly once and nothing else',()=>{
  const ids=CLOSEOUT_REMAINING.map(r=>r.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect([...ids].sort()).toEqual([...new Set(partial)].sort());
 });
 it('uses only declared external decisions, with short internal descriptions',()=>{
  for(const r of CLOSEOUT_REMAINING){
   for(const e of r.external)expect(Object.keys(EXTERNAL_DECISIONS)).toContain(e);
   if(r.internal!==null)expect(r.internal.length).toBeGreaterThan(5);
  }
 });
 it('reports the honest totals (update deliberately when work lands)',()=>{
  const internal=CLOSEOUT_REMAINING.filter(r=>r.internal!==null).length;
  const externalOnly=CLOSEOUT_REMAINING.filter(r=>r.internal===null&&r.external.length).length;
  const acceptanceOnly=CLOSEOUT_REMAINING.filter(r=>r.internal===null&&!r.external.length).length;
  expect({internal,externalOnly,acceptanceOnly,total:CLOSEOUT_REMAINING.length}).toEqual({internal:0,externalOnly:109,acceptanceOnly:58,total:167});
 });
});
