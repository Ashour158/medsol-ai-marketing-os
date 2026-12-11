import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {TenantRolePolicyService} from './tenant-role-policy.service.js';
import {resolveEffectivePermissions,markVerifiedSession} from './effective-permissions.js';
import {AuthSessionService} from './auth-session.service.js';
import {withMarketingTenant} from './prisma.service.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('C1 tenant access control PostgreSQL acceptance',()=>{
 it('isolates users, roles and rules, rejects lockout and revokes disabled users immediately',async()=>{
  const db=new PrismaClient(),a='c1-a-'+randomUUID(),b='c1-b-'+randomUUID();
  const identity=(organizationId:string,role:string)=>{const userId='u-'+randomUUID();return{organizationId,userId,role,email:userId+'@example.invalid',subject:'oidc-'+userId};};
  const admin=identity(a,'ADMIN'),second=identity(a,'ADMIN'),foreign=identity(b,'ADMIN'),member=identity(a,'VIEWER');
  // Two approvers, and a second holder of the permission in the same workspace, because the save path
  // now refuses a rule that asks for more approvers than there are holders: a rule a tenant could never
  // satisfy is a deadlock written at configuration time. The second ADMIN is what makes two satisfiable,
  // so this fixture keeps testing the two-approver path rather than being lowered to one.
  const roleName='campaign-reader',rule={name:'Campaign review',objectType:'CAMPAIGN',enabled:true,when:{minRisk:'R2'},require:{permission:'campaign:approve',approvals:2}};
  try{
   await db.organization.createMany({data:[{id:a,name:'C1 A'},{id:b,name:'C1 B'}]});
   for(const u of [admin,second,foreign,member])await withMarketingTenant(db,u.organizationId,tx=>tx.user.create({data:{id:u.userId,organizationId:u.organizationId,email:u.email,name:u.email,role:u.role,oidcSubject:u.subject}}));
   const roles=new TenantRolePolicyService(integrationRuntime),sessions=new AuthSessionService(integrationRuntime);
   for(const actor of [admin,foreign]){
    const s=await sessions.register(actor.organizationId,actor.userId,Date.now()+600000);
    const row=await withMarketingTenant(db,actor.organizationId,tx=>tx.authSession.findFirstOrThrow({where:{id:s.sessionId,organizationId:actor.organizationId}}));
    markVerifiedSession(actor,row.createdAt);
   }
   const r=await roles.adminCreateRole(admin,{key:roleName,name:'Campaign reader',permissions:['campaign:view']});
   const saved=await roles.saveRule(admin,rule);
   await roles.adminAssign(admin,member.userId,{roleKey:roleName});
   expect((await roles.effective(member)).permissions).toEqual(['campaign:view']);
   expect((await roles.adminUsers(foreign)).map(u=>u.id)).not.toContain(member.userId);
   expect((await roles.adminRoles(foreign)).customRoles).toEqual([]);
   expect(await roles.adminRules(foreign)).toEqual([]);
   await expect(roles.adminAssign(foreign,member.userId,{roleKey:'viewer'})).rejects.toThrow();
   await expect(roles.adminUpdateRole(foreign,r.id,{name:'Foreign change',permissions:['campaign:view'],expectedVersion:r.version})).rejects.toThrow();
   await expect(roles.saveRule(foreign,{...rule,expectedVersion:saved.version},saved.id)).rejects.toThrow();
   await expect(roles.adminUserStatus(admin,admin.userId,true)).rejects.toThrow('Cannot disable yourself');
   await expect(roles.adminAssign(admin,admin.userId,{roleKey:'viewer'})).rejects.toThrow();
   const session=await sessions.register(a,member.userId,Date.now()+600000);
   await roles.adminUserStatus(admin,member.userId,true);
   await expect(withMarketingTenant(db,a,tx=>resolveEffectivePermissions(tx,member))).rejects.toThrow('disabled');
   expect(await withMarketingTenant(db,a,tx=>tx.authSession.findFirst({where:{organizationId:a,id:session.sessionId,revokedAt:null}}))).toBeNull();
   await expect(sessions.register(a,member.userId,Date.now()+600000)).rejects.toThrow('User not active');
   expect(await withMarketingTenant(db,a,tx=>tx.outboxEvent.count({where:{organizationId:a,eventType:'security.role_changed',aggregateId:member.userId}}))).toBeGreaterThanOrEqual(2);
  }finally{
   await db.outboxEvent.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.auditEvent.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.authSession.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.approvalRuleDefinition.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.tenantRoleDefinition.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.organization.deleteMany({where:{id:{in:[a,b]}}});
   await db.$disconnect();
  }
 },90000);
});
