// Blueprint: WF32
import {describe,expect,it} from 'vitest';
import type {PrismaService} from './prisma.service.js';
import {GrowthLeadsController} from './controllers/growth-leads.controller.js';
import {consentDigest} from './lead-capture.js';

/** Any store access at all throws, so a refusal that never reaches the database is visible. */
function untouchable(){
 const touched:string[]=[];
 const db=new Proxy({},{get(_target,property){touched.push(String(property));throw new Error('store touched: '+String(property));}});
 return{db:db as unknown as PrismaService,touched};
}
const code='AbCdEf123456';
const consentText='I agree to be contacted about my enquiry.';
const consented={name:'Nour Hassan',phone:'+201005550123',email:'nour@example.com',consent:true,
 consentDigest:consentDigest(consentText),formDigest:'sha256:'+'1'.repeat(64)};

describe('WF32 public hosted intake endpoint',()=>{
 it('refuses a submission without consent and never opens the store',async()=>{
  const{db,touched}=untouchable(),controller=new GrowthLeadsController(db);
  for(const [i,consent] of [undefined,false,null,'true',1].entries()){
   await expect(controller.k(code,{...consented,consent},'no-consent-'+i))
    .rejects.toThrow('Consent is required to submit this form');
  }
  await expect(controller.k(code,{name:'Nour Hassan',phone:'+201005550123'},'no-consent-empty'))
   .rejects.toThrow('Consent is required to submit this form');
  await expect(controller.k(code,{...consented,consentDigest:'I agree'},'bad-digest'))
   .rejects.toThrow('Consent text reference required');
  expect(touched).toEqual([]);
 });

 it('reaches the store only once consent is asserted, so the refusal is the consent gate and not a dead route',async()=>{
  const{db,touched}=untouchable(),controller=new GrowthLeadsController(db);
  await expect(controller.k(code,consented,'consented')).rejects.toThrow('store touched: $transaction');
  expect(touched).toEqual(['$transaction']);
 });

 it('serves the hosted page only for a well-formed unguessable link code',async()=>{
  const{db,touched}=untouchable(),controller=new GrowthLeadsController(db);
  await expect(controller.j('short')).rejects.toThrow('Link not found');
  await expect(controller.j('has/slash')).rejects.toThrow('Link not found');
  expect(touched).toEqual([]);
  await expect(controller.j(code)).rejects.toThrow('store touched: $transaction');
 });
});
