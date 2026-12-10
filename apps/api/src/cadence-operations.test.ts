import {describe,expect,it} from 'vitest';
import {OPERATIONS_HOOKS,OPERATIONS_SECTIONS,budgetLevel,daysUntil,expiryLabel} from './cadence-operations.js';
import {CADENCE_SECTIONS} from './agent-cadence.js';
import {ALL_AGENT_HOOKS} from './agent-wiring.js';
import {NOTIFICATION_EVENT_TYPES} from '@medsol/contracts';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

describe('Close-out K8 operations cadence',()=>{
 it('alerts at 90 % of plan and when over plan, from committed or forecast spend',()=>{
  expect(budgetLevel(100_00,50_00,40_00)).toBe('OK');
  expect(budgetLevel(100_00,90_00,10_00)).toBe('WARNING');
  expect(budgetLevel(100_00,20_00,95_00)).toBe('WARNING');
  expect(budgetLevel(100_00,101_00,0)).toBe('CRITICAL');
  expect(budgetLevel(0,0,0)).toBe('OK');
  expect(budgetLevel(0,1,0)).toBe('CRITICAL');
 });
 it('labels expiry in whole days and says when it has passed',()=>{
  const now=new Date('2026-11-29T12:00:00Z');
  expect(daysUntil(new Date('2026-12-01T12:00:00Z'),now)).toBe(2);
  expect(expiryLabel(new Date('2026-11-30T12:00:00Z'),now)).toBe('expires in 1 day (2026-11-30)');
  expect(expiryLabel(new Date('2026-11-29T12:00:00Z'),now)).toBe('expires today');
  expect(expiryLabel(new Date('2026-11-20T00:00:00Z'),now)).toBe('expired 2026-11-20');
 });
 it('owns every signal through a registered advisory hook and a registered notification type',()=>{
  const hookIds=new Set(ALL_AGENT_HOOKS.map(h=>h.id));
  for(const id of Object.values(OPERATIONS_HOOKS))expect(hookIds.has(id),id).toBe(true);
  const src=readFileSync(resolve(process.cwd(),'src/cadence-operations.ts'),'utf8');
  const types=[...src.matchAll(/type:'([a-z_.]+)'/g)].map(m=>m[1]!);
  expect(types.length).toBeGreaterThan(5);
  const known=new Set(NOTIFICATION_EVENT_TYPES.map(t=>t.type));
  for(const t of types)expect(known.has(t),t).toBe(true);
  for(const id of Object.keys(OPERATIONS_SECTIONS))expect(CADENCE_SECTIONS).toHaveProperty(id);
 });
});
