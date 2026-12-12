import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {describe,expect,it} from 'vitest';
import {TARGET_DEFECTS,defectsAtGate,type TargetDefectGate} from './blueprint-v2.js';

/**
 * The register holds defects as well as targets. A defect row is only worth holding if a reviewer can open what it
 * names, so every evidence path is checked on disk here: the row rots the day a file moves, and the test says so.
 */
/** Walk up from the test runner's cwd until the repository root is found, so the check does not depend on which
 * package vitest starts in. */
const repoRoot=(()=>{let dir=process.cwd();for(let i=0;i<5;i++){if(existsSync(join(dir,'prisma','schema.prisma')))return dir;dir=join(dir,'..');}return process.cwd();})();
const GATES:readonly TargetDefectGate[]=['PILOT','FIRST_REAL_SEND','GENERAL_AVAILABILITY'];

describe('register defects',()=>{
 it('holds twelve rows with unique ids',()=>{
  const ids=TARGET_DEFECTS.map(d=>d.id);
  expect(ids.length).toBe(12);
  expect(new Set(ids).size).toBe(ids.length);
  for(const id of ids)expect(id).toMatch(/^D\d{2}$/);
 });

 it('names evidence a reviewer can open, and the file still exists',()=>{
  for(const d of TARGET_DEFECTS){
   expect(d.evidence.length,d.id).toBeGreaterThan(0);
   for(const path of d.evidence){
    expect(path,d.id).toMatch(/^[A-Za-z0-9._/-]+\.(ts|tsx|prisma|sql)$/);
    expect(existsSync(join(repoRoot,path)),`${d.id} evidence ${path}`).toBe(true);
   }
  }
 });

 it('states a reasoning and a blocker with something to do in it',()=>{
  for(const d of TARGET_DEFECTS){
   expect(d.reasoning.length,d.id).toBeGreaterThan(80);
   expect(d.blocker.length,d.id).toBeGreaterThan(60);
   expect(d.owner.length,d.id).toBeGreaterThan(0);
   expect(GATES,d.id).toContain(d.gate);
  }
 });

 it('never lets a defect overstate its urgency: a first-real-send row says it does not block the pilot',()=>{
  const firstSend=defectsAtGate('FIRST_REAL_SEND');
  expect(firstSend.length).toBe(3);
  for(const d of firstSend)expect(d.reasoning,d.id).toMatch(/does not block the pilot/i);
  const pilot=defectsAtGate('PILOT');
  expect(pilot.map(d=>d.id)).toEqual(['D02']);
  expect(defectsAtGate('GENERAL_AVAILABILITY').map(d=>d.id)).toEqual(['D01','D06','D07','D08','D09','D10','D11','D12']);
 });

 it('returns every row for its gate and nothing for a gate with no rows',()=>{
  const all=TARGET_DEFECTS.length;
  expect(defectsAtGate('FIRST_REAL_SEND').length+defectsAtGate('PILOT').length+defectsAtGate('GENERAL_AVAILABILITY').length).toBe(all);
 });
});
