import {EventEmitter} from 'node:events';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {describe,expect,it} from 'vitest';
import {requiredWorkers} from './operations-readiness.js';
import {RequestRateLimiter} from './request-rate-limit.js';
import {requestTelemetry,SafeJsonLogger,verifiedRequestTenant} from './request-telemetry.js';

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
  expect(requiredWorkers({MARKETING_REQUIRED_WORKERS:'BRAIN_DISPATCH,MOTION_RENDER,BRAIN_DISPATCH'}))
   .toEqual(['BRAIN_DISPATCH','MOTION_RENDER']);
  expect(()=>requiredWorkers({MARKETING_REQUIRED_WORKERS:'unknown'})).toThrow();
 });
 it('logs allowlisted fields, the verified tenant and a shared request id',()=>{
  const events:Record<string,unknown>[]=[];
  const record=(event:Record<string,unknown>)=>events.push(event);
  const response=Object.assign(new EventEmitter(),{statusCode:200,setHeader:()=>undefined}) as unknown as ServerResponse;
  const request={method:'GET',url:'/sensitive?secret=never-log',headers:{authorization:'never-log'}} as IncomingMessage;
  requestTelemetry(record)(request,response,()=>{
   verifiedRequestTenant('verified-tenant');
   new SafeJsonLogger(record).warn();
   response.emit('finish');
  });
  expect(events).toHaveLength(2);
  expect(events[0]).toMatchObject({tenantId:'verified-tenant',requestId:events[1]?.requestId});
  expect(events[1]).toMatchObject({tenantId:'verified-tenant',method:'GET',status:200,event:'request_completed'});
  expect(JSON.stringify(events)).not.toContain('never-log');
 });
});
