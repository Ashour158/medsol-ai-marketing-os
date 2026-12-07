import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {MarketingLearningService} from './marketing-learning.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {assertDagEvidenceCurrent,curateDagEvidence} from './r3g-dag-evidence.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe('WF84 reviewed knowledge conflict runtime gate',()=>{
 it.skipIf(!enabled)('blocks scoped disputed sources and old pins, ignores unreviewed or hidden edges, and restores retrieval after explicit revocation',async()=>{
  const db=new PrismaClient(),org='wf84-'+randomUUID(),foreign='wf84-other-'+randomUUID();
  const maker='maker-'+randomUUID(),checker='checker-'+randomUUID();
  const author={organizationId:org,userId:maker,subject:'sub-'+randomUUID(),role:'ADMIN',email:maker+'@example.invalid'};
  const reviewer={organizationId:org,userId:checker,subject:'sub-'+randomUUID(),role:'ADMIN',email:checker+'@example.invalid'};
  const agent='MKT-SCI-001',strategy='MKT-STR-001',query='peptide fingerprinting';
  try{
   await db.$connect();
   await db.organization.createMany({data:[{id:org,name:'WF84 fixture'},{id:foreign,name:'WF84 foreign fixture'}]});
   await db.user.createMany({data:[{id:maker,organizationId:org,email:author.email,oidcSubject:author.subject,name:'Maker',role:'ADMIN'},
    {id:checker,organizationId:org,email:reviewer.email,oidcSubject:reviewer.subject,name:'Checker',role:'ADMIN'}]});
   const svc=new MarketingLearningService(integrationRuntime);
   const expiresAt=new Date(Date.now()+10*86400000).toISOString();
   const a=await svc.ingestKnowledge(org,author,{sourceKey:'wf84-source-'+randomUUID(),title:'Fixture A',
    text:'Peptide fingerprinting is a synthetic research methodology. This fixture contains only internal evidence for controlled evaluation.',
    sourceUrl:'https://example.org/wf84-a',accessMode:'AGENT_SCOPED',agentScope:[agent,strategy],expiresAt});
   const b=await svc.ingestKnowledge(org,author,{sourceKey:'wf84-source-'+randomUUID(),title:'Fixture B',
    text:'Sequencing alignment is a separate synthetic research method. This fixture describes a conflicting comparison for internal evaluation.',
    sourceUrl:'https://example.org/wf84-b',accessMode:'AGENT_SCOPED',agentScope:[agent],expiresAt});
   await svc.reviewKnowledge(org,reviewer,a.id,'REVIEW','Independent fixture source review');
   await svc.reviewKnowledge(org,reviewer,b.id,'REVIEW','Independent fixture source review');
   const prior=await svc.contextForAgent(org,agent,query);
   expect(prior.results.some(x=>x.documentId===a.id)).toBe(true);
   const pin=curateDagEvidence(prior,agent);
   const edge=await svc.proposeKnowledgeRelation(org,author,{fromDocumentId:b.id,toDocumentId:a.id,
    relationType:'REPORTS_CONFLICT',note:'The sources report incompatible synthetic comparison findings'});
   // Proposals are not evidence or execution holds until independently reviewed.
   expect((await svc.contextForAgent(org,agent,query)).results.length).toBeGreaterThan(0);
   await expect(svc.reviewKnowledgeRelation(org,author,edge.edgeId,'APPROVE','Forbidden self review')).rejects.toThrow('Independent');
   await svc.reviewKnowledgeRelation(org,reviewer,edge.edgeId,'APPROVE','Independent review confirms unresolved conflict');
   // The edge points into the retrieved source, not out from it.
   await expect(svc.contextForAgent(org,agent,query)).rejects.toThrow('qualified human resolution');
   await expect(svc.previewAgentContext(org,reviewer,{agentId:agent,query})).rejects.toThrow('qualified human resolution');
   await expect(withMarketingTenant(db as any,org,tx=>assertDagEvidenceCurrent(tx,org,pin.refs))).rejects.toThrow('human conflict resolution');
   // The strategy agent cannot see the counterpart and does not learn that it exists.
   const otherScope=await svc.contextForAgent(org,strategy,query);
   expect(otherScope.results.some(x=>x.documentId===a.id)).toBe(true);
   expect(otherScope.results.some(x=>x.documentId===b.id)).toBe(false);
   expect(otherScope.relations).toHaveLength(0);
   expect((await svc.contextForAgent(foreign,agent,query)).results).toHaveLength(0);
   const graph=await svc.graphForReviewer(org,reviewer,a.id);
   expect(graph.edges).toMatchObject([{edgeId:edge.edgeId,relationType:'REPORTS_CONFLICT'}]);
   await expect(svc.revokeKnowledgeRelation(org,author,edge.edgeId,'Trying to withdraw own reviewed conflict'))
    .rejects.toThrow('Independent reviewer');
   await expect(svc.contextForAgent(org,agent,query)).rejects.toThrow('qualified human resolution');
   await svc.revokeKnowledgeRelation(org,reviewer,edge.edgeId,'Independent reviewer withdraws the erroneous fixture conflict');
   expect((await svc.contextForAgent(org,agent,query)).results.length).toBeGreaterThan(0);
   await expect(withMarketingTenant(db as any,org,tx=>assertDagEvidenceCurrent(tx,org,pin.refs))).resolves.toBeUndefined();
   expect(await db.modelUsage.count({where:{organizationId:org}})).toBe(0);
  }finally{await db.$disconnect();}
 },90000);
});
