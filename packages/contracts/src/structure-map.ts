// Part XVII (XVII.1, I13): the machine-readable structure map. Pure: it reads the registry and places it.
//
// Every engine, workflow, studio, brain and persona sits in exactly one of the eight layers, and every placement
// names exactly one Workbench surface. The published diagram is generated from this file, never drawn by hand.
//
// The surface assignment is a first pass, not a governance decision. XVII.1's own table is used wherever it names an
// engine; otherwise the owner decides. The test enforces that every ID has exactly one surface, not that the choice is
// right, so a later review can move a placement without breaking the map.
import {getBlueprintV2Inventory,type BlueprintInventory} from './blueprint-v2.js';

export type StructureLayer='CONTROL_PLANE'|'EXPERIENCE'|'WORKFORCE'|'ENGINES'|'RULE_PACKS'|'APPROVAL_SPINE'|'DATA_PLANE'|'EDGE';
export type EngineBand='DECIDE'|'MAKE'|'REVIEW'|'RUN';
export type WorkbenchSurface='PLAN'|'PRODUCE'|'APPROVE'|'SHIP'|'PROVE'|'CORE';

export type StructureLayerDefinition={id:StructureLayer;order:number;name:string;carriesRegistryIds:boolean;note:string};
export type StructurePlacement={id:string;family:'ENGINE'|'WORKFLOW'|'STUDIO'|'BRAIN'|'PERSONA';layer:StructureLayer;surface:WorkbenchSurface;
 spine:boolean;band?:EngineBand;canonicalAgentId?:string};
export type StructureMapReport={placements:StructurePlacement[];unplaced:string[];duplicated:string[];
 byLayer:Record<StructureLayer,string[]>;bySurface:Record<WorkbenchSurface,string[]>};

export const STRUCTURE_LAYERS:readonly StructureLayerDefinition[]=[
 {id:'CONTROL_PLANE',order:1,name:'Control plane',carriesRegistryIds:true,note:'Identity, entitlements, routing policy, model and tool gateways, release machinery'},
 {id:'EXPERIENCE',order:2,name:'Experience',carriesRegistryIds:true,note:'The thirteen studios and the design-system engine'},
 {id:'WORKFORCE',order:3,name:'Workforce',carriesRegistryIds:true,note:'The ten brains and thirteen personas'},
 {id:'ENGINES',order:4,name:'Engines',carriesRegistryIds:true,note:'The fifty engines and ninety-nine workflow families, each with a band'},
 {id:'RULE_PACKS',order:5,name:'Rule packs',carriesRegistryIds:false,note:'Pack data, not capabilities: industry-packs.ts today, E53 later'},
 {id:'APPROVAL_SPINE',order:6,name:'Approval spine',carriesRegistryIds:false,note:'The approval path itself; placements carry spine:true to show what travels on it'},
 {id:'DATA_PLANE',order:7,name:'Data plane',carriesRegistryIds:false,note:'Postgres, object storage, the event plane'},
 {id:'EDGE',order:8,name:'Edge',carriesRegistryIds:false,note:'The web app and the BFF'},
];

/** The band an owner's engines and workflows run in. An owner missing here is a placement failure, not a guess. */
export const ENGINE_BAND_BY_OWNER:Readonly<Record<string,EngineBand>>={
 'Business & Brand Knowledge':'DECIDE','CampaignService':'DECIDE','Customer Data':'DECIDE','Market Research & Acquisition':'DECIDE','MarketingLearningService':'DECIDE',
 'MarketingProduct':'DECIDE','Measurement':'DECIDE','Product & Pricing Bridge':'DECIDE','Strategy & Campaign':'DECIDE',
 BrandMasterRevision:'MAKE','BrandMasterService':'MAKE','Conversion & Growth':'MAKE','Creative & DAM':'MAKE','CreativeProduction':'MAKE',
 'Demand & Leads':'MAKE',DigitalAssetManagement:'MAKE','Email & Messaging':'MAKE',
 ApprovalService:'REVIEW','Compliance Engineering':'REVIEW',MarketingIncidentResponseService:'REVIEW',SkillReleaseService:'REVIEW',
 'AI Operations':'RUN',AgentRuntime:'RUN','Audience & Consent':'RUN',BrainRunLedgerService:'RUN',Experience:'RUN',GovernedModelService:'RUN',
 'Identity & Governance':'RUN','Integration Hub':'RUN','Loyalty & Retention':'RUN','Marketing Workspace':'RUN',MarketingPerformanceService:'RUN',
 MarketingWorkflowService:'RUN','Paid Media':'RUN','Platform Operations':'RUN',ReportingService:'RUN',SettingsService:'RUN',
 'Social & Community':'RUN','Tenancy & Commercial':'RUN',TenantBrandService:'RUN',
};

