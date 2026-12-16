import {it,expect,describe,beforeEach,afterEach,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {integrationRuntime as db} from './integration-runtime.test-helper.js';
import {withMarketingTenant} from './prisma.service.js';
import {TenantBrandService} from './tenant-brand.service.js';
import {TenantRolePolicyService} from './tenant-role-policy.service.js';
import {emailAccess,emailIdentity} from './email-membership.js';
import {nonce,sign,personalTenant} from './email-access.js';
import {AuthSessionService} from './auth-session.service.js';
import {BootstrapAuthGuard} from './bootstrap-auth.guard.js';
import type {ExecutionContext} from '@nestjs/common';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('WF22/WF86 mailbox proof with restricted runtime',()=>{
 const tenants=new TenantBrandService(db,new TenantRolePolicyService(db));
 const password='test-only-'+randomUUID();
 beforeEach(()=>{
  vi.stubEnv('MARKETING_AUTH_MODE','oidc');
 vi.stubEnv('MARKETING_EMAIL_ACCESS','true');
 vi.stubEnv('MARKETING_EMAIL_DIRECTORY_KEY',nonce());
  vi.stubEnv('MARKETING_TENANT_RESOLUTION_MODE','SIGNED_OIDC_CLAIM');
  vi.stubEnv('MARKETING_BOOTSTRAP_ORGANIZATION_ID',undefined);
  vi.stubEnv('MARKETING_EMAIL_ACCESS_SECRET',nonce());
  vi.stubEnv('MARKETING_EMAIL_REGISTRATION','true');
  vi.stubEnv('MARKETING_SELF_SERVE_ONBOARDING_ENABLED','true');
 });
 afterEach(()=>vi.unstubAllEnvs());
 async function request(email:string,workspace?:string){
  let ticket='';
  const out=await emailAccess(db,tenants,{action:'request',email,workspace},async(_,value)=>{ticket=value;});
  expect(out).toEqual({sent:true});
  return ticket;
 }
 async function redeem(ticket:string,extra:object={}){
  const result=await emailAccess(db,tenants,{action:'verify',ticket,...extra});
  if(!('accessToken' in result))throw Error('Session missing');
  return result;
 }
 it('requires proof, provisions once, enforces the guard, rejects session substitution, permits password login and revokes',async()=>{
  const email=randomUUID()+'@example.org',org=personalTenant(email);
  const ticket=await request(email);
  expect(await withMarketingTenant(db,org,tx=>tx.organization.findUnique({where:{id:org}}))).toBeNull();
  const session=await redeem(ticket,{companyName:'Private workspace',password});
  const id=await emailIdentity(db,session.accessToken,session.sessionId);
  expect(id).toMatchObject({organizationId:org,email,role:'ADMIN',mfa:false});
  await expect(redeem(ticket,{companyName:'Replay'})).rejects.toThrow();
  await expect(emailIdentity(db,session.accessToken,randomUUID())).rejects.toThrow();
  const guard=new BootstrapAuthGuard(db,new TenantRolePolicyService(db));
  function call(tenant:string,url='/marketing/me',method='GET'){
   const req={method,url,headers:{authorization:'Bearer '+session.accessToken,'x-organization-id':tenant,'x-marketing-session-id':session.sessionId}};
   return guard.canActivate({switchToHttp:()=>({getRequest:()=>req})} as ExecutionContext);
  }
  expect(await call(org)).toBe(true);
  await expect(call('unrelated')).rejects.toThrow();
  await expect(call(org,'/marketing/sessions','POST')).rejects.toThrow();
  await expect(emailAccess(db,tenants,{action:'login',email,password:password+'x'})).rejects.toThrow();
  const signed=await emailAccess(db,tenants,{action:'login',email,password});
  expect(signed).toHaveProperty('sessionId');
  await new AuthSessionService(db).revoke(org,id.userId,session.sessionId);
  await expect(call(org)).rejects.toThrow();
  expect(await withMarketingTenant(db,'other',tx=>tx.passwordCredential.count({where:{id:id.userId}}))).toBe(0);
 });
 it('accepts an invitation once, protects the role, handles recovery and enforces MFA on open sessions',async()=>{
  const email=randomUUID()+'@example.org',organizationId=randomUUID(),workspace=sign('workspace',organizationId);
  vi.stubEnv('MARKETING_EMAIL_TENANTS',organizationId);
  await withMarketingTenant(db,organizationId,async tx=>{
   await tx.organization.create({data:{id:organizationId,name:'Inviting company'}});
   await tx.user.create({data:{organizationId,email,name:'Invitee',role:'ANALYST',invitedAt:new Date()}});
  });
  const ticket=await request(email,workspace);
  const results=await Promise.allSettled([redeem(ticket),redeem(ticket)]);
  const wins=results.filter(x=>x.status==='fulfilled');
  expect(wins).toHaveLength(1);
  const a=wins[0]!.value;
  expect((await emailIdentity(db,a.accessToken,a.sessionId)).role).toBe('ANALYST');
  const b=await redeem(await request(email,workspace),{password});
  await expect(emailIdentity(db,a.accessToken,a.sessionId)).rejects.toThrow();
  await withMarketingTenant(db,organizationId,tx=>tx.settingsDocument.create({data:{
   organizationId,scope:'ORGANIZATION',scopeRef:'',values:{'security.requireMfa':true},updatedBy:'fixture'}}));
  await expect(emailIdentity(db,b.accessToken,b.sessionId)).rejects.toThrow();
 });
 it('rejects stale links and attempts to reuse an email after revocation',async()=>{
  const email=randomUUID()+'@example.org',organizationId=personalTenant(email);
  const expired=sign('mail',{tenant:organizationId,email,expires:Date.now()-1,issued:Date.now()-900001,create:true,nonce:nonce()});
  await expect(redeem(expired,{companyName:'Expired'})).rejects.toThrow();
  const first=await redeem(await request(email),{companyName:'Isolated company'});
  const old=await request(email);
  await withMarketingTenant(db,organizationId,tx=>tx.user.updateMany({where:{organizationId},data:{sessionsRevokedAt:new Date()}}));
  await expect(redeem(old)).rejects.toThrow();
  await withMarketingTenant(db,organizationId,tx=>tx.user.updateMany({where:{organizationId},data:{email:'changed@example.org'}}));
  await expect(emailIdentity(db,first.accessToken,first.sessionId)).rejects.toThrow();
 });
 it('denies expired, revoked and unknown invitations without returning an account signal',async()=>{
  const organizationId=randomUUID(),workspace=sign('workspace',organizationId),email=randomUUID()+'@example.org';
  vi.stubEnv('MARKETING_EMAIL_TENANTS',organizationId);
  await withMarketingTenant(db,organizationId,async tx=>{
   await tx.organization.create({data:{id:organizationId,name:'Private company'}});
   await tx.user.create({data:{organizationId,email,name:'Invitee',role:'ANALYST',invitedAt:new Date(0)}});
  });
  expect(await request(email,workspace)).toBe('');
  expect(await request('not-invited@example.org',workspace)).toBe('');
  await withMarketingTenant(db,organizationId,tx=>tx.user.updateMany({where:{organizationId},data:{invitedAt:new Date()}}));
  const ticket=await request(email,workspace);
  await withMarketingTenant(db,organizationId,tx=>tx.user.updateMany({where:{organizationId},data:{disabledAt:new Date()}}));
  await expect(redeem(ticket)).rejects.toThrow();
 });
});
