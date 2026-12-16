import {describe,expect,it,vi} from 'vitest';
const perms=vi.hoisted(()=>({roleKey:'social-manager' as string|null,permissions:['agents:run'] as string[]}));
vi.mock('./effective-permissions.js',async(orig)=>({...await orig<typeof import('./effective-permissions.js')>(),resolveEffectivePermissions:vi.fn(async()=>perms)}));
const audits:unknown[][]=[];
vi.mock('./x1-work-planning-domain.js',async(orig)=>({...await orig<typeof import('./x1-work-planning-domain.js')>(),audit:vi.fn(async(...a:unknown[])=>{audits.push(a);})}));
import {productionRequestForTarget,recordTargetProduction} from './annual-planning.js';
import type {VerifiedIdentity} from './oidc-identity.js';
const who={organizationId:'org-1',userId:'u1',email:'x@y.z',role:'MARKETING_SPECIALIST',subject:'s'} as VerifiedIdentity;
const row=(over:Record<string,unknown>={},status='APPROVED')=>({id:'t1',roleKey:'social-manager',channel:'FACEBOOK',deliverable:'Post',cadence:'DAY',count:10,budgetMinor:0,
 plan:{id:'p1',year:2027,status,goals:[{text:'Grow leads',metric:'leads',target:'500'}],strategies:[]},...over});
const tx=(r:unknown)=>({annualPlanTarget:{findFirst:vi.fn(async()=>r)}}) as never;
describe('WF115 produce from target',()=>{
 it('builds a studio request for the role holder of an approved plan',async()=>{
  const r=await productionRequestForTarget(tx(row()),who,'t1');
  expect(r.request).toMatchObject({kind:'SOCIAL_POST',channel:'FACEBOOK'});expect(r.request.brief).toContain('Grow leads');expect(r.planId).toBe('p1');
 });
 it('refuses an unapproved plan, another role, an unknown target and a channel no studio drafts',async()=>{
  await expect(productionRequestForTarget(tx(row({},'DRAFT')),who,'t1')).rejects.toThrow(/approved/);
  await expect(productionRequestForTarget(tx(row({roleKey:'media-buyer'})),who,'t1')).rejects.toThrow(/another role/);
  await expect(productionRequestForTarget(tx(null),who,'t1')).rejects.toThrow(/not found/);
  await expect(productionRequestForTarget(tx(row({channel:'YOUTUBE'})),who,'t1')).rejects.toThrow(/produced by people/);
  await expect(productionRequestForTarget(tx(row()),who,'bad id!')).rejects.toThrow(/Invalid/);
 });
 it('lets a budget manager produce for any role',async()=>{
  perms.roleKey='cmo';perms.permissions=['agents:run','budget:manage'];
  await expect(productionRequestForTarget(tx(row({roleKey:'media-buyer',channel:'PAID_ADS'})),who,'t1')).resolves.toMatchObject({request:{kind:'AD_COPY'}});
 });
 it('audits the link between target and draft',async()=>{
  await recordTargetProduction({} as never,who,'p1','t1','d1');
  expect(audits[0]?.[2]).toBe('ANNUAL_PLAN_TARGET_PRODUCED');expect(audits[0]?.[5]).toMatchObject({draftId:'d1',source:'TEMPLATE'});
 });
});
