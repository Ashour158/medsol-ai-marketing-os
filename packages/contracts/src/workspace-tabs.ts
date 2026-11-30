import { isPermissionId, type PermissionId } from './access-catalog.js';

/**
 * Launch contract L2 — managed workspace tabs.
 *
 * One registry of product workspaces. The web shell renders a tab only when the
 * user holds `requiredPermission` AND the organization layout enables it; the
 * API independently enforces every call (hiding a tab is never authorization).
 */
export type TabGroup='Home'|'Plan'|'Create'|'Publish'|'Measure'|'Intelligence'|'Admin'|'Operate';
/** LIVE = real persisted workflow; SIMULATION = offline/synthetic, labelled in UI;
 * INTERNAL = real records, but only this system's own data until analytics/CRM sources are connected. */
export type TabMaturity='LIVE'|'BETA'|'SIMULATION'|'INTERNAL';
export interface WorkspaceTab{
 id:string;label:string;group:TabGroup;path:string;requiredPermission:PermissionId;
 maturity:TabMaturity;defaultEnabled:boolean;defaultOrder:number;
 /** Cannot be disabled by tab management (prevents admin lockout / losing alerts). */
 locked?:boolean;
 /** Existing Command Center panel id this tab reuses during migration, if any. */
 legacyPanelId?:string;
}
const t=(id:string,label:string,group:TabGroup,requiredPermission:PermissionId,maturity:TabMaturity,defaultOrder:number,
 extra:Partial<WorkspaceTab>={}):WorkspaceTab=>({id,label,group,path:'/app/'+id,requiredPermission,maturity,defaultEnabled:true,defaultOrder,...extra});

export const WORKSPACE_TABS:readonly WorkspaceTab[]=[
 t('home','Home & daily brief','Home','dashboard:view','LIVE',10,{locked:true}),
 t('dashboards','Dashboards','Home','dashboard:view','LIVE',20),
 t('inbox','Inbox & notifications','Home','notifications:view','LIVE',30,{locked:true}),
 t('tasks','Tasks & requests','Home','tasks:view','BETA',40),
 t('support','Help & support','Home','support:view','BETA',50),
 t('calendar','Marketing calendar','Plan','calendar:view','LIVE',110,{legacyPanelId:'moments-calendar'}),
 t('campaigns','Campaigns & objectives','Plan','campaign:view','LIVE',120,{legacyPanelId:'portfolio'}),
 t('strategy','Strategy & briefs','Plan','campaign:edit','LIVE',130,{legacyPanelId:'strategy'}),
 t('budget','Plans & budget','Plan','budget:view','BETA',140),
 t('company','Company setup','Plan','company:view','BETA',100),
 t('goals','Goals & KPIs','Plan','budget:view','BETA',145),
 t('events','Events & webinars','Plan','events:view','BETA',150),
 t('field','Offline & field marketing','Plan','field:view','BETA',160),
 t('engagements','Professional engagement','Plan','engagements:view','BETA',170),
 t('journey','Campaign journey','Create','campaign:view','SIMULATION',210,{legacyPanelId:'journey'}),
 t('content','Content studio (AI drafts)','Create','agents:view','LIVE',215),
 t('creative','Creative studio','Create','creative:view','LIVE',220,{legacyPanelId:'creative'}),
 t('brand','Brand & voice','Create','brand:view','BETA',205),
 t('collateral','Collateral & presentations','Create','collateral:view','BETA',222),
 t('media','Photo & video editor','Create','creative:view','BETA',224),
 t('motion','Motion studio (video)','Create','creative:view','BETA',225),
 t('ugc','UGC & content rights','Create','ugc:view','BETA',226),
 t('localization','Localization & regional release','Create','creative:view','BETA',227),
 t('templates','Editable templates','Create','creative:view','BETA',228),
 t('compliance','Regulated review','Create','compliance:view','BETA',235),
 t('approvals','Approvals','Create','approvals:view','LIVE',230,{legacyPanelId:'approvals'}),
 t('social','Social publishing','Publish','social:view','SIMULATION',310,{legacyPanelId:'social'}),
 t('email','Email & journeys','Publish','email:view','SIMULATION',320,{legacyPanelId:'email'}),
 t('ads','Advertising','Publish','ads:view','SIMULATION',330),
 t('web','Website','Publish','web:view','SIMULATION',340),
 t('leads','Leads & sales feedback','Publish','leads:view','SIMULATION',350),
 t('community','Community & comments','Publish','social:view','SIMULATION',315),
 t('performance','Performance','Measure','analytics:view','INTERNAL',410,{legacyPanelId:'performance'}),
 t('reports','Reports','Measure','reports:view','INTERNAL',420),
 t('readiness','Campaign readiness','Measure','campaign:view','LIVE',430,{legacyPanelId:'readiness-board'}),
 t('agents','AI agents','Intelligence','agents:view','LIVE',510,{legacyPanelId:'agent-brain'}),
 t('market-intelligence','Market intelligence','Intelligence','knowledge:view','LIVE',520,{legacyPanelId:'market-intelligence'}),
 t('trends','Trends & competitors','Intelligence','trends:view','BETA',515),
 t('workforce','AI workforce','Intelligence','workforce:view','BETA',545),
 t('knowledge','Knowledge & memory','Intelligence','knowledge:view','LIVE',530,{legacyPanelId:'knowledge'}),
 t('workflows','Workflow studio','Intelligence','workflow:view','SIMULATION',540,{legacyPanelId:'workflow-studio'}),
 t('blueprints','Blueprint studio','Intelligence','workflow:view','SIMULATION',542),
 t('users','Users & roles','Admin','users:view','LIVE',610,{locked:true}),
 t('rules','Approval rules','Admin','rules:manage','LIVE',620),
 t('settings','Settings','Admin','settings:view','LIVE',630,{locked:true}),
 t('integrations','Integrations','Admin','integrations:view','SIMULATION',640,{legacyPanelId:'integrations'}),
 t('tab-management','Tabs & navigation','Admin','tabs:manage','LIVE',650,{locked:true}),
 t('audit','Audit trail','Admin','audit:view','LIVE',660),
 t('configuration','Configuration & kits','Admin','config:view','BETA',670),
 t('operations','Operations & incidents','Operate','operations:view','LIVE',710,{legacyPanelId:'operations'}),
 t('quality','Quality & safety','Operate','quality:view','BETA',720),
 t('acceptance','Release acceptance','Operate','operations:view','LIVE',720,{legacyPanelId:'acceptance',defaultEnabled:false})
];
const TAB_IDS=new Set(WORKSPACE_TABS.map(x=>x.id));

