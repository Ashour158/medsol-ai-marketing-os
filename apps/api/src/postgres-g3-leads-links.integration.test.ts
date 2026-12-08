import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import {TrackingLinkOperations} from './tracking-links.service.js';
import {LeadCaptureOperations} from './lead-capture.service.js';
import {RevenueBriefOperations} from './revenue-brief.service.js';
import {LeadRateLimiter,consentDigest} from './lead-capture.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const CONSENT='We may call or message you about this enquiry only.';
const settings=async()=>({'growth.allowedLinkDomains':['example.com'],'growth.leadConsentText':CONSENT});
async function tenant(db:PrismaClient,tag:string){
 const organizationId='g3-'+tag+'-'+randomUUID();
 await db.organization.create({data:{id:organizationId,name:'G3 '+tag}});
 const user=await db.user.create({data:{organizationId,name:'Owner '+tag,role:'ADMIN',email:tag+'-'+randomUUID()+'@example.invalid',oidcSubject:'sub-'+randomUUID()}});
 const objective=await db.marketingObjective.create({data:{organizationId,name:'Objective',description:'G3'}});
 const campaign=await db.campaign.create({data:{organizationId,code:'g3-'+randomUUID(),name:'Leads',objectiveId:objective.id}});
 return {organizationId,campaignId:campaign.id,identity:{organizationId,userId:user.id,subject:user.oidcSubject!,email:user.email,role:user.role} as never};
}
describe.skipIf(!enabled)('G3 WF94/WF95 leads and links on PostgreSQL',()=>{
 it('derives tenant from the code, dedupes, requires consent, counts visits and enforces RLS',async()=>{
  const db=new PrismaClient();await db.$connect();
  const role='g3_rls_'+randomUUID().replaceAll('-','').slice(0,20);
  const A=await tenant(db,'a'),B=await tenant(db,'b');
  try{
   const links=new TrackingLinkOperations(integrationRuntime,undefined,settings),leads=new LeadCaptureOperations(integrationRuntime,new LeadRateLimiter(100,100),settings);
   await expect(links.create(A.identity,{campaignId:A.campaignId,channel:'instagram',destinationUrl:'https://evil.io/x'})).rejects.toThrow(/approved/);
   await expect(links.create(A.identity,{campaignId:B.campaignId,channel:'instagram',destinationUrl:'https://example.com/x'})).rejects.toThrow(/Campaign not found/);
   const link=await links.create(A.identity,{campaignId:A.campaignId,channel:'facebook',adRef:'AD1',variant:'A',destinationUrl:'https://www.example.com/offer'});
   expect(link.code).toMatch(/^[A-Za-z0-9]{12}$/);
   const v=await links.visit(link.code,'Mozilla/5.0 (iPhone) Safari');
   expect(v.redirectUrl).toBe('https://www.example.com/offer?utm_source=facebook&utm_medium=paid&utm_campaign='+A.campaignId+'&utm_content=ad-AD1.A');
   await links.visit(link.code,'Googlebot/2.1');
   const form=await links.form(link.code);
   expect(form).toMatchObject({available:true,consentText:CONSENT,consentDigest:consentDigest(CONSENT)});
   expect(JSON.stringify(form)).not.toContain(A.organizationId);
   const body={name:'Sara Ali',phone:'+20 100 123 4567',consent:true,consentDigest:consentDigest(CONSENT)};
   await expect(leads.submit(link.code,{...body,consent:false},'c1')).rejects.toThrow(/Consent/);
   await expect(leads.submit(link.code,{...body,organizationId:B.organizationId},'c1')).rejects.toThrow(/Unexpected/);
   await expect(leads.submit(link.code,{...body,consentDigest:consentDigest('old text')},'c1')).rejects.toThrow(/consent text has changed/);
   expect(await leads.submit(link.code,{...body,website:'spam'},'c1')).toMatchObject({accepted:true});
   expect(await leads.submit(link.code,body,'c1')).toMatchObject({accepted:true});
   expect(await leads.submit(link.code,{...body,name:'Sara again'},'c2')).toMatchObject({accepted:true});
   await expect(leads.submit('ZZZZZZZZZZZZ',body,'c1')).rejects.toThrow(/not found/);
   const listA=await leads.list(A.identity);
   expect(listA.leads).toHaveLength(1);
   expect(listA.leads[0]).toMatchObject({name:'Sara Ali',phone:'+201001234567',origin:'REAL',simulated:false,source:{linkId:link.id,channel:'facebook',adRef:'AD1',variant:'A'}});
   expect((await leads.list(B.identity)).leads).toHaveLength(0);
   const rec=await withMarketingTenant(db,A.organizationId,tx=>tx.marketingLeadRecord.findFirst({where:{organizationId:A.organizationId,source:'LINK:'+link.id}}));
   expect(rec?.consentEvidence).toContain('MARKETING_FOLLOW_UP');
   expect(await db.auditEvent.count({where:{organizationId:A.organizationId,action:'WF94_LEAD_CAPTURED'}})).toBe(1);
   expect(await db.outboxEvent.count({where:{organizationId:A.organizationId,eventType:'growth.lead.captured'}})).toBe(1);
   const listed=await links.list(A.identity);expect(listed.links[0]).toMatchObject({visits:1,botVisits:1});
   await db.$executeRawUnsafe(`INSERT INTO "MarketingMetricObservation" ("id","organizationId","campaignId","sourceSystem","sourceRecordId","metricKey","value","currency","observedAt","sourceReference","status","submittedBy","reviewedBy","reviewedAt") VALUES
    ('${randomUUID()}','${A.organizationId}','${A.campaignId}','MANUAL_EXPORT','s1','spend_micros',50000000,'USD',now(),'internal:g3','REVIEWED','x','y',now()),
    ('${randomUUID()}','${A.organizationId}','${A.campaignId}','MANUAL_EXPORT','s2','spend_micros',900000000,'EGP',now(),'internal:g3','QUARANTINED','x',NULL,NULL)`);
   const brief=await new RevenueBriefOperations(integrationRuntime).brief(A.identity);
   const camp=brief.rows.find(r=>r.level==='CAMPAIGN')!;
   expect(camp).toMatchObject({visits:1,leads:1,costPerLead:[{currency:'USD',micros:'50000000'}]});
   expect(camp.labels).toEqual(expect.arrayContaining(['UNREVIEWED_SPEND','MULTI_CURRENCY_NOT_CONVERTED']));
   expect((await new RevenueBriefOperations(integrationRuntime).brief(B.identity)).rows).toEqual([]);
   // RLS with a non-BYPASSRLS role
   await db.$executeRawUnsafe('CREATE ROLE "'+role+'" NOLOGIN');
   await db.$executeRawUnsafe('GRANT SELECT ON "MarketingTrackingLink","MarketingLeadCapture","MarketingTrackingLinkVisitDay" TO "'+role+'"');
   const q=(tenant:string|null,code:string|null,table:string)=>db.$transaction(async tx=>{
    await tx.$executeRawUnsafe('SET LOCAL ROLE "'+role+'"');
    if(tenant)await tx.$queryRawUnsafe("SELECT set_config('app.marketing_tenant_id',$1,true)",tenant);
    if(code)await tx.$queryRawUnsafe("SELECT set_config('app.marketing_link_code',$1,true)",code);
    return tx.$queryRawUnsafe<Array<{organizationId:string}>>('SELECT "organizationId" FROM "'+table+'"');
   });
   expect(await q(null,null,'MarketingTrackingLink')).toEqual([]);
   expect(await q(B.organizationId,null,'MarketingTrackingLink')).toEqual([]);
   expect(await q(null,link.code,'MarketingTrackingLink')).toEqual([{organizationId:A.organizationId}]);
   expect(await q(null,link.code,'MarketingLeadCapture')).toEqual([]);
   expect(await q(B.organizationId,null,'MarketingLeadCapture')).toEqual([]);
   expect(await q(A.organizationId,null,'MarketingLeadCapture')).toHaveLength(1);
   expect(await q(null,null,'MarketingTrackingLinkVisitDay')).toEqual([]);
   const forced=await db.$queryRawUnsafe<Array<{n:number}>>(`SELECT count(*)::int n FROM pg_class WHERE relname IN ('MarketingTrackingLink','MarketingTrackingLinkVisitDay','MarketingLeadCapture') AND relrowsecurity AND relforcerowsecurity`);
   expect(forced[0]!.n).toBe(3);
   // erasure
   await leads.erase(A.identity,listA.leads[0]!.id);
   const erased=(await leads.list(A.identity)).leads[0]!;
   expect(erased).toMatchObject({name:null,phone:null,email:null,erased:true});
  }finally{
   await db.$executeRawUnsafe('DROP ROLE IF EXISTS "'+role+'"').catch(()=>undefined);
   await db.$disconnect();
  }
 },60000);
});
