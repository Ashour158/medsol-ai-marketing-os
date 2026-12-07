import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {SocialInboxService} from './social-inbox.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
/** WF93: idempotent simulation ingestion, buyer tags + lead candidates, gate-blocked SIMULATED replies, template maker≠checker, RLS. */
describe.skipIf(!enabled)('G2 WF93 PostgreSQL: unified social inbox',()=>{
 const db=new PrismaClient(),org='g2-'+randomUUID(),other='g2-other-'+randomUUID();
 afterAll(async()=>{await db.$disconnect();});
 it('ingests, tags, replies and governs templates per tenant',async()=>{
  await db.organization.createMany({data:[{id:org,name:'G2'},{id:other,name:'G2 other'}]});
  const actor=async(o:string)=>{const u=await withMarketingTenant(db,o,tx=>tx.user.create({data:{organizationId:o,email:randomUUID()+'@example.invalid',name:'u',role:'ADMIN',oidcSubject:randomUUID()}}));
   const i={organizationId:o,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,i);return i;};
  const maker=await actor(org),checker=await actor(org),foreign=await actor(other);
  const s=new SocialInboxService(integrationRuntime);
  s.runtime={env:{},transport:async()=>{throw new Error('no network');}};
  const first=await s.sync(maker,{source:'meta'});
  expect(first).toMatchObject({mode:'SIMULATION',created:4,externalEffectsAuthorized:false});
  expect(await s.sync(maker,{source:'meta'})).toMatchObject({created:0,newLeadCandidates:0});
  const view=await s.list(maker);
  expect(view.threads).toHaveLength(4);
  const buyers=view.threads.filter(t=>t.buyerTag==='BUYER_INTENT');
  expect(buyers.map(t=>t.channel).sort()).toEqual(['FACEBOOK','INSTAGRAM','INSTAGRAM']);
  expect(buyers.every(t=>t.leadCandidate)).toBe(true);
  expect(await withMarketingTenant(db,org,tx=>tx.outboxEvent.count({where:{organizationId:org,eventType:'SocialInboxLeadCandidate'}}))).toBe(3);
  const general=view.threads.find(t=>t.buyerTag==='GENERAL')!;
  await expect(s.tag(maker,general.id,{tag:'BUYER_INTENT',expectedVersion:general.version+1})).rejects.toThrow('changed');
  expect(await s.tag(maker,general.id,{tag:'BUYER_INTENT',expectedVersion:general.version})).toMatchObject({buyerTagSource:'HUMAN',leadCandidate:true});
  await expect(s.reply(maker,general.id,{text:'see https://x.example'})).rejects.toThrow('approved reply template');
  expect(await s.reply(maker,general.id,{text:'Thanks!'})).toMatchObject({outcome:'SIMULATED',externalEffectsAuthorized:false});
  const tpl=await s.createTemplate(maker,{name:'Price',body:'Details here: {{leadLink}}',intent:'BUYER_INTENT',autoSend:true});
  await expect(s.reply(maker,general.id,{templateId:tpl.id})).rejects.toThrow('approved');
  const sub=await s.templateAction(maker,tpl.id,'submit',{expectedVersion:1});
  await expect(s.templateAction(maker,tpl.id,'decide',{expectedVersion:sub.version,decision:'APPROVED'})).rejects.toThrow(/own submission/);
  const ok=await s.templateAction(checker,tpl.id,'decide',{expectedVersion:sub.version,decision:'APPROVED'});
  expect(ok.status).toBe('APPROVED');
  expect(await s.reply(maker,buyers[0]!.id,{templateId:tpl.id})).toMatchObject({outcome:'SIMULATED',leadLinkInserted:false});
  // Auto-send stays off without the company setting.
  expect((await s.sync(maker,{source:'tiktok'})).autoSend).toBe(0);
  // RLS / tenant isolation.
  expect((await s.list(foreign)).threads).toHaveLength(0);
  await expect(s.tag(foreign,general.id,{tag:'GENERAL',expectedVersion:1})).rejects.toThrow('not found');
  // FORCE RLS seen by a non-bypass role (the test connection itself may be a superuser).
  await db.$executeRawUnsafe(`DO $$BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='g2_rls_probe') THEN CREATE ROLE g2_rls_probe NOLOGIN NOBYPASSRLS; END IF; END$$`);
  await db.$executeRawUnsafe('GRANT SELECT ON "SocialInboxThread","SocialInboxMessage","SocialReplyTemplate" TO g2_rls_probe');
  const seen=(tenant:string)=>db.$transaction(async tx=>{await tx.$executeRawUnsafe('SET LOCAL ROLE g2_rls_probe');
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${tenant}, true)`;
   const r=await tx.$queryRaw<{n:bigint}[]>`SELECT (SELECT count(*) FROM "SocialInboxThread")+(SELECT count(*) FROM "SocialInboxMessage")+(SELECT count(*) FROM "SocialReplyTemplate") AS n`;return Number(r[0]!.n);});
  expect(await seen(other)).toBe(0);
  expect(await seen(org)).toBeGreaterThan(0);
  expect(await seen('')).toBe(0);
  const audits=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{organizationId:org,action:{startsWith:'SOCIAL_'}},select:{action:true}}));
  expect(audits.map(a=>a.action)).toEqual(expect.arrayContaining(['SOCIAL_INBOX_SYNCED','SOCIAL_INBOX_TAG_OVERRIDDEN','SOCIAL_INBOX_REPLY_SENT','SOCIAL_REPLY_TEMPLATE_SUBMIT','SOCIAL_REPLY_TEMPLATE_DECIDE']));
 },60_000);
});
