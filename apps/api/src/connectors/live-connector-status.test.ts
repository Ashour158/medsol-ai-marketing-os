import {describe,expect,it} from 'vitest';
import {LIVE_CONNECTORS} from '@medsol/contracts';
import {liveConnectorStatuses} from './live-connector-status.service.js';
const secret='sk_live_ABCDEFGHIJKLMNOPQRSTUV';
describe('live connector status (E16)',()=>{
 it('is blocked by default for every connector',()=>{
  const s=liveConnectorStatuses({},{});
  expect(s.length).toBe(LIVE_CONNECTORS.length);
  for(const c of s){expect(c.allowed).toBe(false);expect(c.credentialConfigured).toBe(false);expect(c.blocks.map(b=>b.code)).toContain('DEPLOYMENT_EFFECTS_OFF');expect(c.blocks.every(b=>b.text.length>0)).toBe(true);}
 });
 it('reports allowed only when all five conditions hold and never leaks the credential',()=>{
  const env={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'analytics.ga4',MARKETING_CONNECTOR_GA4_TOKEN:secret};
  const s=liveConnectorStatuses(env,{'features.killSwitchExternalEffects':false,'integrations.liveConnectors':['analytics.ga4']});
  const ga4=s.find(c=>c.id==='analytics.ga4')!;
  expect(ga4).toMatchObject({allowed:true,blocks:[],credentialConfigured:true,effect:'READ'});
  expect(s.filter(c=>c.allowed).length).toBe(1);
  const out=JSON.stringify(s);expect(out).not.toContain(secret);expect(out).not.toContain('MARKETING_CONNECTOR_');
 });
 it('names the company stop and allow-list separately',()=>{
  const env={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'email.sendgrid',MARKETING_CONNECTOR_SENDGRID_KEY:secret};
  const c=liveConnectorStatuses(env,{}).find(x=>x.id==='email.sendgrid')!;
  expect(c.blocks.map(b=>b.code)).toEqual(['COMPANY_GLOBAL_STOP_ON','COMPANY_NOT_ALLOWED']);
 });
});
