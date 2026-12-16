import {describe,expect,it} from 'vitest';
import {TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS,TARGET_BRAINS,TARGET_PERSONAS,
  TARGET_COUNTS,RELEASE_GATES,getBlueprintV2Inventory,assertRegistryStates,canTransition,registryStateProblems,
  type TargetDomain} from './blueprint-v2.js';

/** Registry IDs promoted to PARTIAL by delivered tranches. Each tranche APPENDS its own line (merge: keep every line). */
it('tracks the A8 isolation floor without promoting production readiness',()=>{
 expect(TARGET_ENGINES.find(row=>row.id==='E50')).toMatchObject({
  state:'PARTIAL',blocker:expect.stringContaining('187-table FORCE RLS minimum')
 });
});

describe('Round 3 capability scope',()=>{
 it('records boundaries for reviewed workflows, dashboards and skill canaries',()=>{
  expect(TARGET_WORKFLOWS.find(row=>row.id==='WF54')).toMatchObject({
   state:'PARTIAL',blocker:expect.stringContaining('finite series of two to seven runs'),
  });
  expect(TARGET_WORKFLOWS.find(row=>row.id==='WF75')).toMatchObject({
   state:'PARTIAL',blocker:expect.stringContaining('dashboard layouts assemble catalogued widgets'),
  });
  expect(TARGET_ENGINES.find(row=>row.id==='E23')).toMatchObject({
   state:'PARTIAL',blocker:expect.stringContaining('same built-in implementation'),
  });
 });
});
const DELIVERED_PARTIAL:readonly string[]=[
 'E47','E48','WF86','WF87','WF88', // Round 3f SaaS foundations
 'E49','WF89', // Round 3 design-system baseline
 'E50','WF90','WF91', // Round 3e operations and R4a hardening
 'E23','WF31','WF78','WF27','WF30','S10','S08','WF85', // Close-out Z7b
 'WF54','WF69','WF80','WF84', // v2.5 tranches (29 Nov)
 'E40','E44','WF44','WF45','WF47','WF50','WF63','WF64','WF66','WF77', // Build-24 K6
 'E37','E38','WF42','WF51','WF55','WF56','WF65', // Build-24 X1
 'E39','E45','E46','WF43','WF49','WF52','WF53','WF61','WF62', // Build-24 X2
 'E41','E42','E43','WF46','WF48','WF81', // Build-24 X3
 'WF12','WF70','WF72','WF73','WF74','WF76','S12', // Build-24 X4
 'WF27','WF71','WF78','WF79','WF83','WF85','S08', // Build-24 X5
 'WF03','WF13','WF15','WF57','WF58','WF59','WF68', // Build-24 X6
 'S09','S10','WF28', // Close-out K9
 'WF75', // Close-out K10
 'E10','E12','E13','WF60','WF67','WF82', // Close-out Y1
 // Close-out Y2: WF70, WF74, WF12, WF69, WF71 and WF76 already present above.
 'E37','WF42','WF54','WF63','WF69','WF76', // Close-out Z4
 'WF72','WF44', // Close-out Z5
 'WF44','WF70','WF72','WF73','WF74','WF75','S11','S12', // Close-out Z5b
 'WF50','E38', // Close-out Z6
 'E02','E12','E43','WF12','WF23','WF25','WF48','WF55','WF56','WF60','WF61','WF65','WF67','WF81', // Close-out Z6b
 'WF85', // Close-out Z7
 'E37','WF47','WF64','WF66','WF69', // Close-out Z4b
 'E54','E55','WF110', // Part XVIII
];
it("records personal language inheritance without declaring acceptance",()=>{
 expect(TARGET_WORKFLOWS.find(row=>row.id==="WF87")).toMatchObject({
  state:"PARTIAL",blocker:expect.stringContaining("Personal language overrides")
 });
});

