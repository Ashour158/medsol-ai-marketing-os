import {describe,expect,it} from 'vitest';
import {liveConnectorDecision,LIVE_CONNECTORS} from '@medsol/contracts';
import {connectorRequest,ConnectorBlockedError,type HttpTransport} from './live-connector-transport.js';

const env={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'analytics.ga4',MARKETING_CONNECTOR_GA4_TOKEN:'x'.repeat(24)};
const company={'features.killSwitchExternalEffects':false,'integrations.liveConnectors':['analytics.ga4']};
const fake=(calls:URL[]):HttpTransport=>async(u)=>{calls.push(u);return new Response('{"rows":[]}',{status:200});};

describe('E16 live connector gate',()=>{
 it('blocks every connector by default',()=>{
  for(const c of LIVE_CONNECTORS){
   const d=liveConnectorDecision(c.id,{},{});
   expect(d.allowed).toBe(false);
   expect(d.blocks).toEqual(['DEPLOYMENT_EFFECTS_OFF','OPERATOR_NOT_ENABLED','CREDENTIAL_MISSING','COMPANY_GLOBAL_STOP_ON','COMPANY_NOT_ALLOWED']);
  }
 });
 it('needs all five conditions',()=>{
  expect(liveConnectorDecision('analytics.ga4',env,company).allowed).toBe(true);
  for(const k of Object.keys(env))expect(liveConnectorDecision('analytics.ga4',{...env,[k]:''},company).allowed).toBe(false);
  expect(liveConnectorDecision('analytics.ga4',env,{...company,'features.killSwitchExternalEffects':true}).allowed).toBe(false);
  expect(liveConnectorDecision('analytics.ga4',env,{...company,'integrations.liveConnectors':[]}).allowed).toBe(false);
  expect(liveConnectorDecision('unknown',env,company).blocks).toEqual(['UNKNOWN_CONNECTOR']);
 });
 it('never calls the transport when blocked',async()=>{
  const calls:URL[]=[];
  await expect(connectorRequest({connectorId:'analytics.ga4',companySettings:{},env,transport:fake(calls)},'https://analyticsdata.googleapis.com/v1beta/x',{method:'GET'})).rejects.toBeInstanceOf(ConnectorBlockedError);
  expect(calls).toEqual([]);
 });
 it('only calls the manifest host over HTTPS and adds the server credential',async()=>{
  const calls:URL[]=[];let auth='';
  const t:HttpTransport=async(u,i)=>{calls.push(u);auth=String((i.headers as Record<string,string>).authorization);return new Response('{"ok":1}',{status:200});};
  const r=await connectorRequest({connectorId:'analytics.ga4',companySettings:company,env,transport:t},'https://analyticsdata.googleapis.com/v1beta/properties/1:runReport',{method:'POST',body:'{}'});
  expect(r).toMatchObject({ok:true,json:{ok:1}});expect(auth).toBe('Bearer '+env.MARKETING_CONNECTOR_GA4_TOKEN);
  await expect(connectorRequest({connectorId:'analytics.ga4',companySettings:company,env,transport:t},'https://evil.example.com/x',{method:'GET'})).rejects.toThrow('may only call');
  await expect(connectorRequest({connectorId:'analytics.ga4',companySettings:company,env,transport:t},'http://analyticsdata.googleapis.com/x',{method:'GET'})).rejects.toThrow('may only call');
  expect(calls).toHaveLength(1);
 });
});
