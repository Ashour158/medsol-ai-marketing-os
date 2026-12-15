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
 id:string;label:string;labelAr:string;helpHref:string;group:TabGroup;path:string;requiredPermission:PermissionId;
 maturity:TabMaturity;defaultEnabled:boolean;defaultOrder:number;
 /** Cannot be disabled by tab management (prevents admin lockout / losing alerts). */
 locked?:boolean;
 /** Existing Command Center panel id this tab reuses during migration, if any. */
 legacyPanelId?:string;
}
const t=(id:string,label:string,labelAr:string,group:TabGroup,requiredPermission:PermissionId,maturity:TabMaturity,defaultOrder:number,
 extra:Partial<WorkspaceTab>={}):WorkspaceTab=>({id,label,labelAr,helpHref:'/app/support?from='+id,group,path:'/app/'+id,requiredPermission,maturity,defaultEnabled:true,defaultOrder,...extra});

export const WORKSPACE_TABS:readonly WorkspaceTab[]=[
 t('home','Home & daily brief','الرئيسية والموجز اليومي','Home','dashboard:view','LIVE',10,{locked:true}),
 t('dashboards','Dashboards','لوحات المعلومات','Home','dashboard:view','LIVE',20),
 t('cmo','CMO dashboard','لوحة مدير التسويق','Home','dashboard:view','INTERNAL',21),
 t('copilot','Marketing co-pilot','المساعد التسويقي','Home','agents:view','INTERNAL',12),
 t('inbox','Inbox & notifications','البريد الوارد والإشعارات','Home','notifications:view','LIVE',30,{locked:true}),
 t('tasks','Tasks & requests','المهام والطلبات','Home','tasks:view','BETA',40),
 t('support','Help & support','المساعدة والدعم','Home','support:view','BETA',50),
 t('calendar','Marketing calendar','تقويم التسويق','Plan','calendar:view','LIVE',110,{legacyPanelId:'moments-calendar'}),
 t('campaigns','Campaigns & objectives','الحملات والأهداف','Plan','campaign:view','LIVE',120,{legacyPanelId:'portfolio'}),
 t('strategy','Strategy & briefs','الاستراتيجية والموجزات','Plan','campaign:edit','LIVE',130,{legacyPanelId:'strategy'}),
 t('budget','Plans & budget','الخطط والميزانية','Plan','budget:view','BETA',140),
 t('company','Company setup','إعداد الشركة','Plan','company:view','BETA',100),
 t('goals','Goals & KPIs','الأهداف ومؤشرات الأداء','Plan','budget:view','BETA',145),
 t('events','Events & webinars','الفعاليات والندوات','Plan','events:view','BETA',150),
 t('field','Offline & field marketing','التسويق الميداني','Plan','field:view','BETA',160),
 t('engagements','Professional engagement','المشاركة المهنية','Plan','engagements:view','BETA',170),
 t('journey','Campaign journey','رحلة الحملة','Create','campaign:view','SIMULATION',210,{legacyPanelId:'journey'}),
 t('content','Content studio (AI drafts)','استوديو المحتوى','Create','agents:view','LIVE',215),
 t('creative','Creative studio','الاستوديو الإبداعي','Create','creative:view','LIVE',220,{legacyPanelId:'creative'}),
 t('brand','Brand & voice','العلامة ونبرة الخطاب','Create','brand:view','BETA',205),
 t('collateral','Collateral & presentations','العروض والمواد','Create','collateral:view','BETA',222),
 t('media','Photo & video editor','محرر الصور والفيديو','Create','creative:view','BETA',224),
 t('motion','Motion studio (video)','استوديو الحركة','Create','creative:view','BETA',225),
 t('ugc','UGC & content rights','محتوى المستخدمين والحقوق','Create','ugc:view','BETA',226),
 t('localization','Localization & regional release','التوطين والنشر الإقليمي','Create','creative:view','BETA',227),
 t('templates','Editable templates','القوالب القابلة للتحرير','Create','creative:view','BETA',228),
 t('compliance','Regulated review','المراجعة التنظيمية','Create','compliance:view','BETA',235),
 t('approvals','Approvals','الموافقات','Create','approvals:view','LIVE',230,{legacyPanelId:'approvals'}),
 t('social','Social publishing','النشر الاجتماعي','Publish','social:view','SIMULATION',310,{legacyPanelId:'social'}),
 t('email','Email & journeys','البريد الإلكتروني والرحلات','Publish','email:view','SIMULATION',320,{legacyPanelId:'email'}),
 t('ads','Advertising','الإعلانات','Publish','ads:view','SIMULATION',330),
 t('web','Website','الموقع الإلكتروني','Publish','web:view','SIMULATION',340),
 t('leads','Leads & sales feedback','العملاء المحتملون وملاحظات المبيعات','Publish','leads:view','SIMULATION',350),
 t('community','Community & comments','المجتمع والتعليقات','Publish','social:view','SIMULATION',315),
 t('social-inbox','Social inbox (comments & messages)','صندوق التواصل الاجتماعي','Publish','social:view','SIMULATION',316),
 t('growth','Tracking links, leads & revenue','روابط التتبع والعملاء والإيرادات','Publish','leads:view','INTERNAL',352),
 t('performance','Performance','الأداء','Measure','analytics:view','INTERNAL',410,{legacyPanelId:'performance'}),
 t('reports','Reports','التقارير','Measure','reports:view','INTERNAL',420),
 t('readiness','Campaign readiness','جاهزية الحملة','Measure','campaign:view','LIVE',430,{legacyPanelId:'readiness-board'}),
 t('agents','AI agents','وكلاء الذكاء الاصطناعي','Intelligence','agents:view','LIVE',510,{legacyPanelId:'agent-brain'}),
 t('market-intelligence','Market intelligence','معلومات السوق','Intelligence','knowledge:view','LIVE',520,{legacyPanelId:'market-intelligence'}),
 t('trends','Trends & competitors','الاتجاهات والمنافسون','Intelligence','trends:view','BETA',515),
 t('workforce','AI workforce','فريق الذكاء الاصطناعي','Intelligence','workforce:view','BETA',545),
 t('knowledge','Knowledge & memory','المعرفة والذاكرة','Intelligence','knowledge:view','LIVE',530,{legacyPanelId:'knowledge'}),
 t('workflows','Workflow studio','استوديو سير العمل','Intelligence','workflow:view','SIMULATION',540,{legacyPanelId:'workflow-studio'}),
 t('blueprints','Blueprint studio','استوديو المخططات','Intelligence','workflow:view','SIMULATION',542),
 t('users','Users & roles','المستخدمون والأدوار','Admin','users:view','LIVE',610,{locked:true}),
 t('rules','Approval rules','قواعد الموافقة','Admin','rules:manage','LIVE',620),
 t('settings','Settings','الإعدادات','Admin','settings:view','LIVE',630,{locked:true}),
 t('integrations','Integrations','التكاملات','Admin','integrations:view','SIMULATION',640,{legacyPanelId:'integrations'}),
 t('tab-management','Tabs & navigation','علامات التبويب والتنقل','Admin','tabs:manage','LIVE',650,{locked:true}),
 t('audit','Audit trail','سجل التدقيق','Admin','audit:view','LIVE',660),
 t('configuration','Configuration & kits','الإعداد وحزم العمل','Admin','config:view','BETA',670),
 t('operations','Operations & incidents','العمليات والحوادث','Operate','operations:view','LIVE',710,{legacyPanelId:'operations'}),
 t('quality','Quality & safety','الجودة والسلامة','Operate','quality:view','BETA',720),
 t('acceptance','Release acceptance','قبول الإصدار','Operate','operations:view','LIVE',720,{legacyPanelId:'acceptance',defaultEnabled:false})
];
export const WORKSPACE_HUBS=[
 {id:'home',label:'Home',labelAr:'الرئيسية',icon:'home',sections:['home','inbox','copilot','support']},
 {id:'plan',label:'Plan',labelAr:'التخطيط',icon:'calendar',sections:['campaigns','strategy','calendar','tasks','budget','readiness','journey','workflows','blueprints']},
 {id:'create',label:'Create',labelAr:'الإنشاء',icon:'edit',sections:['content','creative','media','motion','email','collateral','localization','agents','workforce']},
 {id:'review',label:'Review',labelAr:'المراجعة',icon:'check',sections:['approvals','compliance','ugc']},
 {id:'publish',label:'Publish',labelAr:'النشر',icon:'send',sections:['social','ads','social-inbox','events','leads','web','community','growth','field','engagements']},
 {id:'insights',label:'Insights',labelAr:'الرؤى',icon:'chart',sections:['dashboards','reports','templates','performance','goals','cmo','market-intelligence','trends']},
 {id:'knowledge',label:'Knowledge',labelAr:'المعرفة',icon:'book',sections:['knowledge','brand']},
 // Automation is a Settings view. Existing preferences and navigation controls remain section owners.
 {id:'settings',label:'Settings',labelAr:'الإعدادات',icon:'settings',
  sections:['company','users','settings','rules','tab-management','integrations','configuration','audit','quality','operations','acceptance'],
  automation:{id:'automation',label:'Rules and schedules',labelAr:'القواعد والجداول',after:'rules'}},
] as const;
export type WorkspaceHubId=typeof WORKSPACE_HUBS[number]['id'];
export type WorkspaceHub=typeof WORKSPACE_HUBS[number];