describe('Master Blueprint v2.5 complete declarative coverage',()=>{
 it('records Y3 depth without claiming verified operation',()=>{
  for(const id of ["E37","E38","WF51","WF54","WF55","WF56","WF65"]){
   const target=[...TARGET_ENGINES,...TARGET_WORKFLOWS].find(x=>x.id===id)!;
   expect(target.state).toMatch(/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/);expect(target.blocker).toContain('Close-out Y3:');
  }
 });

 it('records Y4 depth without claiming verified operation',()=>{
  for(const id of ["E39","E45","E46","WF43","WF49","WF52","WF53","WF61","WF62"]){
   const target:TargetDomain=[...TARGET_ENGINES,...TARGET_WORKFLOWS].find(x=>x.id===id)!;
   expect(target.state).toMatch(/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/);expect(target.blocker).toContain('Close-out Y4:');
  }
 });
 it('records Y5 depth without claiming verified operation',()=>{
  for(const id of ["WF44","E01","WF50","E44","WF66","WF84","WF63","WF64","WF26"]){
   const target:TargetDomain=[...TARGET_ENGINES,...TARGET_WORKFLOWS].find(x=>x.id===id)!;
   expect(target.state).toMatch(/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/);
   expect(target.blocker).toContain('Close-out Y5 (30 Nov 2026): delivered');
   expect(target.blocker).toContain('Remaining:');
  }
 });
 it('keeps every unique blueprint identifier in one canonical target register',()=>{
  const expectIds=(rows:readonly {id:string}[],expected:number,regex:RegExp)=>{
   expect(rows).toHaveLength(expected);
   const ids=rows.map(x=>x.id);
   expect(new Set(ids).size).toBe(expected);
   for(const id of ids)expect(id).toMatch(regex);
  };
  expectIds(TARGET_ENGINES,TARGET_COUNTS.engines,/^E\d{2}$/);
  expectIds(TARGET_WORKFLOWS,TARGET_COUNTS.workflows,/^WF\d{2,3}$/);
  expectIds(TARGET_STUDIOS,TARGET_COUNTS.studios,/^S(?:0[1-9]|1[0-3])$/);
  expectIds(TARGET_BRAINS,TARGET_COUNTS.brains,/^B(?:0[1-9]|10)$/);
  expectIds(TARGET_PERSONAS,TARGET_COUNTS.personas,/^AG-[A-Z]+$/);
  // E52 belongs to a later part, so Part XVII adds E53 after a contiguous E01-E51 run.
  expect(TARGET_ENGINES.map(x=>x.id)).toEqual([
   ...Array.from({length:51},(_,i)=>'E'+String(i+1).padStart(2,'0')),'E53','E54','E55']);
  // Part XVII registers WF100, WF101 and WF106, so the workflow ids run past the two-digit range.
  expect(TARGET_WORKFLOWS.map(x=>x.id)).toEqual([
   ...Array.from({length:99},(_,i)=>'WF'+String(i+1).padStart(2,'0')),'WF100','WF101','WF106',
   ...Array.from({length:12},(_,i)=>'WF'+(110+i))]);
 });
 it('never represents an unbuilt external effect as implemented or authorized',()=>{
  // The invariant is that none of these is VERIFIED_IMPLEMENTED. Naming the allowed states instead let the new state
  // through for 26 ids, which is a test that could not fail: the point is the forbidden state, not the permitted ones.
  for(const id of ['E01','E03','E04','E07','E08','E09','E10','E11','E12','E13','E14','E15','E16','E17','E18','E19','E20','E21','E22','E28','E29','E30','E31','E32','E33','E34'])
   expect(TARGET_ENGINES.find(e=>e.id===id)?.state).not.toBe('VERIFIED_IMPLEMENTED');
  for(const id of ['WF03','WF12','WF13','WF15','WF27','WF28'])
   expect(TARGET_WORKFLOWS.find(e=>e.id===id)?.state).toMatch(DELIVERED_PARTIAL.includes(id)?/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/:/^NOT_IMPLEMENTED$/);
  for(const id of ['WF01','WF05','WF06','WF08','WF09','WF10','WF11','WF14','WF16','WF17','WF18','WF19','WF20','WF21','WF22','WF29','WF30','WF32','WF33','WF36','WF37','WF38','WF24','WF26','WF34','WF35','WF39','WF40','WF41'])
   expect(TARGET_WORKFLOWS.find(e=>e.id===id)?.state).toMatch(/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/);
  expect([...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS]
   .filter(x=>String(x.state)==='VERIFIED_IMPLEMENTED')).toHaveLength(0);
 });
 it('records merged partial capabilities with explicit remaining gates',()=>{
  for(const id of ['WF09','WF10','WF18','WF32','WF33','WF36','WF37','WF38']){
   const target: {goal?:string;blocker?:string;state:string}|undefined=TARGET_WORKFLOWS.find(e=>e.id===id);
   expect(target?.state).toMatch(/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/);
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
   expect(['NOT_IMPLEMENTED','DRAFT_ONLY','PARTIAL','BUILT_AWAITING_ACCEPTANCE','VERIFIED_IMPLEMENTED','BLOCKED_EXTERNAL']).toContain(target.state);
  }
  for(const release of Object.keys(RELEASE_GATES) as Array<keyof typeof RELEASE_GATES>)
   expect(RELEASE_GATES[release].length).toBeGreaterThan(2);
 });
 it('publishes a non-executable snapshot and does not grant external authority',()=>{
  const snapshot=getBlueprintV2Inventory();
  expect(snapshot.version).toBe('3.0');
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
  expect(added.every(x=>(x.state==='NOT_IMPLEMENTED'||DELIVERED_PARTIAL.includes(x.id)&&(x.state==='PARTIAL'||x.state==='BUILT_AWAITING_ACCEPTANCE'))&&(x.goal?.length??0)>20&&(x.blocker?.length??0)>30)).toBe(true);
  expect(TARGET_COUNTS).toEqual({engines:54,workflows:114,studios:13,brains:10,personas:13});
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF34')?.release).toBe('R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF35')?.release).toBe('R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF59')?.blocker).toContain('WF34/R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF64')?.blocker).toContain('no clinical/legal assessment or automated regulatory reporting');
 });
 it('pins the v2.5 lifecycle additions and preserves executable authority boundaries',()=>{
  const additions:readonly TargetDomain[]=TARGET_WORKFLOWS.filter(x=>x.blocker?.startsWith('Product-owner-requested v2.5 target.'));
  expect(additions.map(x=>[x.id,x.owner,x.release])).toEqual([
   ['WF69','MarketingWorkflowService','R1'],['WF70','MarketingWorkflowService','R1'],
   ['WF71','MarketingLearningService','R1'],['WF72','Identity & Governance','R1'],
   ['WF73','MarketingWorkflowService','R3'],['WF74','Integration Hub','R4'],
   ['WF75','MarketingPerformanceService','R2'],['WF76','MarketingIncidentResponseService','R1'],
   ['WF77','MarketingLearningService','R3'],['WF78','MarketingLearningService','R3'],
   ['WF79','BrainRunLedgerService','R3'],['WF80','ApprovalService','R1'],
   ['WF81','Creative & DAM','R3'],['WF82','Creative & DAM','R2'],
   ['WF83','BrainRunLedgerService','R3'],['WF84','MarketingLearningService','R1'],
   ['WF85','AgentRuntime','R3']
  ]);
  expect(additions.every(x=>(x.state==='NOT_IMPLEMENTED'||DELIVERED_PARTIAL.includes(x.id)&&(x.state==='PARTIAL'||x.state==='BUILT_AWAITING_ACCEPTANCE'))&&(x.goal?.length??0)>20&&(x.blocker?.length??0)>30)).toBe(true);
  expect(TARGET_PERSONAS.find(x=>x.id==='AG-ADS')).toEqual({id:'AG-ADS',name:'Advertising and Paid Media Manager',canonicalAgentId:'MKT-ANA-001',state:'PERSONA_ALIAS_TARGET'});
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF34')?.release).toBe('R5');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF59')?.release).toBe('R3');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF78')?.blocker).toContain('No automatic fine-tuning');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF80')?.blocker).toContain('mandatory gates non-overridable');
  expect(TARGET_WORKFLOWS.find(x=>x.id==='WF83')?.blocker).toContain('no retroactive changes or ambiguous effect replay');
 });
 it('records the approved v2.3 amendment as unbuilt targets with existing owners',()=>{
  const v23=[...TARGET_ENGINES,...TARGET_WORKFLOWS].filter(x=>x.blocker?.startsWith('Approved in v2.3'));
  expect(v23.map(x=>x.id)).toEqual(['E40','E41','E42','E43','E44','E45','E46',
   ...Array.from({length:10},(_,i)=>'WF'+(44+i))]);
  expect(v23.every(x=>(x.state as string)==='NOT_IMPLEMENTED'||DELIVERED_PARTIAL.includes(x.id)&&(x.state==='PARTIAL'||x.state==='BUILT_AWAITING_ACCEPTANCE'))).toBe(true);
  const review=TARGET_ENGINES.find(e=>e.id==='E40')!;
  expect(review.owner).toBe('ApprovalService');
  expect(review.blocker).toContain('no second approval engine');
  expect(review.blocker).toContain('never certifies compliance');
  const media=TARGET_ENGINES.find(e=>e.id==='E42')!;
  expect(media.blocker).toContain('audited cancellation of pending edit proposals');
  expect(media.blocker).toContain('Remaining: real media render');
 });
 it('records only delivered tranche slices as PARTIAL, never verified, with remaining gates',()=>{
  for(const id of DELIVERED_PARTIAL){
   const w:TargetDomain=[...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS].find(x=>x.id===id)!;
   expect(w.state,id).toMatch(/^(PARTIAL|BUILT_AWAITING_ACCEPTANCE)$/);
   // A row in BUILT_AWAITING_ACCEPTANCE has delivered work by definition and says so by naming acceptance as the
   // only thing left. Requiring the literal word "delivered" measured the notation rather than the work: S13 and
   // WF29 deliver under a close-out that does not use the word.
   if(w.state==='BUILT_AWAITING_ACCEPTANCE')expect(w.blocker,id).toMatch(/acceptance/i);
   else expect(w.blocker,id).toMatch(/Delivered|delivered/);
   expect(w.blocker,id).toMatch(/Remaining:|next step:/i);
  }
  const newer=[...TARGET_ENGINES,...TARGET_WORKFLOWS].filter(x=>/^(E(3[7-9]|4\d)|WF(4[2-9]|[5-8]\d))$/.test(x.id));
  expect(newer.filter(x=>(x.state==='PARTIAL'||x.state==='BUILT_AWAITING_ACCEPTANCE')).map(x=>x.id).sort()).toEqual([...new Set(DELIVERED_PARTIAL.filter(id=>/^(E(3[7-9]|4\d)|WF(4[2-9]|[5-8]\d))$/.test(id)))].sort());
 });
});

