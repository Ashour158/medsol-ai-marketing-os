import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {X6ChannelOperations} from './x6-channel-operations.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('X6 tenant channel boundaries',()=>{
 it('rehearses only consented handoffs and independently reviewed proposals',async()=>{
 const db=new PrismaClient(),org='x6-'+randomUUID(),other='x6-other-'+randomUUID();
 try{
 await db.organization.createMany({data:[{id:org,name:'X6 fixture'},{id:other,name:'Other'}]});
 async function actor(organizationId:string){const u=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{organizationId,email:randomUUID()+'@example.invalid',name:'Admin',role:'ADMIN',oidcSubject:randomUUID()}}));const i={organizationId,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,i);return i;}
 const maker=await actor(org),reviewer=await actor(org),foreign=await actor(other),x=new X6ChannelOperations(integrationRuntime);
 const payload={name:'Fixture',email:'a@example.test',company:'Fixture',source:'Manual fixture',ownerId:maker.userId};
 const unqualified=await x.lead(maker,payload);
 await expect(x.leadAction(maker,unqualified.id,{expectedVersion:unqualified.version,action:'MOVE',stage:'MQL'})).rejects.toThrow();
 await expect(x.lead(maker,{...payload,email:'A@EXAMPLE.TEST'})).rejects.toThrow();
 const l=await x.lead(maker,{...payload,email:'b@example.test',consentEvidence:'Fixture consent recorded'});
 await expect(x.leadAction(foreign,l.id,{expectedVersion:l.version,action:'MOVE',stage:'MQL'})).rejects.toThrow();
 const qualified=await x.leadAction(maker,l.id,{expectedVersion:l.version,action:'MOVE',stage:'MQL'});
 const handed=await x.leadAction(maker,l.id,{expectedVersion:qualified.version,action:'HANDOFF'});
 expect(handed.handoff).toMatchObject({status:'SIMULATED_ACKNOWLEDGED',externalEffectsAuthorized:false});
 await expect(x.leadAction(maker,l.id,{expectedVersion:handed.version,action:'HANDOFF'})).rejects.toThrow();
 const revoked=await x.leadAction(maker,l.id,{expectedVersion:handed.version,action:'REVOKE_CONSENT'});expect(revoked.consentEvidence).toBeNull();
 expect((await x.leads(foreign)).leads).toHaveLength(0);
 const snap=await x.snapshot(maker,{url:'https://example.test/page',html:'<img src="x">',ownedAttestation:true});
 const task=await x.webTask(maker,snap.id,{expectedVersion:snap.version,assignee:maker.userId,estimateMinutes:60});expect(task.task.id).toBeTruthy();
 await expect(x.webTask(maker,snap.id,{expectedVersion:snap.version,assignee:maker.userId,estimateMinutes:60})).rejects.toThrow();
 const p=await x.adProposal(maker,{accountRef:'fixture-account',campaignRef:'fixture-campaign',action:'CREATIVE_TEST',rationale:'Fixture fatigue',days:7,plannedMinor:8000});
 const decision={expectedVersion:p.version,decision:'APPROVED',rationale:'Independent fixture recommendation'};
 await expect(x.adDecision(maker,p.id,decision)).rejects.toThrow();
 const reviewed=await x.adDecision(reviewer,p.id,decision);
 expect(reviewed).toMatchObject({status:'ADVISORY_ACCEPTED_NOT_APPLIED',applied:false,externalEffectsAuthorized:false});
 expect(await x.benchmark(maker,{provider:'SIMULATION',model:'fixture',allowFallback:false})).toMatchObject({realCalls:0,externalEffectsAuthorized:false});
 }finally{await db.$disconnect();}
 },60000);
});
