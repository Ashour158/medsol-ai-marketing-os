import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {EmailDeliveryFeedbackService} from './connectors/email-delivery-feedback.service.js';
import {withMarketingTenant} from './prisma.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('E31 signed provider feedback persists suppression in PostgreSQL',()=>{
 it('a signed Mailgun bounce inserts a provider-webhook suppression row; a token replay with a new event id is refused',async()=>{
  const db=new PrismaClient(),org='e31-fix-'+randomUUID(),brandId=randomUUID(),contactId=randomUUID(),user='e31-user-'+randomUUID();
  const ref='mref_'+randomUUID().replace(/-/g,'').slice(0,20);
  try{
   await db.organization.create({data:{id:org,name:'E31 fix'}});
   await withMarketingTenant(db,org,async tx=>{
    await tx.brand.create({data:{id:brandId,organizationId:org,slug:'e31-'+brandId.slice(0,8),name:'E31',createdBy:user}});
    await tx.marketingSyntheticContact.create({data:{id:contactId,organizationId:org,brandId,createdBy:user,
     syntheticRecipientRef:'internal:synthetic-recipient/'+createHash('sha256').update(contactId).digest('hex')}});
    await tx.commandReceipt.create({data:{organizationId:org,commandId:'email-live:'+ref,commandType:'EmailProviderMessage',correlationId:'e31-fix',
     status:'PROVIDER_ACCEPTED',response:{contactId}}});
   });
   const svc=new EmailDeliveryFeedbackService(integrationRuntime);
   const route='route_'+randomUUID().replace(/-/g,''),key='mailgun-signing-key-for-test';
   svc.env={MARKETING_EMAIL_WEBHOOK_ROUTES:JSON.stringify({[route]:{organizationId:org,provider:'mailgun'}}),MARKETING_MAILGUN_WEBHOOK_SIGNING_KEY:key};
   const now=Date.now(),ts=String(Math.floor(now/1000)),token=randomUUID().replace(/-/g,'')+'abcdef';
   const body=(id:string,event:Record<string,unknown>)=>Buffer.from(JSON.stringify({
    signature:{timestamp:ts,token,signature:createHmac('sha256',key).update(ts+token).digest('hex')},
    'event-data':{id,...event,'user-variables':{medsol_ref:ref}}}));
   const first=await svc.receive('mailgun',route,body('ev-1',{event:'failed',severity:'permanent'}),{},now);
   expect(first).toMatchObject({applied:1,unmatched:0,replayRejected:false});
   const rows=await withMarketingTenant(db,org,tx=>tx.marketingSyntheticConsent.findMany({where:{organizationId:org,contactId}}));
   expect(rows).toHaveLength(1);
   expect(rows[0]).toMatchObject({action:'SIMULATED_HARD_BOUNCE',channel:'EMAIL',sequence:1,recordedBy:'system:email-webhook'});
   expect(rows[0]!.evidenceRef).toMatch(/^provider-webhook\/[a-f0-9]{64}$/);
   const replay=await svc.receive('mailgun',route,body('ev-2-new-id',{event:'complained'}),{},now);
   expect(replay).toMatchObject({applied:0,replayRejected:true});
   expect(await withMarketingTenant(db,org,tx=>tx.marketingSyntheticConsent.count({where:{organizationId:org,contactId}}))).toBe(1);
   // The widened constraint still refuses arbitrary provenance.
   await expect(withMarketingTenant(db,org,tx=>tx.marketingSyntheticConsent.create({data:{id:randomUUID(),organizationId:org,contactId,
    channel:'EMAIL',action:'SIMULATED_OPT_IN',sequence:2,evidenceRef:'provider-webhook/'+'a'.repeat(64),recordedBy:user}}))).rejects.toThrow();
  }finally{await db.$disconnect();}
 },60000);
});