it("records the WF04 standalone objective boundary",()=>{
 expect(TARGET_WORKFLOWS.find(row=>row.id==="WF04")).toMatchObject({
  state:"PARTIAL",blocker:expect.stringContaining("without budget authority")
 });
});

describe('Part XVII XVII.12 the DEFERRED registry state',()=>{
 const row=(over:Partial<TargetDomain>={}):TargetDomain=>({id:'E99',name:'Example engine',owner:'Canonical',release:'R2',state:'PARTIAL',...over});
 it('accepts DEFERRED only with a reason and a future review date',()=>{
  expect(registryStateProblems([[row({state:'DEFERRED',deferred:{reason:'A second product with its own buyers',reviewDate:'2027-09-30'}})]])).toEqual([]);
  expect(registryStateProblems([[row({state:'DEFERRED'})]]).join(' ')).toMatch(/no reason/);
  expect(registryStateProblems([[row({state:'DEFERRED',deferred:{reason:'Recorded',reviewDate:'2026-01-01'}})]]).join(' ')).toMatch(/not in the future/);
  expect(registryStateProblems([[row({state:'DEFERRED',deferred:{reason:'Recorded',reviewDate:'next quarter'}})]]).join(' ')).toMatch(/no review date/);
 });
 it('refuses a reason on a row that is not deferred',()=>{
  expect(registryStateProblems([[row({state:'PARTIAL',deferred:{reason:'Recorded',reviewDate:'2027-09-30'}})]]).join(' ')).toMatch(/carries a deferral/);
 });
 it('allows VERIFIED_IMPLEMENTED only from PARTIAL',()=>{
  expect(canTransition('PARTIAL','VERIFIED_IMPLEMENTED')).toBe(true);
  for(const from of ['NOT_IMPLEMENTED','DRAFT_ONLY','DEFERRED'] as const)expect(canTransition(from,'VERIFIED_IMPLEMENTED')).toBe(false);
 });
 it('refuses BUILT_AWAITING_ACCEPTANCE on a row whose blocker names other work',()=>{
  // The mutation the review ran by hand: E03's blocker names external acquisition and has no remaining clause at all.
  // If this passes, the state is a label anyone can apply to any row rather than an entry condition.
  const mutated=TARGET_ENGINES.map(e=>e.id==='E03'?{...e,state:'BUILT_AWAITING_ACCEPTANCE' as const}:e);
  const problems=registryStateProblems([mutated as readonly TargetDomain[],TARGET_WORKFLOWS as readonly TargetDomain[],TARGET_STUDIOS as readonly TargetDomain[]]);
  expect(problems.join(' ')).toContain('E03 is BUILT_AWAITING_ACCEPTANCE but its blocker names work other than acceptance');
  // And the same mutation on a row that does qualify is accepted, so the check is a rule rather than a blanket refusal.
  const ok=TARGET_ENGINES.map(e=>e.id==='E02'?{...e,state:'BUILT_AWAITING_ACCEPTANCE' as const}:e);
  expect(registryStateProblems([ok as readonly TargetDomain[],TARGET_WORKFLOWS as readonly TargetDomain[],TARGET_STUDIOS as readonly TargetDomain[]])).toEqual([]);
 });
 it('never allows a transition out of DEFERRED without a recorded decision note',()=>{
  expect(canTransition('DEFERRED','NOT_IMPLEMENTED')).toBe(true);
  expect(canTransition('DEFERRED','DRAFT_ONLY')).toBe(true);
  expect(canTransition('DEFERRED','PARTIAL')).toBe(true);
  expect(canTransition('DEFERRED','VERIFIED_IMPLEMENTED')).toBe(false);
 });
 it('keeps every existing id and owner, and keeps the counts equal to the rows',()=>{
  // Ids, explicitly. The counts below move with the rows, so they cannot catch a renamed id; this can.
  expect(TARGET_ENGINES.map(e=>e.id)).toEqual(Array.from({length:55},(_,i)=>'E'+String(i+1).padStart(2,'0')).filter(id=>id!=='E52'));
  expect(TARGET_WORKFLOWS.map(e=>e.id)).toEqual(Array.from({length:121},(_,i)=>'WF'+String(i+1).padStart(2,'0')).filter(id=>!['WF102','WF103','WF104','WF105','WF107','WF108','WF109'].includes(id)));
  expect(TARGET_STUDIOS.map(e=>e.id)).toEqual(Array.from({length:13},(_,i)=>'S'+String(i+1).padStart(2,'0')));
  // The counts are checked against the rows rather than against fixed numbers, so a later phase that registers a
  // capability moves both together and this guard still means what it says: this phase adds no row and drops none.
  expect(TARGET_COUNTS.engines).toBe(TARGET_ENGINES.length);
  expect(TARGET_COUNTS.workflows).toBe(TARGET_WORKFLOWS.length);
  expect(TARGET_COUNTS.studios).toBe(TARGET_STUDIOS.length);
  expect(TARGET_COUNTS.brains).toBe(TARGET_BRAINS.length);
  expect(TARGET_COUNTS.personas).toBe(TARGET_PERSONAS.length);
  expect(()=>assertRegistryStates()).not.toThrow();
  const rows=[...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly TargetDomain[];
  expect(rows.filter(x=>x.state==='DEFERRED')).toEqual([]);
  for(const x of rows){
   expect(['NOT_IMPLEMENTED','DRAFT_ONLY','PARTIAL','BUILT_AWAITING_ACCEPTANCE','VERIFIED_IMPLEMENTED','BLOCKED_EXTERNAL']).toContain(x.state);
   expect(x.owner.length).toBeGreaterThan(0);
  }
 });
});

it("keeps WF98 partial pending independent handoff acceptance",()=>{
 expect(TARGET_WORKFLOWS.find(row=>row.id==="WF98")).toMatchObject({
  state:"PARTIAL",blocker:expect.stringMatching(/simulated handoffs.*six scoped handoff/)
 });
});

it('records optional email access without claiming production acceptance',()=>{
 for(const id of ['E47','WF22','WF86']){
  expect([...TARGET_ENGINES,...TARGET_WORKFLOWS].find(row=>row.id===id)).toMatchObject({
   state:'PARTIAL',blocker:expect.stringContaining('Part XVII.15: opt-in verified email access')
  });
 }
});

describe('Part XVIII operating cycle and brand core',()=>{
 it('keeps partial work distinct from the eleven unimplemented workflows',()=>{
  const items=[...TARGET_ENGINES,...TARGET_WORKFLOWS];
  const get=(id:string)=>items.find(item=>item.id===id)!;
  expect(get('E54')).toMatchObject({name:'Annual Operating Cycle',state:'PARTIAL',goal:expect.stringContaining('E06')});
  expect(get('E55')).toMatchObject({name:'Brand Core',state:'PARTIAL',blocker:expect.stringContaining('read model and guided view')});
  expect(get('WF110')).toMatchObject({state:'PARTIAL',blocker:expect.stringContaining('first-run redirect')});
  const ownership:Record<string,string>={
   E54:'E38',E55:'E02',WF110:'E02',WF111:'E38',WF112:'E38',WF113:'E25',WF114:'E37',WF115:'E27',
   WF116:'E37',WF117:'E13',WF118:'E25',WF119:'E38',WF120:'E23',WF121:'E11',
  };
  for(const [id,engine] of Object.entries(ownership)){
   expect(get(id).owner,id).toEqual(get(engine).owner);
   expect(get(id).blocker,id).toMatch(/^Part XVIII\. .{30,}/);
   if(id.startsWith('WF')&&id!=='WF110')expect(get(id).state,id).toBe('NOT_IMPLEMENTED');
  }
  expect(get('WF112').blocker).toContain('No provider calls without owner authorization');
  expect(get('WF115').blocker).toContain('cannot approve or publish');
 });
});