/** Organization-level layout managed by `tabs:manage`; stored as a versioned settings document. */
export interface TabLayoutEntry{tabId:string;enabled:boolean;order:number;label?:string}
export interface TabLayout{version:number;entries:readonly TabLayoutEntry[];
 /** Optional per-role defaults: role key → tab ids pinned first. */
 rolePins?:Readonly<Record<string,readonly string[]>>}

export function defaultTabLayout():TabLayout{
 return{version:1,entries:WORKSPACE_TABS.map(x=>({tabId:x.id,enabled:x.defaultEnabled,order:x.defaultOrder}))};
}
export function validateTabLayout(raw:unknown):{ok:true;layout:TabLayout}|{ok:false;errors:string[]}{
 const errors:string[]=[];
 const l=raw as TabLayout;
 if(!l||typeof l!=='object'||!Array.isArray(l.entries)||!Number.isInteger(l.version)||l.version<1)return{ok:false,errors:['Invalid layout document']};
 const seen=new Set<string>();
 for(const e of l.entries){
  if(!e||typeof e.tabId!=='string'||!TAB_IDS.has(e.tabId)){errors.push('Unknown tab '+String(e?.tabId));continue;}
  if(seen.has(e.tabId))errors.push('Duplicate tab '+e.tabId);
  seen.add(e.tabId);
  if(typeof e.enabled!=='boolean'||!Number.isInteger(e.order)||e.order<0||e.order>10000)errors.push('Invalid entry for '+e.tabId);
  if(e.label!==undefined&&(typeof e.label!=='string'||e.label.trim().length<2||e.label.length>40))errors.push('Invalid label for '+e.tabId);
  const def=WORKSPACE_TABS.find(x=>x.id===e.tabId)!;
  if(def.locked&&e.enabled===false)errors.push(e.tabId+' is locked and cannot be disabled');
 }
 for(const [role,pins] of Object.entries(l.rolePins??{})){
  if(!/^[a-z0-9-]{2,64}$/.test(role)||!Array.isArray(pins)||pins.length>8||pins.some(p=>!TAB_IDS.has(p)))errors.push('Invalid pins for role '+role);
 }
 return errors.length?{ok:false,errors}:{ok:true,layout:l};
}
export interface VisibleTab extends WorkspaceTab{label:string;order:number;pinned:boolean}
/** Tabs a user should see: permission-gated, layout-filtered, ordered, role pins first. */
export function visibleTabs(granted:readonly PermissionId[],layout:TabLayout=defaultTabLayout(),roleKey?:string):VisibleTab[]{
 const byId=new Map(layout.entries.map(e=>[e.tabId,e]));
 const pins=roleKey?layout.rolePins?.[roleKey]??[]:[];
 return WORKSPACE_TABS.filter(tab=>{
  if(!isPermissionId(tab.requiredPermission)||!granted.includes(tab.requiredPermission))return false;
  const entry=byId.get(tab.id);
  return tab.locked?true:entry?entry.enabled:tab.defaultEnabled;
 }).map(tab=>{const e=byId.get(tab.id);return{...tab,label:e?.label??tab.label,order:e?.order??tab.defaultOrder,pinned:pins.includes(tab.id)};})
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.order-b.order);
}