const TAB_IDS=new Set(WORKSPACE_TABS.map(x=>x.id));

/** Organization-level layout managed by `tabs:manage`; stored as a versioned settings document. */
export interface TabLayoutEntry{tabId:string;enabled:boolean;order:number;label?:string}
export interface TabLayout{version:number;entries:readonly TabLayoutEntry[];
 /** Optional per-role defaults: role key → tab ids pinned first. */
 rolePins?:Readonly<Record<string,readonly string[]>>}

/** Part XVIII.4 default pinned tabs per role, used when the organization layout sets no pins for that role (max 8, org layout always wins). */
export const ROLE_DEFAULT_PINS:Readonly<Record<string,readonly string[]>>={
 'media-buyer':['ads','budget','performance','leads','reports'],
 'social-manager':['social','calendar','content','creative','social-inbox','trends'],
 'community-manager':['community','social-inbox','ugc','leads','trends'],
 'event-planner':['events','field','engagements','collateral','tasks','budget'],
 'marketing-director':['cmo','budget','approvals','goals'],
 'marketing-manager':['campaigns','tasks','calendar','approvals'],
 'content-creator':['content','creative','tasks']
};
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
/** Tabs whose API routes enforce brand scope (apps/api/src/brand-access.ts). Brand-restricted users see only these. */
export const BRAND_SCOPED_TAB_IDS=['campaigns','content','approvals','inbox'] as const;
export function visibleTabs(granted:readonly PermissionId[],layout:TabLayout=defaultTabLayout(),roleKey?:string,brandScoped=false):VisibleTab[]{
 const byId=new Map(layout.entries.map(e=>[e.tabId,e]));
 const pins=roleKey?layout.rolePins?.[roleKey]??ROLE_DEFAULT_PINS[roleKey]??[]:[];
 return WORKSPACE_TABS.filter(tab=>{
  if(!isPermissionId(tab.requiredPermission)||!granted.includes(tab.requiredPermission))return false;
  if(brandScoped&&!(BRAND_SCOPED_TAB_IDS as readonly string[]).includes(tab.id))return false;
  const entry=byId.get(tab.id);
  return tab.locked?true:entry?entry.enabled:tab.defaultEnabled;
 }).map(tab=>{const e=byId.get(tab.id);return{...tab,label:e?.label??tab.label,order:e?.order??tab.defaultOrder,pinned:pins.includes(tab.id)};})
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.order-b.order);
}