/** Which of the five Workbench surfaces an owner's work lands on, or CORE for platform machinery. */
export const SURFACE_BY_OWNER:Readonly<Record<string,WorkbenchSurface>>={
 'Business & Brand Knowledge':'PLAN',CampaignService:'PLAN','Customer Data':'PLAN','Market Research & Acquisition':'PLAN',MarketingLearningService:'PLAN',
 MarketingProduct:'PLAN','Product & Pricing Bridge':'PLAN','Strategy & Campaign':'PLAN','Audience & Consent':'PLAN',
 BrandMasterRevision:'PRODUCE',BrandMasterService:'PRODUCE','Conversion & Growth':'PRODUCE','Creative & DAM':'PRODUCE',CreativeProduction:'PRODUCE',
 'Demand & Leads':'PRODUCE',DigitalAssetManagement:'PRODUCE',
 ApprovalService:'APPROVE','Compliance Engineering':'APPROVE',MarketingIncidentResponseService:'APPROVE',
 'AI Operations':'SHIP','Email & Messaging':'SHIP','Integration Hub':'SHIP','Loyalty & Retention':'SHIP',MarketingWorkflowService:'SHIP',
 'Paid Media':'SHIP','Social & Community':'SHIP',
 MarketingPerformanceService:'PROVE',Measurement:'PROVE',ReportingService:'PROVE',
 // S01 Executive Command Center is a studio, and it belongs in the Core: it reads across every surface and decides
 // nothing itself, so placing it on PLAN would promise it plans.
 MarketingCommandCenterService:'CORE',
 AgentRuntime:'CORE',BrainRunLedgerService:'CORE',Experience:'CORE',GovernedModelService:'CORE','Identity & Governance':'CORE',
 'Marketing Workspace':'CORE','Platform Operations':'CORE',SettingsService:'CORE',SkillReleaseService:'CORE','Tenancy & Commercial':'CORE',
 TenantBrandService:'CORE',
};

/** Engines and workflows that live outside the engines layer. */
export const LAYER_OVERRIDES:Readonly<Record<string,StructureLayer>>={
 E27:'CONTROL_PLANE',E28:'CONTROL_PLANE',E47:'CONTROL_PLANE',E50:'CONTROL_PLANE',E49:'EXPERIENCE',
 WF13:'CONTROL_PLANE',WF14:'CONTROL_PLANE',WF22:'CONTROL_PLANE',WF72:'CONTROL_PLANE',
};

/** Surface overrides where XVII.1's table names a surface the owner would not give. */
export const SURFACE_OVERRIDES:Readonly<Record<string,WorkbenchSurface>>={E24:'APPROVE',E27:'PRODUCE',E29:'APPROVE',E37:'PLAN',E40:'APPROVE'};

/** Which surface each canonical executing agent works on. Anything unlisted is Core machinery. */
export const SURFACE_BY_AGENT:Readonly<Record<string,WorkbenchSurface>>={
 'MKT-CMO-001':'PLAN','MKT-STR-001':'PLAN','MKT-PM-001':'PLAN',
 'MKT-CONT-001':'PRODUCE','MKT-CREATIVE-001':'PRODUCE','MKT-BRAND-001':'PRODUCE',
 'MKT-SCI-001':'APPROVE',
 'MKT-OPS-001':'SHIP','MKT-CRM-001':'SHIP','MKT-SOC-001':'SHIP','MKT-EVENT-001':'SHIP',
 'MKT-ANA-001':'PROVE','MKT-GROWTH-001':'PROVE',
};

