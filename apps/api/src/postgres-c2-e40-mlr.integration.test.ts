import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {GovernedProfileService} from './k6-profiles.service.js';
import {ComplianceService} from './k6.service.js';
import {STARTER_RULEBOOKS} from './k6-compliance.js';
import {cadenceSignals} from './agent-cadence.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const DAY=86_400_000;

/** Close-out round 2 (E40): formal MLR rounds gate approval; regulator filings are tracked, audited and escalate when overdue. */
describe.skipIf(!enabled)('Close-out round 2 E40 PostgreSQL: MLR annotation rounds and regulator submissions',()=>{
 it('blocks approval on open must-fix comments, binds fixes to new content and tracks filings per tenant',async()=>{
  const db=new PrismaClient();
  const a='e40-a-'+randomUUID(),b='e40-b-'+randomUUID();
  const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const author=mk('ADMIN'),reviewer=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
  try{
   await db.organization.createMany({data:[{id:a,name:'E40 A'},{id:b,name:'E40 B'}]});
   await db.user.createMany({data:[author,reviewer,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [author,reviewer,viewer,foreign])await hydrateIdentityForTest(db,u);
   const c=new ComplianceService(integrationRuntime,new GovernedProfileService(integrationRuntime));
   const rb=await c.saveRulebook(author,{expectedVersion:0,rulebook:{...STARTER_RULEBOOKS[0],validatedBy:'Dr Reviewer, regulatory affairs'}});
   await c.submitRulebook(author,rb.id);await c.decideRulebook(reviewer,rb.id,{decision:'APPROVED'});
   const ref=await c.addClaimRef(author,{claimText:'Reduces pain scores',referenceType:'STUDY',citation:'Study ABC 2024',validUntil:'2099-12-31'});
   const sel={jurisdiction:'US',productType:'RX_DRUG',audience:'PROFESSIONAL'};
   const content={headline:'Relief for adults',body:'Indicated for adults.',claims:[{text:'Reduces pain scores',claimRefId:ref.id}],
    sections:{indication:'Approved indication text here.',safetyInformation:'Important safety information text.',prescribingInformationRef:'See full prescribing information.',
     references:'1. Study ABC 2024.',audienceStatement:'For healthcare professionals only.'}};
   const mat=await c.saveMaterial(author,{...sel,title:'HCP flyer',content});
   await expect(c.annotate(reviewer,mat.id,{anchor:'headline',comment:'Too early',reviewRole:'LEGAL',severity:'MUST_FIX'})).rejects.toThrow('in review');
   await c.submitMaterial(author,mat.id);

   // Round 1: the author cannot review their own material; a viewer cannot comment; a foreign tenant cannot see it.
   await expect(c.annotate(author,mat.id,{anchor:'headline',comment:'Self review',reviewRole:'LEGAL',severity:'SUGGESTION'})).rejects.toThrow('author');
   await expect(c.annotate(viewer,mat.id,{anchor:'headline',comment:'Viewer',reviewRole:'LEGAL',severity:'SUGGESTION'})).rejects.toThrow('claims:review');
   await expect(c.annotate(reviewer,mat.id,{anchor:'headline',comment:'Bad role',reviewRole:'SALES',severity:'MUST_FIX'})).rejects.toThrow('reviewRole');
   const must=await c.annotate(reviewer,mat.id,{anchor:'claims[0]',comment:'Qualify the pain-score claim with the study population',reviewRole:'MEDICAL',severity:'MUST_FIX'});
   const sugg=await c.annotate(reviewer,mat.id,{anchor:'headline',comment:'Consider a softer headline',reviewRole:'LEGAL',severity:'SUGGESTION'});
   await expect(c.annotations(foreign,mat.id)).rejects.toThrow('not found');
   let view=await c.annotations(reviewer,mat.id);
   expect(view.summary).toMatchObject({rounds:1,open:2,openMustFix:1,approvable:false,openByRole:{MEDICAL:1,LEGAL:1,REGULATORY:0}});
   expect(view.annotations.every(x=>x.onCurrentContent)).toBe(true);

   // Approval is blocked while a must-fix is open; a must-fix cannot be waived or "resolved" without a content change.
   await expect(c.decideMaterial(reviewer,mat.id,{decision:'APPROVED',humanChecksConfirmed:true})).rejects.toThrow('must-fix');
   await expect(c.annotationAction(reviewer,must.id,{action:'WONT_FIX',note:'Fine as is',expectedVersion:1})).rejects.toThrow('cannot be waived');
   await expect(c.annotationAction(author,must.id,{action:'RESOLVE',note:'Done',expectedVersion:1})).rejects.toThrow('Change the material first');
   await expect(c.annotationAction(viewer,sugg.id,{action:'WONT_FIX',note:'Viewer waive',expectedVersion:1})).rejects.toThrow('compliance:view');
   expect((await c.annotationAction(reviewer,sugg.id,{action:'WONT_FIX',note:'Headline accepted',expectedVersion:1})).status).toBe('WONT_FIX');
   await expect(c.annotationAction(reviewer,sugg.id,{action:'REOPEN',note:'Stale',expectedVersion:1})).rejects.toThrow('changed');
   expect((await c.decideMaterial(reviewer,mat.id,{decision:'REJECTED',rationale:'See MLR comments'})).status).toBe('REJECTED');

   // Round 2: the author revises, cannot resubmit until the must-fix is resolved, then resolves it against the new content.
   const fixed={...content,claims:[{text:'Reduces pain scores in adults with chronic back pain',claimRefId:ref.id}]};
   const rev=await c.saveMaterial(author,{...sel,id:mat.id,expectedVersion:mat.version,title:'HCP flyer',content:fixed});
   expect(rev.status).toBe('READY_FOR_REVIEW');
   await expect(c.submitMaterial(author,mat.id)).rejects.toThrow('Resolve the 1 open must-fix');
   expect((await c.annotationAction(author,must.id,{action:'RESOLVE',note:'Population added to the claim',expectedVersion:1})).status).toBe('RESOLVED');
   await c.submitMaterial(author,mat.id);
   view=await c.annotations(reviewer,mat.id);
   expect(view.currentRound).toBe(rev.version);expect(view.summary).toMatchObject({open:0,openMustFix:0,approvable:true});
   expect(view.annotations.find(x=>x.id===must.id)!.onCurrentContent).toBe(false);
   const approved=await c.decideMaterial(reviewer,mat.id,{decision:'APPROVED',humanChecksConfirmed:true});
   expect(approved.status).toBe('APPROVED');

   // Regulator submissions: only approved content; records only; audited transitions with deadlines.
   await expect(c.recordSubmission(reviewer,{materialId:mat.id,authority:'FDA OPDP',submittedAt:new Date(Date.now()+DAY).toISOString()})).rejects.toThrow('future');
   await expect(c.recordSubmission(viewer,{materialId:mat.id,authority:'FDA OPDP'})).rejects.toThrow('compliance:manage');
   await expect(c.recordSubmission(reviewer,{materialId:mat.id,authority:'FDA OPDP',organizationId:b})).rejects.toThrow('organizationId');
   const sub=await c.recordSubmission(reviewer,{materialId:mat.id,authority:'FDA OPDP',submissionType:'NOTIFICATION',reference:'2253-0001'});
   expect(sub).toMatchObject({status:'SUBMITTED',approvalCode:approved.approvalCode,contentDigest:approved.contentDigest,recordOnly:true,externalEffectsAuthorized:false,overdue:false});
   await expect(c.submissionStatus(reviewer,sub.id,{status:'QUERIED',note:'Authority asked for the study population',expectedVersion:1})).rejects.toThrow('deadline');
   await expect(c.submissionStatus(reviewer,sub.id,{status:'BOGUS',note:'x x x',expectedVersion:1})).rejects.toThrow('status must be');
   const queried=await c.submissionStatus(reviewer,sub.id,{status:'QUERIED',note:'Authority asked for the study population',dueAt:new Date(Date.now()-DAY).toISOString(),expectedVersion:1});
   expect(queried).toMatchObject({status:'QUERIED',overdue:true});
   const signals=await withMarketingTenant(db as any,a,tx=>cadenceSignals(tx,a));
   expect(signals.find(s=>s.sourceId===sub.id)).toMatchObject({section:'compliance',severity:'CRITICAL',permission:'compliance:view'});
   expect(await withMarketingTenant(db as any,b,tx=>cadenceSignals(tx,b)).then(s=>s.some(x=>x.sourceId===sub.id))).toBe(false);
   await expect(c.submissionStatus(reviewer,sub.id,{status:'CLEARED',note:'Skip the response',expectedVersion:2})).rejects.toThrow('cannot become CLEARED');
   await c.submissionStatus(reviewer,sub.id,{status:'SUBMITTED',note:'Response filed',dueAt:new Date(Date.now()+30*DAY).toISOString(),expectedVersion:2});
   const cleared=await c.submissionStatus(reviewer,sub.id,{status:'CLEARED',note:'No objection received',expectedVersion:3});
   expect(cleared).toMatchObject({status:'CLEARED',dueAt:null,overdue:false});
   expect((cleared.history as {to:string}[]).map(h=>h.to)).toEqual(['SUBMITTED','QUERIED','SUBMITTED','CLEARED']);
   await expect(c.submissionStatus(reviewer,sub.id,{status:'QUERIED',note:'Late query',dueAt:new Date().toISOString(),expectedVersion:4})).rejects.toThrow('cannot become');
   expect((await c.submissions(foreign)).submissions).toHaveLength(0);
   expect((await c.submissions(reviewer,{materialId:mat.id})).submissions).toHaveLength(1);

   const actions=await withMarketingTenant(db as any,a,tx=>tx.auditEvent.findMany({where:{organizationId:a},select:{action:true}}));
   expect(actions.map(x=>x.action)).toEqual(expect.arrayContaining(['MATERIAL_ANNOTATION_ADDED','MATERIAL_ANNOTATION_WONT_FIX','MATERIAL_ANNOTATION_RESOLVE',
    'REGULATOR_SUBMISSION_RECORDED','REGULATOR_SUBMISSION_QUERIED','REGULATOR_SUBMISSION_CLEARED']));
  }finally{
   await db.$disconnect();
  }
 },60_000);
});
