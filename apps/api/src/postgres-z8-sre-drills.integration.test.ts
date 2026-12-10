import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {OutboxPublisherService,type EventTransport,type PublishedEvent} from './outbox-publisher.service.js';
import {InboxService} from './inbox.service.js';
import {MotionStudioService} from './motion-studio.service.js';
import {withMarketingTenant} from './prisma.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/**
 * Close-out Z8 (E26): SRE drills as repeatable tests. Each drill reproduces a failure on purpose and proves the
 * recovery path: lease takeover after a crashed worker, outbox redelivery with exactly-once effect, a crashed
 * render reclaimed and fenced, and a full backup restored into a fresh database with every FORCE RLS guarantee.
 */
describe.skipIf(!enabled)('Close-out Z8 SRE drills',()=>{
 const db=new PrismaClient();
 const org='z8-'+randomUUID();
 const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
 beforeAll(async()=>{await db.organization.create({data:{id:org,name:'Z8 drills'}});});
 afterAll(async()=>{await db.$disconnect();});

 it('lease takeover: a crashed worker is superseded and can no longer write',async()=>{
  const leases=new WorkflowLeaseService(integrationRuntime);
  const wf=await tx(t=>t.workflowExecution.create({data:{id:randomUUID(),organizationId:org,workflowType:'Z8_DRILL',status:'RUNNING',currentStep:'A',
   correlationId:'z8-'+randomUUID(),input:{}}}));
  const first=await leases.claim(org,wf.id,1000);
  await expect(leases.claim(org,wf.id,1000)).rejects.toThrow('active lease');
  await sleep(1100); // the first worker "crashes" and stops heartbeating
  const second=await leases.claim(org,wf.id,30000);
  expect(second.generation).toBe(first.generation+1);
  await expect(leases.assertActive(first)).rejects.toThrow('fencing token is stale');
  await expect(leases.heartbeat(first)).rejects.toThrow('lost or expired');
  await expect(leases.release(first)).rejects.toThrow('superseded');
  await leases.assertActive(second);
  await leases.release(second);
 });

 it('outbox replay: a failed delivery is retried and a duplicate redelivery has exactly one effect',async()=>{
  const outbox=new OutboxPublisherService(integrationRuntime),inbox=new InboxService(integrationRuntime);
  const eventId='z8-evt-'+randomUUID(),eventType='Z8DrillEvent-'+randomUUID();
  await tx(t=>t.outboxEvent.create({data:{organizationId:org,eventId,eventType,aggregateType:'Drill',aggregateId:'a1',payload:{n:1},correlationId:'z8'}}));
  const effects:string[]=[];
  let failNext=true;
  const transport:EventTransport={async publish(e:PublishedEvent){
   if(failNext){failNext=false;throw new Error('Simulated broker outage');}
   const r=await inbox.begin(e.organizationId,'z8-consumer',e.eventId);
   if(!r.duplicate){effects.push(e.eventId);await inbox.complete(e.organizationId,r.id);}
  }};
  expect(await outbox.publishBatch(transport,1,[eventType])).toMatchObject({published:0,failed:1});
  let row=await tx(t=>t.outboxEvent.findFirstOrThrow({where:{organizationId:org,eventId}}));
  expect(row).toMatchObject({publishedAt:null,attempts:1,lastError:'Simulated broker outage'});
  await tx(t=>t.outboxEvent.update({where:{id:row.id},data:{nextAttemptAt:new Date(Date.now()-1000)}})); // backoff elapsed
  expect(await outbox.publishBatch(transport,1,[eventType])).toMatchObject({published:1,failed:0});
  // Crash between delivery and the "published" mark: the event is delivered again.
  await tx(t=>t.outboxEvent.update({where:{id:row.id},data:{publishedAt:null,publishingAt:null,nextAttemptAt:null}}));
  expect(await outbox.publishBatch(transport,1,[eventType])).toMatchObject({published:1});
  expect(effects).toEqual([eventId]); // the inbox de-duplicates: one effect
  row=await tx(t=>t.outboxEvent.findFirstOrThrow({where:{organizationId:org,eventId}}));
  expect(row.publishedAt).not.toBeNull();
 },30_000);

 it('crashed render: an expired render lease is reclaimed, and a changed storyboard fails it safely',async()=>{
  const motion=new MotionStudioService(integrationRuntime);
  const brand=await tx(t=>t.brand.create({data:{organizationId:org,slug:'z8-'+randomUUID().slice(0,6),name:'Z8',createdBy:'drill'}}));
  const p=await tx(t=>t.motionProject.create({data:{organizationId:org,brandId:brand.id,title:'Drill',storyboard:{shots:[]},storyboardDigest:'sha256:'+'1'.repeat(64),createdBy:'drill'}}));
  const job=await tx(t=>t.motionRenderJob.create({data:{organizationId:org,projectId:p.id,projectVersion:1,storyboardDigest:'sha256:'+'0'.repeat(64),format:'SQUARE',
   proof:true,status:'RENDERING',leaseExpiresAt:new Date(Date.now()-60000),requestedBy:'drill'}}));
  await expect(motion.runDueRenders(org)).rejects.toThrow('storyboard changed');
  const after=await tx(t=>t.motionRenderJob.findFirstOrThrow({where:{id:job.id}}));
  expect(after).toMatchObject({status:'FAILED',leaseExpiresAt:null});
  expect(after.error).toContain('storyboard changed');
  expect(await motion.runDueRenders(org)).toEqual({rendered:0}); // nothing left to reclaim
 });

 it('backup and restore: a dump restored into a fresh database keeps data and FORCE RLS on every tenant table',async ctx=>{
  const url=process.env.DATABASE_URL??'';
  try{execFileSync('pg_dump',['--version']);}catch{ctx.skip();}
  const dir=mkdtempSync(join(tmpdir(),'z8-backup-')),file=join(dir,'backup.dump');
  const target='z8_restore_'+randomUUID().replace(/-/g,'').slice(0,12);
  const targetUrl=url.replace(/\/[^/?]+(\?|$)/,'/'+target+'$1');
  const forced=(u:string)=>execFileSync('psql',[u.split('?')[0]!,'-Atc',"SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relforcerowsecurity"]).toString().trim();
  const orgs=(u:string)=>execFileSync('psql',[u.split('?')[0]!,'-Atc',`SELECT count(*) FROM "Organization" WHERE id='${org}'`]).toString().trim();
  try{
   try{execFileSync('pg_dump',['-Fc','-f',file,url.split('?')[0]!],{stdio:'pipe'});}
   catch(e){if(/version mismatch/i.test(String((e as {stderr?:Buffer}).stderr??'')))ctx.skip();throw e;}
   execFileSync('psql',[url.split('?')[0]!,'-qc',`CREATE DATABASE ${target}`]);
   // A newer pg_dump (e.g. 17) writes settings an older server (e.g. 16) rejects, such as transaction_timeout.
   // Restore through SQL and drop only settings the target server does not know, as an operator would.
   const sql=execFileSync('pg_restore',['-f','-',file],{maxBuffer:512*1024*1024}).toString();
   const known=new Set(execFileSync('psql',[targetUrl.split('?')[0]!,'-Atc','SELECT name FROM pg_settings']).toString().split('\n').filter(Boolean));
   const cleaned=sql.split('\n').filter(line=>{const m=/^SET (\w+) =/.exec(line);return !m||known.has(m[1]!);}).join('\n');
   execFileSync('psql',['-q','-v','ON_ERROR_STOP=1','-d',targetUrl.split('?')[0]!],{input:cleaned,stdio:['pipe','pipe','pipe'],maxBuffer:512*1024*1024});
   expect(forced(targetUrl)).toBe(forced(url));
   expect(Number(forced(targetUrl))).toBeGreaterThanOrEqual(128);
   expect(orgs(targetUrl)).toBe('1');
   const migrations=(u:string)=>execFileSync('psql',[u.split('?')[0]!,'-Atc','SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL']).toString().trim();
   expect(migrations(targetUrl)).toBe(migrations(url));
  }finally{
   try{execFileSync('psql',[url.split('?')[0]!,'-qc',`DROP DATABASE IF EXISTS ${target} WITH (FORCE)`]);}catch{/* best effort */}
   rmSync(dir,{recursive:true,force:true});
  }
 },120_000);
});
