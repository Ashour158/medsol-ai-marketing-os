import {EventEmitter} from 'node:events';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {describe,expect,it} from 'vitest';
import {requiredWorkers} from './operations-readiness.js';
import {RequestRateLimiter,onboardingLimitsFrom} from './request-rate-limit.js';
import {RequestMetrics} from './request-metrics.js';
import {deniedOutcome,redactLogText,requestTelemetry,SafeJsonLogger,verifiedRequestTenant,verifiedRequestUser} from './request-telemetry.js';

describe('R3e API operations',()=>{
 it('limits requests per verified user and tenant without consuming the other bucket on rejection',()=>{
  let now=0;
  const rate=new RequestRateLimiter({
   tenant:{capacity:2,perMinute:2},user:{capacity:1,perMinute:1},maxKeys:10,
  },()=>now);
  expect(rate.take('first','a')).toMatchObject({allowed:true});
  expect(rate.take('first','a')).toEqual({allowed:false,retryAfter:60});
  expect(rate.take('first','b')).toMatchObject({allowed:true});
  expect(rate.take('first','c')).toEqual({allowed:false,retryAfter:30});
  expect(rate.take('second','a')).toMatchObject({allowed:true});
  now=30_000;
  expect(rate.take('first','c')).toMatchObject({allowed:true});
 });
 it('caps memory and removes fully replenished idle buckets',()=>{
  let now=0;
  const rate=new RequestRateLimiter({
   tenant:{capacity:1,perMinute:1},user:{capacity:1,perMinute:1},maxKeys:2,
  },()=>now);
  expect(rate.take('first','operator').allowed).toBe(true);
  expect(rate.take('second','operator').allowed).toBe(false);
  now=60_000;
  expect(rate.take('second','operator').allowed).toBe(true);
 });
 it('checks only configured worker kinds',()=>{
  expect(requiredWorkers({})).toEqual([]);
  expect(requiredWorkers({MARKETING_MOTION_WORKER_ENABLED:'true'})).toEqual(['MOTION_RENDER']);
  expect(()=>requiredWorkers({MARKETING_DEPLOYMENT_ENV:'production'})).toThrow('MARKETING_REQUIRED_WORKERS');
  expect(requiredWorkers({MARKETING_DEPLOYMENT_ENV:'production',MARKETING_REQUIRED_WORKERS:''})).toEqual([]);
  expect(requiredWorkers({MARKETING_DEPLOYMENT_ENV:'production',MARKETING_BRAIN_WORKER_ENABLED:'true'})).toEqual(['BRAIN_DISPATCH']);
  expect(requiredWorkers({MARKETING_REQUIRED_WORKERS:'BRAIN_DISPATCH,MOTION_RENDER,BRAIN_DISPATCH'}))
   .toEqual(['BRAIN_DISPATCH','MOTION_RENDER']);
  expect(()=>requiredWorkers({MARKETING_REQUIRED_WORKERS:'unknown'})).toThrow();
 });
 it('aggregates only router templates and preserves tenant isolation',()=>{
  const metrics=new RequestMetrics(4);
  metrics.observe('first','POST','/marketing/agents/:id',7,1000);
  metrics.observe('first','POST','/marketing/agents/:id',13,1001);
  metrics.observe('second','POST','/marketing/agents/:id',99,1002);
  metrics.observe('first','GET','/other?token=ignore',1,1003);
  expect(metrics.read('first',1004)).toEqual({processLocal:true,replicaId:expect.any(String),routes:[
   {method:'POST',route:'/marketing/agents/:id',count:2,totalMs:20,averageMs:10,maxMs:13},
  ]});
  expect(metrics.read('foreign',1004).routes).toEqual([]);
  expect(metrics.read('first',3_601_002).routes).toEqual([]);
 });
 it('logs allowlisted fields, the verified tenant and a shared request id',()=>{
  const events:Record<string,unknown>[]=[];
  const record=(event:Record<string,unknown>)=>events.push(event);
  const response=Object.assign(new EventEmitter(),{statusCode:200,setHeader:()=>undefined}) as unknown as ServerResponse;
  const request={method:'GET',url:'/sensitive?secret=never-log',headers:{authorization:'never-log'}} as IncomingMessage;
  requestTelemetry(record)(request,response,()=>{
   verifiedRequestTenant('verified-tenant');
   new SafeJsonLogger(record).warn('Retrying with token=never-log for a@example.com','DeliveryService');
   response.emit('finish');
  });
  expect(events).toHaveLength(2);
  expect(events[0]).toMatchObject({tenantId:'verified-tenant',requestId:events[1]?.requestId});
  expect(events[1]).toMatchObject({tenantId:'verified-tenant',method:'GET',status:200,event:'request_completed'});
  expect(JSON.stringify(events)).not.toContain('never-log');
  expect(events[0]).toMatchObject({source:'DeliveryService',message:'Retrying with token=[redacted] for [email]'});
 });
 it('records who was refused, on which route and from where, without the query or body (review F-04)',()=>{
  const events:Record<string,unknown>[]=[];
  const response=Object.assign(new EventEmitter(),{statusCode:403,setHeader:()=>undefined}) as unknown as ServerResponse;
  const request={method:'POST',url:'/marketing/approvals/decide?secret=never-log',route:{path:'/marketing/approvals/decide'},headers:{'x-real-ip':'203.0.113.9',authorization:'never-log'}} as unknown as IncomingMessage;
  requestTelemetry(e=>events.push(e))(request,response,()=>{verifiedRequestTenant('t-1');verifiedRequestUser('user-7');response.emit('finish');});
  expect(events[0]).toMatchObject({tenantId:'t-1',userId:'user-7',route:'/marketing/approvals/decide',client:'203.0.113.9',status:403,outcome:'DENIED_AUTHORIZATION',level:'warn'});
  expect(JSON.stringify(events)).not.toContain('never-log');
  expect([200,401,403,429,500].map(deniedOutcome)).toEqual([undefined,'DENIED_AUTHENTICATION','DENIED_AUTHORIZATION','RATE_LIMITED',undefined]);
 });
 it('drops a client address that is not an address',()=>{
  const events:Record<string,unknown>[]=[];
  const response=Object.assign(new EventEmitter(),{statusCode:200,setHeader:()=>undefined}) as unknown as ServerResponse;
  const request={method:'GET',url:'/x',headers:{'x-real-ip':'<script>alert(1)</script>'}} as unknown as IncomingMessage;
  requestTelemetry(e=>events.push(e))(request,response,()=>{response.emit('finish');});
  expect(events[0]).not.toHaveProperty('client');
 });
 it('keeps error class and a redacted, bounded stack so failures can be diagnosed',()=>{
  const events:Record<string,unknown>[]=[];
  const err=new TypeError('connect failed postgresql://app:s3cret@db:5432/x Bearer abc.def.ghi');
  new SafeJsonLogger(e=>events.push(e)).error(err,'Bootstrap');
  new SafeJsonLogger(e=>events.push(e)).error('Nest could not resolve OperationsReadiness','Error: x\n    at Injector.resolve (injector.js:1:1)','InstanceLoader');
  expect(events[0]).toMatchObject({level:'error',errorName:'TypeError',source:'Bootstrap'});
  expect(String(events[0]!.message)).toBe('connect failed postgresql://[credentials]@db:5432/x Bearer [redacted]');
  expect(String(events[0]!.stack)).toContain('TypeError');
  expect(JSON.stringify(events)).not.toContain('s3cret');
  expect(events[1]).toMatchObject({source:'InstanceLoader',message:'Nest could not resolve OperationsReadiness'});
  expect(String(events[1]!.stack)).toContain('Injector.resolve');
  const key='sk'+'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8';
  expect(redactLogText('key '+key+' at /home/runner/work/medsol-ai-marketing-os/apps/api/dist/main.js')).toBe('key [opaque] at /home/runner/work/medsol-ai-marketing-os/apps/api/dist/main.js');
 });
 it('caps verified onboarding attempts per person and per process',()=>{
  const limiter=new RequestRateLimiter(onboardingLimitsFrom({MARKETING_RATE_LIMIT_ONBOARDING_PER_MINUTE:'4'}),()=>0);
  // One person gets three attempts a minute; others still have room until the process-wide cap.
  expect([1,2,3,4].map(()=>limiter.take('onboarding','person-a').allowed)).toEqual([true,true,true,false]);
  expect(limiter.take('onboarding','person-b').allowed).toBe(true);
  expect(limiter.take('onboarding','person-c').allowed).toBe(false);
 });
});

it('escalates consecutive scheduler failures and resets the threshold on a successful pass',async()=>{
 const {superviseWorkerProcess,workerLoop}=await import('./worker-supervision.js');
 const fatal:unknown[]=[];
 superviseWorkerProcess(error=>fatal.push(error));
 const fault=new Error('worker fixture failure');
 const log={log(){},error(){},warn(){}};
 let fails=true;
 const tick=workerLoop(async()=>{if(fails)throw fault;},log,'Worker failed');
 await tick();
 await tick();
 fails=false;
 await tick();
 fails=true;
 await tick();
 await tick();
 expect(fatal).toHaveLength(0);
 await tick();
 expect(fatal).toEqual([fault]);
});
