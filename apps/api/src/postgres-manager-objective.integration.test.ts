import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {expect,it} from 'vitest';
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {MarketingCatalogService} from './marketing-catalog.service.js';
import {TenantRolePolicyService} from './tenant-role-policy.service.js';

it.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('WF04 grants standalone objective creation without budget, decision or other-template escalation',async()=>{
 const db=new PrismaClient(),org=randomUUID();
 const actor={organizationId:org,userId:randomUUID(),role:'MARKETING_MANAGER',subject:randomUUID(),email:'manager-'+org+'@example.invalid'};
 const policy=new TenantRolePolicyService(integrationRuntime);
 try{
  await db.organization.create({data:{id:org,name:'Scoped objective permission'}});
  await db.user.create({data:{id:actor.userId,organizationId:org,role:actor.role,templateKey:'marketing-manager',
   name:'Assigned manager',email:actor.email,oidcSubject:actor.subject}});
  await policy.assertActorPermission(actor,'MANAGE_OBJECTIVE','createCampaignObjective');
  await expect(policy.assertActorPermission(actor,'MANAGE_OBJECTIVE')).rejects.toThrow();
  await expect(policy.assertActorPermission(actor,'DECIDE_APPROVAL')).rejects.toThrow();
  const objective=await new MarketingCatalogService(integrationRuntime).createObjective(org,actor,{name:'Retention',description:'Retain clinics'});
  expect(objective.status).toBe('ACTIVE');
  expect(await db.auditEvent.count({where:{organizationId:org,objectId:objective.id,action:'MARKETING_OBJECTIVE_CREATED'}})).toBe(1);
  await db.user.update({where:{id:actor.userId},data:{templateKey:'viewer'}});
  await expect(policy.assertActorPermission(actor,'MANAGE_OBJECTIVE','createCampaignObjective')).rejects.toThrow();
 }finally{await db.$disconnect();}
},60_000);
