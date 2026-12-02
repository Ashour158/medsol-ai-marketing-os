import {describe,expect,it} from 'vitest';
import {connectorState,enableSteps,type LiveConnectorRow} from './live-connectors';
const b=(...codes:LiveConnectorRow['blocks'][number]['code'][])=>codes.map(code=>({code,text:code}));
describe('live connectors view',()=>{
 it('maps the five conditions to Off / Ready / Live',()=>{
  expect(connectorState({allowed:false,blocks:b('DEPLOYMENT_EFFECTS_OFF','OPERATOR_NOT_ENABLED','CREDENTIAL_MISSING','COMPANY_GLOBAL_STOP_ON','COMPANY_NOT_ALLOWED')})).toBe('OFF');
  expect(connectorState({allowed:false,blocks:b('CREDENTIAL_MISSING')})).toBe('OFF');
  expect(connectorState({allowed:false,blocks:b('COMPANY_GLOBAL_STOP_ON','COMPANY_NOT_ALLOWED')})).toBe('READY');
  expect(connectorState({allowed:true,blocks:[]})).toBe('LIVE');
  expect(connectorState({allowed:true,blocks:b('COMPANY_NOT_ALLOWED')})).toBe('READY');
 });
 it('gives operator and company steps',()=>{
  expect(enableSteps({blocks:b('DEPLOYMENT_EFFECTS_OFF','COMPANY_NOT_ALLOWED')})).toHaveLength(2);
  expect(enableSteps({blocks:b('COMPANY_GLOBAL_STOP_ON')})[0]).toMatch(/global stop/);
  expect(enableSteps({blocks:[]})).toEqual([]);
 });
});