export const WORKBENCH_SURFACES:readonly WorkbenchSurface[]=['PLAN','PRODUCE','APPROVE','SHIP','PROVE','CORE'];
const emptyByLayer=():Record<StructureLayer,string[]>=>({CONTROL_PLANE:[],EXPERIENCE:[],WORKFORCE:[],ENGINES:[],RULE_PACKS:[],APPROVAL_SPINE:[],DATA_PLANE:[],EDGE:[]});
const emptyBySurface=():Record<WorkbenchSurface,string[]>=>({PLAN:[],PRODUCE:[],APPROVE:[],SHIP:[],PROVE:[],CORE:[]});
const onSpine=(id:string,owner:string)=>owner==='ApprovalService'||id==='E29'||id==='E40';

/** Places every registry ID once. An ID whose owner has no band is reported as unplaced rather than guessed. */
export function buildStructureMap(inventory:BlueprintInventory=getBlueprintV2Inventory()):StructureMapReport{
 const placed=new Map<string,StructurePlacement>(),unplaced:string[]=[],duplicated:string[]=[];
 const place=(p:StructurePlacement)=>{if(placed.has(p.id)){duplicated.push(p.id);return;}placed.set(p.id,p);};
 const engine=(id:string,owner:string,family:'ENGINE'|'WORKFLOW')=>{
  const layer=LAYER_OVERRIDES[id]??'ENGINES',surface=SURFACE_OVERRIDES[id]??SURFACE_BY_OWNER[owner]??'CORE';
  const band=layer==='ENGINES'?ENGINE_BAND_BY_OWNER[owner]:undefined;
  if(layer==='ENGINES'&&!band){unplaced.push(id);return;}
  place({id,family,layer,surface,spine:onSpine(id,owner),...(band?{band}:{})});
 };
 for(const s of inventory.studios)place({id:s.id,family:'STUDIO',layer:'EXPERIENCE',surface:SURFACE_BY_OWNER[s.owner]??'CORE',spine:onSpine(s.id,s.owner)});
 for(const b of inventory.brains)place({id:b.id,family:'BRAIN',layer:'WORKFORCE',surface:SURFACE_BY_AGENT[b.canonicalAgentId]??'CORE',spine:false,canonicalAgentId:b.canonicalAgentId});
 for(const p of inventory.personas)place({id:p.id,family:'PERSONA',layer:'WORKFORCE',surface:SURFACE_BY_AGENT[p.canonicalAgentId]??'CORE',spine:false,canonicalAgentId:p.canonicalAgentId});
 for(const e of inventory.engines)engine(e.id,e.owner,'ENGINE');
 for(const w of inventory.workflows)engine(w.id,w.owner,'WORKFLOW');
 const placements=[...placed.values()],byLayer=emptyByLayer(),bySurface=emptyBySurface();
 for(const p of placements){byLayer[p.layer].push(p.id);bySurface[p.surface].push(p.id);}
 return{placements,unplaced,duplicated,byLayer,bySurface};
}

/** Throws one error naming every unplaced and duplicated ID, so the build fails on the offending ID, not on a count. */
export function assertStructureMapComplete(inventory?:BlueprintInventory):void{
 const r=buildStructureMap(inventory);
 const problems=[...r.unplaced.map(id=>'unplaced: '+id),...r.duplicated.map(id=>'duplicated: '+id)];
 if(problems.length)throw new Error('Structure map incomplete - '+problems.join(', '));
}

/** The surface a registry ID belongs to, or null when the ID is not in the registry. */
export function surfaceForRegistryId(id:string,inventory?:BlueprintInventory):WorkbenchSurface|null{
 return buildStructureMap(inventory).placements.find(p=>p.id===id)?.surface??null;
}
