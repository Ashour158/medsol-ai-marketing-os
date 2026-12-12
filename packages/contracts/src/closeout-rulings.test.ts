import {describe,expect,it} from 'vitest';
import {CLOSEOUT_RULINGS,rulingCounts} from './closeout-remaining.js';
import {acceptanceOnlyClause,lastRemainingClause,rulingProblems,unruledIds} from './closeout-rulings.js';
import {TARGET_ENGINES,TARGET_STUDIOS,TARGET_WORKFLOWS} from './blueprint-v2.js';

const register=[...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly {id:string;state:string;blocker?:string}[];

describe('stored close-out rulings',()=>{
 it('holds one ruling per register row and no others',()=>{
  const ids=CLOSEOUT_RULINGS.map(r=>r.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect([...ids].sort()).toEqual(register.map(r=>r.id).sort());
 });

 it('is current: no stale hash, no missing reason, no disagreement with the computed acceptance class',()=>{
  expect(rulingProblems()).toEqual([]);
 });

 it('reports every category in its own number',()=>{
  const counts=rulingCounts();
  expect(counts.ACCEPTANCE+counts.INTERNAL+counts.EXTERNAL+counts.SCOPE_EXCLUDED+counts.UNRULED).toBe(CLOSEOUT_RULINGS.length);
  expect(counts.ACCEPTANCE).toBeGreaterThan(0);
  expect(counts.INTERNAL).toBeGreaterThan(0);
  expect(counts.SCOPE_EXCLUDED).toBe(1);
 });

 it('catches a ruling that the blocker moved out from under',()=>{
  const [first,...rest]=CLOSEOUT_RULINGS;
  const stale={...first!,blockerHash:'00000000'};
  expect(rulingProblems([stale,...rest])).toEqual([expect.stringContaining('stale ruling on '+first!.id)]);
 });

 it('catches a ruled row with no reason, and an acceptance ruling the blocker contradicts',()=>{
  const internal=CLOSEOUT_RULINGS.find(r=>r.ruling==='INTERNAL')!;
  const noReason={...internal,reason:''};
  expect(rulingProblems([noReason,...CLOSEOUT_RULINGS.filter(r=>r.id!==internal.id)])).toEqual([expect.stringContaining('carries no reason')]);
  const acceptance=CLOSEOUT_RULINGS.find(r=>r.ruling==='ACCEPTANCE')!;
  const wrong={...acceptance,id:CLOSEOUT_RULINGS.find(r=>r.ruling==='EXTERNAL')!.id};
  expect(rulingProblems([wrong,...CLOSEOUT_RULINGS.filter(r=>r.id!==wrong.id)]).join(' ')).toContain('ruled ACCEPTANCE but its blocker names other work');
 });

 it('reports an unruled row as unruled rather than as clean',()=>{
  const without=CLOSEOUT_RULINGS.slice(1);
  expect(unruledIds(without)).toEqual([CLOSEOUT_RULINGS[0]!.id]);
 });

 it('reads the last remaining clause whatever label it carries',()=>{
  expect(lastRemainingClause('Delivered X. Remaining: independent acceptance.')).toBe('independent acceptance');
  expect(lastRemainingClause('Delivered X; next step: independent acceptance.')).toBe('independent acceptance');
  expect(acceptanceOnlyClause('Delivered X. Remaining: provider app review and independent acceptance.')).toBe(false);
  expect(acceptanceOnlyClause('Delivered X; next step: qualified independent acceptance.')).toBe(true);
 });
});
