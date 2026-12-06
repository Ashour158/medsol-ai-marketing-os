import {afterEach,describe,expect,it} from 'vitest';
import {ConflictException} from '@nestjs/common';
import {MotionStudioService,motionRenderingEnabled,MOTION_RENDER_DISABLED} from './motion-studio.service.js';

const prev={w:process.env.MARKETING_MOTION_WORKER_ENABLED,a:process.env.MARKETING_MOTION_RENDER_AVAILABLE};
afterEach(()=>{
 for(const [k,v] of [['MARKETING_MOTION_WORKER_ENABLED',prev.w],['MARKETING_MOTION_RENDER_AVAILABLE',prev.a]] as const)if(v===undefined)delete process.env[k];else process.env[k]=v;
});
describe('motion render requests when the render worker is off',()=>{
 it('only the worker flag (or an explicit separate-worker flag) enables rendering',()=>{
  expect(motionRenderingEnabled({})).toBe(false);
  expect(motionRenderingEnabled({MARKETING_MOTION_WORKER_ENABLED:'false'})).toBe(false);
  expect(motionRenderingEnabled({MARKETING_MOTION_WORKER_ENABLED:'true'})).toBe(true);
  expect(motionRenderingEnabled({MARKETING_MOTION_RENDER_AVAILABLE:'true'})).toBe(true);
 });
 it('refuses with 409 before touching the database instead of queueing forever',async()=>{
  delete process.env.MARKETING_MOTION_WORKER_ENABLED;delete process.env.MARKETING_MOTION_RENDER_AVAILABLE;
  const db=new Proxy({},{get:()=>{throw new Error('database must not be touched');}});
  const svc=new MotionStudioService(db as never);
  const actor={organizationId:'o',role:'ADMIN'} as never;
  const err=await svc.render(actor,'p1',{expectedVersion:1,format:'SQUARE'}).catch(e=>e);
  expect(err).toBeInstanceOf(ConflictException);
  expect((err as Error).message).toBe(MOTION_RENDER_DISABLED);
 });
});
