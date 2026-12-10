import {describe,expect,it} from 'vitest';
import {coverPayload,formatDuration,onTimeLabel,unitTree,type OrgUnitView} from './organization';
const u=(id:string,parentId:string|null,name=id,status='ACTIVE'):OrgUnitView=>({id,name,kind:'TEAM',parentId,managerUserId:null,status,version:1,members:0});
describe('R5b organization helpers',()=>{
 it('orders units as a tree with depth and hides archived ones',()=>{
  expect(unitTree([u('social','mkt','Social'),u('mkt',null,'Marketing'),u('old',null,'Old','ARCHIVED'),u('stray','missing','Stray')]).map(r=>[r.unit.id,r.depth]))
   .toEqual([['mkt',0],['social',1],['stray',0]]);
 });
 it('validates approval cover input',()=>{
  const now=new Date('2026-12-01T09:00:00');
  expect(coverPayload(' Deputy@Example.com ','2026-12-02','2026-12-05','Annual leave',now)).toMatchObject({delegateEmail:'deputy@example.com',reason:'Annual leave'});
  expect(()=>coverPayload('nobody','2026-12-02','2026-12-05','Annual leave',now)).toThrow(/work email/);
  expect(()=>coverPayload('a@b.co','2026-12-05','2026-12-02','Annual leave',now)).toThrow(/after the first day/);
  expect(()=>coverPayload('a@b.co','2026-12-02','2027-06-01','Long leave',now)).toThrow(/90 days/);
  expect(()=>coverPayload('a@b.co','2026-12-02','2026-12-05','',now)).toThrow(/reason/);
 });
 it('formats durations and on-time labels',()=>{
  expect([formatDuration(null),formatDuration(20_000),formatDuration(300_000),formatDuration(3_900_000),formatDuration(7_200_000)]).toEqual(['—','under a minute','5 min','1 h 5 min','2 h']);
  expect(onTimeLabel({onTimeRate:0.875,stuck:0})).toBe('88% on time');
  expect(onTimeLabel({onTimeRate:0.5,stuck:2})).toBe('50% on time · 2 stuck');
  expect(onTimeLabel({onTimeRate:null,stuck:1})).toBe('Stuck');
 });
});
import {visibleTabs,ROLE_TEMPLATES,defaultTabLayout} from '@medsol/contracts';
import {buildSession} from './workspace-shell';
describe('R6a brand-restricted workspace',()=>{
 it('shows brand-restricted users only brand-aware tabs, and marks the session from the server scope',()=>{
  const perms=ROLE_TEMPLATES.find(t=>t.key==='org-admin')!.permissions;
  const ids=visibleTabs(perms,defaultTabLayout(),undefined,true).map(t=>t.id).sort();
  expect(ids).toEqual(['approvals','campaigns','content','inbox']);
  expect(visibleTabs(perms,defaultTabLayout()).length).toBeGreaterThan(10);
  const me={userId:'u',organizationId:'o',email:'u@example.invalid',role:'ADMIN'};
  expect(buildSession(me,{userId:'u',organizationId:'o',permissions:perms,brandScope:['b1']}).brandScoped).toBe(true);
  expect(buildSession(me,{userId:'u',organizationId:'o',permissions:perms,brandScope:'ALL'}).brandScoped).toBeUndefined();
 });
});
import {portfolioReturn} from './ui-format';
import {campaignCode} from './organization';
describe('R6b executive panel and campaign codes',()=>{
 it('shows no return when revenue and spend come from different campaigns',()=>{
  const row=(spend:string|null,revenue:string|null)=>({status:'LIVE',results:{spendMicros:spend,revenueMicros:revenue,leads:null,currency:'EGP',status:'REPORTED'}});
  expect(portfolioReturn([row(null,'1200000000'),row('1000000',null)]).returnOnSpend).toBeNull();
  expect(portfolioReturn([row('100','300'),row('900',null)]).returnOnSpend).toBe(3);
 });
 it('gives distinct codes to Arabic names and keeps Latin text readable',()=>{
  const a=campaignCode('حملة الربيع'),b=campaignCode('حملة الصيف');
  expect(a).toMatch(/^CAMPAIGN-[A-Z0-9]{6}$/);expect(a).not.toBe(b);
  expect(campaignCode('Spring Launch 2026',()=>0)).toBe('SPRING-LAUNCH-2026-AAAAAA');
  expect(campaignCode('x'.repeat(60))).toMatch(/^[A-Z0-9_-]+$/);
 });
});
