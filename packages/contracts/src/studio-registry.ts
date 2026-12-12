// One home per tab: the thirteen blueprint studios and the workspace tabs each one owns.
//
// The blueprint names thirteen studios (`blueprint-v2.ts` TARGET_STUDIOS, and the product-facing table in
// `docs/blueprint-v2/MASTER_BLUEPRINT.md` §2) and the shell renders 56 tabs in eight hub groups
// (`workspace-tabs.ts` WORKSPACE_TABS). Nothing connected the two, so a tab could be claimed by no studio or by two,
// and a wiring row could point at a tab no studio owns. This registry is that connection.
//
// Two rules hold it together:
// - every tab in WORKSPACE_TABS belongs to exactly one studio; `studioRegistryProblems()` reports unowned,
//   duplicated and unknown tab ids, and the colocated test fails on any of them;
// - a studio's maturity is read from the tabs it contains, never restated here, so a tab that changes maturity in
//   `workspace-tabs.ts` moves its studio with it and the two registries cannot drift apart silently.
//
// The assignment is a first pass, not a governance decision: each tab sits with the studio whose named capability
// covers it. The check enforces one owner per tab, not that the choice is right, so a later review can move a tab
// without breaking the registry.
import {TARGET_STUDIOS} from './blueprint-v2.js';
import {WORKSPACE_TABS,type TabMaturity,type WorkspaceTab} from './workspace-tabs.js';

export type StudioId=(typeof TARGET_STUDIOS)[number]['id'];

/** Weakest first. A studio is only as mature as its least mature tab, so any claim about a studio holds for every
 * surface inside it: synthetic surfaces, then real workflows still labelled BETA, then real records limited to this
 * system's own data, then a live persisted workflow. */
export const STUDIO_MATURITY_ORDER:readonly TabMaturity[]=['SIMULATION','BETA','INTERNAL','LIVE'];

export interface StudioDefinition{
 id:StudioId;label:string;labelAr:string;
 /** Tab ids this studio owns. Every id must exist in WORKSPACE_TABS and in no other studio. */
 tabs:readonly string[];
}
export interface Studio extends StudioDefinition{
 /** Weakest maturity among `tabs`, read from WORKSPACE_TABS. */
 maturity:TabMaturity;
}

/** The thirteen studios in blueprint order, with the tabs each one owns.
 * Only the assignment is written here: labels follow the blueprint names and maturity follows the tabs. */
export const STUDIO_DEFINITIONS:readonly StudioDefinition[]=[
 {id:'S01',label:'Executive Command Center',labelAr:'مركز القيادة التنفيذي',
  // Reads across every surface (objectives, KPI tree, decision evidence, director chat): the daily home, the
  // executive read models and the inbox where cross-studio approvals land.
  tabs:['home','dashboards','cmo','copilot','inbox','tasks','goals','performance','reports','approvals']},
 {id:'S02',label:'Market Intelligence Lab',labelAr:'مختبر معلومات السوق',
  // Web research, competitor/product tracking, source ledger, watchlists.
  tabs:['market-intelligence','trends']},
 {id:'S03',label:'Campaign & Journey Studio',labelAr:'استوديو الحملات والرحلات',
  // Campaigns, calendars, orchestration, paid/organic channel plans, budgets, audience sequencing.
  tabs:['campaigns','strategy','calendar','budget','journey','readiness','field']},
 {id:'S04',label:'Creative & Brief Studio',labelAr:'استوديو الإبداع والموجزات',
  // Briefs, editorial copy, editable photo/video, storyboards, DAM, versioning, regulated review.
  tabs:['content','creative','brand','collateral','media','motion','ugc','localization','templates','compliance']},
 {id:'S05',label:'Social & Community Studio',labelAr:'استوديو التواصل الاجتماعي والمجتمع',
  // Cross-network publishing, comments, inbox/cases.
  tabs:['social','community','social-inbox']},
 {id:'S06',label:'Email & Messaging Studio',labelAr:'استوديو البريد والرسائل',
  // Contacts, consent, segments, bulk sends, journeys.
  tabs:['email']},
 {id:'S07',label:'Conversion & Revenue Studio',labelAr:'استوديو التحويل والإيرادات',
  // Forms, landing pages, webinars, leads, ABM, CRM handoff, attribution, retention.
  tabs:['ads','web','leads','growth','events','engagements']},
 {id:'S08',label:'Agent Studio',labelAr:'استوديو الوكلاء',
  // Agent factory: personas, mission, knowledge, skills, tools, teams, evaluations.
  tabs:['agents','workforce']},
 {id:'S09',label:'Workflow Studio',labelAr:'استوديو سير العمل',
  // Visual agent/event/human-task builder, branching, retries, simulation.
  tabs:['workflows']},
 {id:'S10',label:'Blueprint Studio',labelAr:'استوديو المخططات',
  // Architecture authoring, contracts, build validation, staged deployment, dependency graph.
  tabs:['blueprints']},
 {id:'S11',label:'Knowledge & Learning Studio',labelAr:'استوديو المعرفة والتعلم',
  // Source access, evidence, graph, memory, corpus, evaluation.
  tabs:['knowledge']},
 {id:'S12',label:'Administration & Settings',labelAr:'الإدارة والإعدادات',
  // Org/agency/brand, roles, policies, integrations, configuration, audit, support and subscription administration.
  tabs:['company','support','users','rules','settings','integrations','tab-management','audit','configuration']},
 {id:'S13',label:'Operations & Reliability',labelAr:'العمليات والموثوقية',
  // Traces, queue health, runs, kill switches, incidents, safety, release acceptance.
  tabs:['operations','quality','acceptance']},
];

