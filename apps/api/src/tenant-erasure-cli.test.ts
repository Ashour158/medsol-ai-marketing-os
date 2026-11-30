import {describe,expect,it} from 'vitest';
import {parseErasureArgs} from './tenant-erasure-cli.js';
describe('tenant erasure command',()=>{
 it('is a dry run unless --execute is given and needs org, request and operator',()=>{
  expect(parseErasureArgs(['--org','t1','--request','r1','--operator','Ops On-call'])).toEqual({organizationId:'t1',requestId:'r1',operator:'Ops On-call',execute:false,exportAcknowledged:false});
  expect(parseErasureArgs(['--org','t1','--request','r1','--operator','x y z','--execute','--export-acknowledged'])).toMatchObject({execute:true,exportAcknowledged:true});
  expect(()=>parseErasureArgs(['--org','t1'])).toThrow(/Usage/);
 });
});
