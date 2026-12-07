import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {AuthSessionService,revokeUserSessionsInTransaction} from './auth-session.service.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('sign out everywhere blocks still-valid identity-provider tokens',()=>{
 it('refuses a new session from a token issued before the revocation and records sign-in evidence',async()=>{
  const db=new PrismaClient(),org='sess-wm-'+randomUUID(),userId='u-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'Session watermark'}});
   await withMarketingTenant(db,org,tx=>tx.user.create({data:{id:userId,organizationId:org,email:userId+'@example.invalid',name:'U',role:'VIEWER',oidcSubject:'sub-'+userId}}));
   const sessions=new AuthSessionService(integrationRuntime),exp=()=>Date.now()+600_000;
   const issuedBefore=new Date(Date.now()-60_000);
   const first=await sessions.register(org,userId,exp(),true,{issuedAt:issuedBefore});
   const row=await withMarketingTenant(db,org,tx=>tx.authSession.findFirstOrThrow({where:{organizationId:org,id:first.sessionId}}));
   expect(row.signInAt?.getTime()).toBe(issuedBefore.getTime());
   await withMarketingTenant(integrationRuntime,org,tx=>revokeUserSessionsInTransaction(tx,org,[userId],{signOutEverywhere:true}));
   await expect(sessions.register(org,userId,exp(),true,{issuedAt:issuedBefore})).rejects.toThrow('signed out everywhere');
   await expect(sessions.register(org,userId,exp(),true,{})).rejects.toThrow('signed out everywhere');
   const fresh=await sessions.register(org,userId,exp(),true,{authTime:new Date(Date.now()+1000)});
   expect(fresh.sessionId).toMatch(/^[0-9a-f-]{36}$/);
   expect(await withMarketingTenant(db,org,tx=>tx.authSession.count({where:{organizationId:org,userId,revokedAt:null}}))).toBe(1);
  }finally{
   await db.authSession.deleteMany({where:{organizationId:org}}).catch(()=>undefined);
   await db.user.deleteMany({where:{organizationId:org}}).catch(()=>undefined);
   await db.organization.deleteMany({where:{id:org}}).catch(()=>undefined);
   await db.$disconnect();
  }
 },60000);
});
