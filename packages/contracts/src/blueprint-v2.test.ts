import {describe,expect,it} from 'vitest';
import {TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS,TARGET_BRAINS,TARGET_PERSONAS,
  TARGET_COUNTS,RELEASE_GATES,getBlueprintV2Inventory,type TargetDomain} from './blueprint-v2.js';

describe('Master Blueprint v2.5 complete declarative coverage',()=>{
 it('keeps every unique blueprint identifier in one canonical target register',()=>{
  const expectIds=(rows:readonly {id:string}[],expected:number,regex:RegExp)=>{
   expect(rows).toHaveLength(expected);
   const ids=rows.map(x=>x.id);
   expect(new Set(ids).size).toBe(expected);
   for(const id of ids)expect(id).toMatch(regex);
  };
  expectIds(TARGET_ENGINES,TARGET_COUNTS.engines,/^E(?:0[1-9]|[123][0-9]|4[0-6])$/);
  expectIds(TARGET_WORKFLOWS,TARGET_COUNTS.workflows,/^WF(?:0[1-9]|[1-8][0-9]|9[0-2])$/);
  expectIds(TARGET_STUDIOS,TARGET_COUNTS.studios,/^S(?:0[1-9]|1[0-3])$/);
  expectIds(TARGET_BRAINS,TARGET_COUNTS.brains,/^B(?:0[1-9]|10)$/);
  expectIds(TARGET_PERSONAS,TARGET_COUNTS.personas,/^AG-[A-Z]+$/);
  expect(TARGET_ENGINES.map(x=>x.id)).toEqual(
   Array.from({length:46},(_,i)=>'E'+String(i+1).padStart(2,'0')));
  expect(TARGET_WORKFLOWS.map(x=>x.id)).toEqual(
   Array.from({length:92},(_,i)=>'WF'+String(i+1).padStart(2,'0')));
 });
 it('never represents an unbuilt external effect as implemented or authorized',()=>{
  for(const id of ['E01','E03','E04','E07','E08','E09','E10','E11','E12','E13','E14','E15','E16','E17','E18','E19','E20','E21','E22','E28','E29','E30','E31','E32','E33','E34'])
   expect(TARGET_ENGINES.find(e=>e.id===id)?.state).toBe('PARTIAL');
  for(const id of ['WF03','WF12','WF13','WF15','WF27','WF28'])
   expect(TARGET_WORKFLOWS.find(e=>e.id===id)?.state).toBe('NOT_IMPLEMENTED');
  for(const id of ['WF01','WF05','WF06','WF08','WF09','WF10','WF11','WF14','WF16','WF17','WF18','WF19','WF20','WF21','WF22','WF29','WF30','WF32','WF33','WF36','WF37','WF38','WF24','WF26','WF34','WF35','WF39','WF40','WF41'])
   expect(TARGET_WORKFLOWS.find(e=>e.id===id)?.state).toBe('PARTIAL');
  expect([...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS]
   .filter(x=>String(x.state)==='VERIFIED_IMPLEMENTED')).toHaveLength(0);
 });
 it('records merged partial capabilities with explicit remaining gates',()=>{
  for(const id of ['WF09','WF10','WF18','WF32','WF33','WF36','WF37','WF38']){
   const target: {goal?:string;blocker?:string;state:string}|undefined=TARGET_WORKFLOWS.find(e=>e.id===id);
   expect(target?.state).toBe('PARTIAL');
   expect(target?.goal?.length).toBeGreaterThan(10);
   expect(target?.blocker?.length).toBeGreaterThan(10);
  }
 });
 it('does not create new executing agents: aliases map to the 13 existing canonical authorities',()=>{
  const authorized=new Set([
   'MKT-CMO-001','MKT-OPS-001','MKT-STR-001','MKT-ANA-001','MKT-PM-001',
   'MKT-GROWTH-001','MKT-CRM-001','MKT-CONT-001','MKT-SOC-001','MKT-CREATIVE-001',
   'MKT-BRAND-001','MKT-EVENT-001','MKT-SCI-001'
  ]);
  for(const alias of [...TARGET_BRAINS,...TARGET_PERSONAS]){
   expect(authorized.has(alias.canonicalAgentId)).toBe(true);
   expect(alias.id).not.toBe(alias.canonicalAgentId);
  }
  expect(TARGET_BRAINS.every(x=>x.state==='COGNITIVE_ALIAS_TARGET')).toBe(true);
  expect(TARGET_PERSONAS.every(x=>x.state==='PERSONA_ALIAS_TARGET')).toBe(true);
 });
 it('assigns an implementation owner and phased release gates to every target',()=>{
  const valid=new Set(Object.keys(RELEASE_GATES));
  for(const target of [...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS]){
   expect(target.name.length).toBeGreaterThan(2);
   expect(target.owner.length).toBeGreaterThan(2);
   expect(valid.has(target.release)).toBe(true);
   expect(['NOT_IMPLEMENTED','DRAFT_ONLY','PARTIAL','VERIFIED_IMPLEMENTED']).toContain(target.state);
  }
  for(const release of Object.keys(RELEASE_GATES) as Array<keyof typeof RELEASE_GATES>)
   expect(RELEASE_GATES[release].length).toBeGreaterThan(2);
 });
 it('publishes a non-executable snapshot and does not grant external authority',()=>{
  const snapshot=getBlueprintV2Inventory();
  expect(snapshot.version).toBe('2.5');
  expect(snapshot.targetStateOnly).toBe(true);
  expect(Object.keys(snapshot).sort()).toEqual(['asOfCommit','brains','counts','engines','personas',
   'releaseGates','studios','targetStateOnly','version','workflows'].sort());
  expect(JSON.stringify(snapshot)).not.toContain('apiKey');
  expect(JSON.stringify(snapshot)).not.toContain('tokenSecret');
 });
 it('pins v2.4 operational workflows to existing owners and unimplemented targets',()=>{
  const expected=[
   ['WF54','MarketingWorkflowService','R1'],['WF55','CampaignService','R2'],
   ['WF56','CampaignService','R2'],['WF57','Conversion & Growth','R4'],
   ['WF58','MarketingLearningService','R4'],['WF59','MarketingPerformanceService','R3'],
   ['WF60','Creative & DAM','R2'],['WF61','MarketingProduct','R4'],
   ['WF62','CampaignService','R2'],['WF63','MarketingIncidentResponseService','R1'],
   ['WF64','Social & Community','R2'],['WF65','CampaignService','R2'],
   ['WF66','MarketingPerformanceService','R2'],['WF67','Creative & DAM','R2'],
   ['WF68','Email & Messaging','R4']
  ];
  const added:readonly TargetDomain[]=TARGET_WORKFLOWS.filter(x=>x.blocker?.startsWith('Product-owner-requested v2.4 target.'));
  expect(added.map(x=>[x.id,x.owner,x.release])).toEqual(expected);
  expect(added.every(x=>x.state==='NOT_IMPLEMENTED'&&(x.goal?.length??0)>20&&(x.blocker?.length??0)>30)).toBe(true);
  expect(TARGET_COUNTS).toEqual({engines:46,workflows:92,studios:13,brains:10,personas:13});
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF34')?.release).toBe('R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF35')?.release).toBe('R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF59')?.blocker).toContain('WF34/R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF64')?.blocker).toContain('no clinical/legal assessment or automated regulatory reporting');
 });
 it('pins v2.5 administration, workforce and marketing intelligence targets to existing owners and release floors',()=>{
  const expected=[
   ['WF69','Identity & Governance','R1'],['WF70','MarketingWorkflowService','R1'],
   ['WF71','Identity & Governance','R2'],['WF72','MarketingLearningService','R2'],
   ['WF73','AgentRuntime','R3'],['WF74','MarketingWorkflowService','R2'],
   ['WF75','MarketingWorkflowService','R3'],['WF76','Business & Brand Knowledge','R2'],
   ['WF77','Identity & Governance','R1'],['WF78','Business & Brand Knowledge','R2'],
   ['WF79','MarketingPerformanceService','R2'],['WF80','MarketingIncidentResponseService','R1'],
   ['WF81','Strategy & Campaign','R3'],['WF82','MarketingLearningService','R3'],
   ['WF83','MarketingLearningService','R3'],['WF84','AgentRuntime','R3'],
   ['WF85','ApprovalService','R2'],['WF86','Creative & DAM','R3'],
   ['WF87','Creative & DAM','R2'],['WF88','SkillReleaseService','R3'],
   ['WF89','MarketingWorkflowService','R3'],['WF90','MarketingLearningService','R2'],
   ['WF91','SkillReleaseService','R3'],['WF92','SkillReleaseService','R3']
  ];
  const added:readonly TargetDomain[]=TARGET_WORKFLOWS.filter(x=>x.blocker?.startsWith('Product-owner-requested v2.5 target.'));
  expect(added.map(x=>[x.id,x.owner,x.release])).toEqual(expected);
  expect(added.every(x=>x.state==='NOT_IMPLEMENTED'&&(x.goal?.length??0)>20&&(x.blocker?.length??0)>30)).toBe(true);
  expect(TARGET_PERSONAS.find(x=>x.id==='AG-ADVERTISING')).toEqual({
   id:'AG-ADVERTISING',name:'Advertising & Performance Marketing Manager',
   canonicalAgentId:'MKT-ANA-001',state:'PERSONA_ALIAS_TARGET'
  });
  expect(TARGET_ENGINES.every(x=>x.goal.includes('v2.5:'))).toBe(true);
  expect(TARGET_STUDIOS.every(x=>x.goal.includes('v2.5:'))).toBe(true);
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF81')?.blocker).toContain('WF34/R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF85')?.blocker).toContain('no self-approval');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF83')?.blocker).toContain('no silent fine-tuning');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF86')?.blocker).toContain('no automatic purchase');
 });
 it('records the approved v2.3 amendment as unbuilt targets with existing owners',()=>{
  const v23=[...TARGET_ENGINES,...TARGET_WORKFLOWS].filter(x=>x.blocker?.startsWith('Approved in v2.3'));
  expect(v23.map(x=>x.id)).toEqual(['E40','E41','E42','E43','E44','E45','E46',
   ...Array.from({length:10},(_,i)=>'WF'+(44+i))]);
  expect(v23.every(x=>x.state==='NOT_IMPLEMENTED')).toBe(true);
  const review=TARGET_ENGINES.find(e=>e.id==='E40')!;
  expect(review.owner).toBe('ApprovalService');
  expect(review.blocker).toContain('no second approval engine');
  expect(review.blocker).toContain('never certifies compliance');
 });
});
