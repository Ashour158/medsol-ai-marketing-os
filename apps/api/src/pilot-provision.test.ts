import {describe,expect,it} from 'vitest';
import {validatePilotConfig,entraSubjectFor} from './pilot-provision.js';
import {entraSubject} from './entra-identity.js';
const tid='11111111-2222-4333-8444-555555555555',oid='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const good=()=>({entraTenantId:tid,organizations:[{id:'medsol',name:'Medsol',aiMonthlyBudgetUsd:50,users:[{email:'Admin@Medsol.com',name:'Admin',role:'ADMIN',entraObjectId:oid}]}]});
describe('K4 pilot provisioning config',()=>{
 it('accepts a valid config and derives the exact subject the API verifies',()=>{
  expect(validatePilotConfig(good()).organizations[0]!.id).toBe('medsol');
  expect(entraSubjectFor(tid,oid)).toBe(entraSubject({tid,oid},tid));
 });
 it('rejects unsafe or incomplete configs with every reason listed',()=>{
  const bad=good();bad.entraTenantId='nope';bad.organizations[0]!.id='Bad Id';bad.organizations[0]!.aiMonthlyBudgetUsd=-1;
  (bad.organizations[0]!.users[0] as {role:string}).role='SUPER_ADMIN';
  const msg=(()=>{try{validatePilotConfig(bad);return'';}catch(e){return (e as Error).message;}})();
  for(const part of ['entraTenantId','id must be','aiMonthlyBudgetUsd','role must be','needs at least one ADMIN'])expect(msg).toContain(part);
  const dup=good();dup.organizations[0]!.users.push({...dup.organizations[0]!.users[0]!,role:'VIEWER'});
  expect(()=>validatePilotConfig(dup)).toThrow('duplicated');
  expect(()=>validatePilotConfig({entraTenantId:tid,organizations:[]})).toThrow('1–20');
 });
});
