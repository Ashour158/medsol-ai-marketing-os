import {describe,it,expect} from 'vitest';
import {randomBytes} from 'node:crypto';
import {parseCsv,mappedRows,sealFile,openFile,fileDigest,businessCalendar,supportPolicy} from './y2-admin-domain.js';
import {addSlaTime} from './wf69-sla-clock.js';
import {Y2_AGENT_HOOKS} from './admin-data-agent-hooks.js';
import {validateAgentHooks,isPermissionId} from '@medsol/contracts';
describe('Y2 admin data boundaries',()=>{
 it('parses quoted commas and embedded lines',()=>expect(parseCsv('a,b\n"x,y","z\nq"')).toEqual([['a','b'],['x,y','z\nq']]));
 it('rejects malformed CSV and ambiguous mapping',()=>{
  expect(()=>parseCsv('a,b\n"x,y')).toThrow();
  expect(()=>mappedRows('a,b\nx,y',{code:'a',name:'a'},['code','name'])).toThrow();
 });
 it('authenticates encrypted bytes and tenant-bound AAD',()=>{
  const key=randomBytes(32),bytes=Buffer.from('internal fixture'),sealed=sealFile(bytes,key,'tenant-a');
  expect(openFile(sealed,key,'tenant-a',fileDigest(bytes),bytes.length)).toEqual(bytes);
  expect(()=>openFile(sealed,key,'tenant-b',fileDigest(bytes),bytes.length)).toThrow();
 });
 it('honors DST spring forward using actual elapsed working minutes',()=>{
  const c=businessCalendar({timeZone:'America/New_York',windows:[{weekday:0,startMinute:60,endMinute:240}],holidays:[]},'cal',1);
  const policy=supportPolicy('NORMAL',c);
  expect(new Date(addSlaTime(policy,Date.parse('2025-03-09T06:00:00Z'),120*60000)).toISOString()).toBe('2025-03-09T08:00:00.000Z');
 });
 it('validates all Y2 hooks',()=>expect(()=>validateAgentHooks(Y2_AGENT_HOOKS,isPermissionId)).not.toThrow());
});
