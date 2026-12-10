// Blueprint: WF99 (Part XVI C11b automation rules)
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {AutomationRulesService} from './automation-rules.service.js';
import {NotificationService} from './notification.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('WF99 automation rules',()=>{
 it('needs a second approver, fires once per event inside the sweep, respects the cap and isolates tenants',async()=>{
  const db=new PrismaClient(),a='wf99t-a-'+randomUUID(),b='wf99t-b-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
   const person=async(org:string,name:string)=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,name,email:name+'-'+org+'@example.invalid',role:'ADMIN',oidcSubject:name+org}}));
    const i:VerifiedIdentity={organizationId:org,userId:u.id,email:u.email,role:'ADMIN',subject:name+org};await hydrateIdentityForTest(db,i);return i;};
   const maker=await person(a,'maker'),checker=await person(a,'checker'),watcher=await person(a,'watcher'),other=await person(b,'other');
   const svc=new AutomationRulesService(integrationRuntime),notes=new NotificationService(integrationRuntime);
   const rule={name:'Tell the watcher about approvals',when:'approval.requested',conditions:[{field:'sourceType',op:'equals',value:'Approval'}],
    then:{kind:'NOTIFY',userIds:[watcher.userId],message:'Check this one.'},hourlyCap:1};
   await expect(svc.create(maker,{...rule,then:{kind:'NOTIFY',userIds:[other.userId]}})).rejects.toThrow(/active user of this company/);
   const r=await svc.create(maker,rule);
   expect(r).toMatchObject({status:'DRAFT',externalEffectsAuthorized:false});
   await svc.action(maker,r.id,{expectedVersion:1,action:'SUBMIT'});
   await expect(svc.action(maker,r.id,{expectedVersion:2,action:'APPROVE'})).rejects.toThrow(/second person/);
   await expect(svc.action(checker,r.id,{expectedVersion:1,action:'APPROVE'})).rejects.toThrow(/Version changed/);
   await svc.action(checker,r.id,{expectedVersion:2,action:'APPROVE',note:'ok'});
   // Two pending approvals produce two events; the hourly cap of 1 lets only one fire.
   await withMarketingTenant(db,a,async tx=>{for(const objectId of ['c1','c2'])
    await tx.approval.create({data:{organizationId:a,objectType:'Campaign',objectId,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:maker.userId}});});
   await notes.sweep(a,new Date(),true);
   await notes.sweep(a,new Date(),true);
   const fired=await withMarketingTenant(db,a,tx=>tx.notification.findMany({where:{organizationId:a,type:'automation.rule_fired'}}));
   expect(fired).toHaveLength(1);
   expect(fired[0]).toMatchObject({userId:watcher.userId,sourceType:'AutomationRule',sourceId:r.id});
   expect(fired[0]!.body).toContain('Check this one.');
   expect(await withMarketingTenant(db,a,tx=>tx.automationRuleFiring.count({where:{organizationId:a,ruleId:r.id}}))).toBe(1);
   expect(await withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,action:'AUTOMATION_RULE_FIRED',objectId:r.id}}))).toBe(1);
   const dry=await svc.dryRun(checker,r.id);
   expect(dry).toMatchObject({ruleId:r.id,externalEffectsAuthorized:false});
   expect(dry.wouldFire).toBeGreaterThanOrEqual(2);
   expect((await svc.list(maker)).rules.find(x=>x.id===r.id)).toMatchObject({status:'ACTIVE',firedLast7Days:1});
   // A paused rule stops firing; a new event stays quiet.
   await svc.action(maker,r.id,{expectedVersion:3,action:'PAUSE'});
   await withMarketingTenant(db,a,tx=>tx.approval.create({data:{organizationId:a,objectType:'Campaign',objectId:'c3',requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:maker.userId}}));
   await notes.sweep(a,new Date(Date.now()+2*3600000),true);
   expect(await withMarketingTenant(db,a,tx=>tx.automationRuleFiring.count({where:{organizationId:a,ruleId:r.id}}))).toBe(1);
   // The database refuses a rule activated by its own submitter.
   await expect(withMarketingTenant(db,a,tx=>tx.automationRule.create({data:{organizationId:a,name:'Self',definition:{},status:'ACTIVE',createdBy:maker.userId,submittedBy:maker.userId,reviewedBy:maker.userId}}))).rejects.toThrow();
   expect((await svc.list(other)).rules).toEqual([]);
   await expect(svc.action(other,r.id,{expectedVersion:4,action:'RETIRE'})).rejects.toThrow(/not found/);
   await expect(svc.dryRun(other,r.id)).rejects.toThrow(/not found/);
   expect(await integrationRuntime.automationRule.count({where:{organizationId:a}})).toBe(0);
  }finally{await db.$disconnect();}
 },60000);
 it('never lets a rule disclose an event to someone who could not see it (review R12, security F-01)',async()=>{
  const db=new PrismaClient(),a='wf99t-v-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:a,name:'A'}]});
   const person=async(name:string,role:string)=>{const u=await withMarketingTenant(db,a,tx=>tx.user.create({data:{organizationId:a,name,email:name+'-'+a+'@example.invalid',role,oidcSubject:name+a}}));
    const i:VerifiedIdentity={organizationId:a,userId:u.id,email:u.email,role,subject:name+a};await hydrateIdentityForTest(db,i);return i;};
   const maker=await person('maker','ADMIN'),checker=await person('checker','ADMIN'),viewer=await person('viewer','VIEWER'),admin=await person('boss','ADMIN');
   const svc=new AutomationRulesService(integrationRuntime),notes=new NotificationService(integrationRuntime);
   const r=await svc.create(maker,{name:'Tell everyone',when:'approval.requested',conditions:[],then:{kind:'NOTIFY',userIds:[viewer.userId,admin.userId],message:'FYI'},hourlyCap:5});
   await svc.action(maker,r.id,{expectedVersion:1,action:'SUBMIT'});
   await svc.action(checker,r.id,{expectedVersion:2,action:'APPROVE',note:'ok'});
   await withMarketingTenant(db,a,tx=>tx.approval.create({data:{organizationId:a,objectType:'Campaign',objectId:'c1',requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:maker.userId}}));
   await notes.sweep(a,new Date(),true);
   const fired=await withMarketingTenant(db,a,tx=>tx.notification.findMany({where:{organizationId:a,type:'automation.rule_fired'}}));
   expect(fired.map(n=>n.userId)).toEqual([admin.userId]);
  }finally{await db.$disconnect();}
 },60000);
});