const TAB_BY_ID:ReadonlyMap<string,WorkspaceTab>=new Map(WORKSPACE_TABS.map(tab=>[tab.id,tab]));

/** The weakest maturity among these tab ids. Ids that are not registered tabs are skipped: they are reported as
 * problems rather than allowed to raise a studio's maturity. */
export function maturityOfTabs(tabIds:readonly string[]):TabMaturity{
 const ranks=tabIds.map(id=>TAB_BY_ID.get(id)).filter((tab):tab is WorkspaceTab=>tab!==undefined)
  .map(tab=>STUDIO_MATURITY_ORDER.indexOf(tab.maturity));
 // A studio with no resolvable tab claims nothing; studioRegistryProblems() names it.
 if(!ranks.length)return 'SIMULATION';
 return STUDIO_MATURITY_ORDER[Math.min(...ranks)]!;
}

export const STUDIO_REGISTRY:readonly Studio[]=STUDIO_DEFINITIONS.map(def=>({...def,maturity:maturityOfTabs(def.tabs)}));

export const STUDIO_BY_ID:ReadonlyMap<StudioId,Studio>=new Map(STUDIO_REGISTRY.map(studio=>[studio.id,studio]));

/** The studio that owns each tab. A tab absent here is unowned; a tab listed by two studios resolves to the last one
 * and is reported by `studioRegistryProblems()`. */
export const STUDIO_BY_TAB:ReadonlyMap<string,Studio>=
 new Map(STUDIO_REGISTRY.flatMap(studio=>studio.tabs.map(tabId=>[tabId,studio] as const)));

/** The studio that owns a tab, or undefined when no studio claims it. */
export function studioForTab(tabId:string):Studio|undefined{return STUDIO_BY_TAB.get(tabId);}

/** The tabs a studio owns, resolved against WORKSPACE_TABS in registry order. */
export function tabsForStudio(studioId:StudioId):readonly WorkspaceTab[]{
 const studio=STUDIO_BY_ID.get(studioId);
 if(!studio)return[];
 return studio.tabs.map(id=>TAB_BY_ID.get(id)).filter((tab):tab is WorkspaceTab=>tab!==undefined);
}

export interface StudioRegistryProblems{
 /** Registered tabs that no studio owns. */
 unowned:string[];
 /** Tabs owned by more than one studio. */
 duplicated:string[];
 /** Tab ids a studio names that WORKSPACE_TABS does not register. */
 unknownTabs:string[];
 /** Studios that own no registered tab. */
 emptyStudios:StudioId[];
 /** Blueprint studios with no registry entry. */
 missingStudios:string[];
 /** Registry entries that are not blueprint studios. */
 unknownStudios:string[];
}

/** Every way the registry can fail to give each tab exactly one home. Empty arrays mean it holds. */
export function studioRegistryProblemList(definitions:readonly StudioDefinition[]=STUDIO_DEFINITIONS):StudioRegistryProblems{
 const owners=new Map<string,string[]>();
 const unknownTabs:string[]=[],emptyStudios:StudioId[]=[];
 for(const def of definitions){
  let owned=0;
  for(const tabId of def.tabs){
   if(!TAB_BY_ID.has(tabId)){unknownTabs.push(def.id+':'+tabId);continue;}
   owned++;
   const current=owners.get(tabId);
   if(current)current.push(def.id);else owners.set(tabId,[def.id]);
  }
  if(!owned)emptyStudios.push(def.id);
 }
 const registered=new Set<string>(definitions.map(def=>def.id));
 const blueprint=new Set<string>(TARGET_STUDIOS.map(studio=>studio.id));
 return{
  unowned:WORKSPACE_TABS.map(tab=>tab.id).filter(id=>!owners.has(id)),
  duplicated:[...owners].filter(([,studioIds])=>studioIds.length>1).map(([tabId,studioIds])=>tabId+':'+studioIds.join('+')),
  unknownTabs,
  emptyStudios,
  missingStudios:[...blueprint].filter(id=>!registered.has(id)),
  unknownStudios:[...registered].filter(id=>!blueprint.has(id)),
 };
}

/** The problems as one-line messages, for a test or a build log. */
export function studioRegistryProblems(definitions:readonly StudioDefinition[]=STUDIO_DEFINITIONS):string[]{
 const problems=studioRegistryProblemList(definitions);
 return[
  ...problems.unowned.map(id=>'unowned tab: '+id),
  ...problems.duplicated.map(id=>'tab owned twice: '+id),
  ...problems.unknownTabs.map(id=>'unknown tab: '+id),
  ...problems.emptyStudios.map(id=>'studio owns no tab: '+id),
  ...problems.missingStudios.map(id=>'blueprint studio missing: '+id),
  ...problems.unknownStudios.map(id=>'not a blueprint studio: '+id),
 ];
}

/** Throws one error naming every tab without exactly one home, so a build fails on the offending id, not on a count. */
export function assertStudioRegistryComplete(definitions:readonly StudioDefinition[]=STUDIO_DEFINITIONS):void{
 const problems=studioRegistryProblems(definitions);
 if(problems.length)throw new Error('Studio registry incomplete - '+problems.join(', '));
}
