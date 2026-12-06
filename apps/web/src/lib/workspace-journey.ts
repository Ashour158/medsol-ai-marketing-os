import {WORKSPACE_TABS,type VisibleTab} from "@medsol/contracts";

/**
 * Sanctuary UX: organizes all 52 governed workspace tabs into 6 calm human journeys
 * with sub-stages, a 6-step lifecycle flow, 52-tab contextual handoffs, and instant search.
 * Pure presentation/navigation only — server RBAC remains authoritative.
 */
export type JourneyId="today"|"plan"|"create"|"ship"|"measure"|"govern";
export type JourneyTone="emerald"|"ochre"|"teal"|"coral"|"slate"|"plum";

export interface JourneySubGroup{
 id:string;
 label:string;
 labelAr:string;
 tabIds:readonly string[];
}

export interface JourneyStage{
 id:JourneyId;
 step:string;
 label:string;
 labelAr:string;
 tone:JourneyTone;
 tabIds:readonly string[];
 subGroups?:readonly JourneySubGroup[]|undefined;
}

export const JOURNEY_STAGES:readonly JourneyStage[]=[
 {
  id:"today",step:"01",label:"Today",labelAr:"اليوم",tone:"emerald",
  tabIds:["home","dashboards","inbox","tasks","support"],
 },
 {
  id:"plan",step:"02",label:"Strategy & Plan",labelAr:"الاستراتيجية والتخطيط",tone:"ochre",
  tabIds:["company","goals","budget","campaigns","strategy","journey","calendar","events","field","engagements"],
  subGroups:[
   {id:"foundations",label:"Foundations",labelAr:"الأساسيات",tabIds:["company","goals","budget"]},
   {id:"campaigns",label:"Campaigns",labelAr:"الحملات",tabIds:["campaigns","strategy","journey","calendar"]},
   {id:"live-field",label:"Live & Field",labelAr:"الميدان والفعاليات",tabIds:["events","field","engagements"]},
  ],
 },
 {
  id:"create",step:"03",label:"Create & Review",labelAr:"الإبداع والمراجعة",tone:"teal",
  tabIds:["brand","templates","content","creative","collateral","media","motion","localization","ugc","compliance"],
  subGroups:[
   {id:"brand-copy",label:"Brand & Copy",labelAr:"العلامة والمحتوى",tabIds:["brand","templates","content"]},
   {id:"visual-motion",label:"Visual & Motion",labelAr:"الاستوديو المرئي",tabIds:["creative","collateral","media","motion"]},
   {id:"rights-compliance",label:"Rights & Compliance",labelAr:"الحقوق والامتثال",tabIds:["localization","ugc","compliance"]},
  ],
 },
 {
  id:"ship",step:"04",label:"Approve & Publish",labelAr:"الموافقات والنشر",tone:"coral",
  tabIds:["approvals","readiness","social","community","email","ads","web","leads"],
  subGroups:[
   {id:"signoff-readiness",label:"Sign-off & Readiness",labelAr:"الموافقات والجاهزية",tabIds:["approvals","readiness"]},
   {id:"channels-demand",label:"Channels & Demand",labelAr:"القنوات والعملاء",tabIds:["social","community","email","ads","web","leads"]},
  ],
 },
 {
  id:"measure",step:"05",label:"Measure & Insights",labelAr:"القياس والرؤى",tone:"slate",
  tabIds:["performance","reports","trends","market-intelligence","knowledge"],
  subGroups:[
   {id:"performance",label:"Performance",labelAr:"الأداء",tabIds:["performance","reports"]},
   {id:"intelligence-knowledge",label:"Intelligence & Knowledge",labelAr:"الذكاء والمعرفة",tabIds:["trends","market-intelligence","knowledge"]},
  ],
 },
 {
  id:"govern",step:"06",label:"AI & Governance",labelAr:"الذكاء والحوكمة",tone:"plum",
  tabIds:["agents","workforce","workflows","blueprints","users","rules","settings","integrations","tab-management","configuration","audit","quality","operations","acceptance"],
  subGroups:[
   {id:"ai-studio",label:"AI Studio",labelAr:"استوديو الذكاء",tabIds:["agents","workforce","workflows","blueprints"]},
   {id:"access-workspace",label:"Access & Workspace",labelAr:"الإدارة والإعدادات",tabIds:["users","rules","settings","integrations","tab-management","configuration","audit"]},
   {id:"safety-ops",label:"Safety & Ops",labelAr:"السلامة والعمليات",tabIds:["quality","operations","acceptance"]},
  ],
 },
];

export interface LifecycleStep{
 id:string;
 step:number;
 label:string;
 labelAr:string;
 tone:JourneyTone;
}

/** Six-stage marketing lifecycle shown as a visual flow on Home and in the top journey ribbon. */
export const LIFECYCLE_STEPS:readonly LifecycleStep[]=[
 {id:"company",step:1,label:"Setup",labelAr:"الإعداد",tone:"ochre"},
 {id:"campaigns",step:2,label:"Plan",labelAr:"التخطيط",tone:"ochre"},
 {id:"content",step:3,label:"Create",labelAr:"الإبداع",tone:"teal"},
 {id:"approvals",step:4,label:"Approve",labelAr:"الموافقة",tone:"coral"},
 {id:"social",step:5,label:"Publish",labelAr:"النشر",tone:"coral"},
 {id:"dashboards",step:6,label:"Measure",labelAr:"القياس",tone:"emerald"},
];

export interface TabHandoff{
 nextTabId:string;
 nextLabel:string;
 nextLabelAr:string;
 relatedTabIds?:readonly string[]|undefined;
}

/** Complete 52-tab contextual handoffs guiding users smoothly from one step to the next. */
export const TAB_HANDOFFS:Readonly<Record<string,TabHandoff>>={
 // 01 Today (5)
 home:{nextTabId:"dashboards",nextLabel:"Open dashboards",nextLabelAr:"افتح لوحات المعلومات",relatedTabIds:["approvals","calendar"]},
 dashboards:{nextTabId:"campaigns",nextLabel:"Open campaigns",nextLabelAr:"افتح الحملات",relatedTabIds:["reports","budget"]},
 inbox:{nextTabId:"approvals",nextLabel:"Review approvals",nextLabelAr:"راجع الموافقات",relatedTabIds:["tasks"]},
 tasks:{nextTabId:"campaigns",nextLabel:"View campaigns",nextLabelAr:"عرض الحملات",relatedTabIds:["calendar"]},
 support:{nextTabId:"home",nextLabel:"Back to Home",nextLabelAr:"العودة للرئيسية"},

 // 02 Strategy & Plan (10)
 company:{nextTabId:"goals",nextLabel:"Set goals & KPIs",nextLabelAr:"حدد الأهداف والمؤشرات",relatedTabIds:["brand"]},
 goals:{nextTabId:"budget",nextLabel:"Plan budgets",nextLabelAr:"خطط الميزانيات",relatedTabIds:["campaigns"]},
 budget:{nextTabId:"campaigns",nextLabel:"Open campaigns",nextLabelAr:"افتح الحملات",relatedTabIds:["strategy","dashboards"]},
 campaigns:{nextTabId:"strategy",nextLabel:"Write strategy",nextLabelAr:"اكتب الاستراتيجية",relatedTabIds:["journey","readiness"]},
 strategy:{nextTabId:"journey",nextLabel:"Walk campaign journey",nextLabelAr:"تتبع رحلة الحملة",relatedTabIds:["calendar"]},
 journey:{nextTabId:"calendar",nextLabel:"Check calendar",nextLabelAr:"راجع التقويم",relatedTabIds:["readiness"]},
 calendar:{nextTabId:"content",nextLabel:"Draft content",nextLabelAr:"اكتب المحتوى",relatedTabIds:["social"]},
 events:{nextTabId:"field",nextLabel:"Field marketing",nextLabelAr:"التسويق الميداني",relatedTabIds:["calendar"]},
 field:{nextTabId:"engagements",nextLabel:"Professional engagement",nextLabelAr:"المشاركة المهنية",relatedTabIds:["events"]},
 engagements:{nextTabId:"brand",nextLabel:"Check brand voice",nextLabelAr:"راجع نبرة العلامة",relatedTabIds:["compliance"]},

 // 03 Create & Review (10)
 brand:{nextTabId:"templates",nextLabel:"Browse templates",nextLabelAr:"تصفح القوالب",relatedTabIds:["content"]},
 templates:{nextTabId:"content",nextLabel:"Open Content studio",nextLabelAr:"افتح استوديو المحتوى",relatedTabIds:["creative"]},
 content:{nextTabId:"creative",nextLabel:"Open Creative studio",nextLabelAr:"افتح الاستوديو الإبداعي",relatedTabIds:["compliance","approvals"]},
 creative:{nextTabId:"collateral",nextLabel:"Build collateral",nextLabelAr:"أنشئ العروض والمواد",relatedTabIds:["media","approvals"]},
 collateral:{nextTabId:"media",nextLabel:"Edit media",nextLabelAr:"حرر الوسائط",relatedTabIds:["compliance"]},
 media:{nextTabId:"motion",nextLabel:"Open Motion studio",nextLabelAr:"افتح استوديو الحركة",relatedTabIds:["creative"]},
 motion:{nextTabId:"localization",nextLabel:"Localize assets",nextLabelAr:"وطّن المحتوى",relatedTabIds:["ugc"]},
 localization:{nextTabId:"ugc",nextLabel:"Verify UGC rights",nextLabelAr:"تحقق من حقوق المحتوى",relatedTabIds:["compliance"]},
 ugc:{nextTabId:"compliance",nextLabel:"Regulated review",nextLabelAr:"المراجعة التنظيمية",relatedTabIds:["approvals"]},
 compliance:{nextTabId:"approvals",nextLabel:"Go to Approvals",nextLabelAr:"انتقل للموافقات",relatedTabIds:["readiness"]},

 // 04 Approve & Publish (8)
 approvals:{nextTabId:"readiness",nextLabel:"Check readiness",nextLabelAr:"تحقق من الجاهزية",relatedTabIds:["social"]},
 readiness:{nextTabId:"social",nextLabel:"Open Social",nextLabelAr:"افتح النشر الاجتماعي",relatedTabIds:["approvals"]},
 social:{nextTabId:"community",nextLabel:"Monitor community",nextLabelAr:"تابع المجتمع",relatedTabIds:["calendar","performance"]},
 community:{nextTabId:"email",nextLabel:"Email journeys",nextLabelAr:"رحلات البريد",relatedTabIds:["quality"]},
 email:{nextTabId:"ads",nextLabel:"Advertising",nextLabelAr:"الإعلانات",relatedTabIds:["leads"]},
 ads:{nextTabId:"web",nextLabel:"Website checks",nextLabelAr:"فحوصات الموقع",relatedTabIds:["performance"]},
 web:{nextTabId:"leads",nextLabel:"Leads pipeline",nextLabelAr:"العملاء المحتملون",relatedTabIds:["performance"]},
 leads:{nextTabId:"performance",nextLabel:"Measure results",nextLabelAr:"قياس النتائج",relatedTabIds:["reports"]},

 // 05 Measure & Insights (5)
 performance:{nextTabId:"reports",nextLabel:"Generate reports",nextLabelAr:"أنشئ التقارير",relatedTabIds:["dashboards"]},
 reports:{nextTabId:"dashboards",nextLabel:"Executive dashboards",nextLabelAr:"لوحات المعلومات",relatedTabIds:["performance"]},
 trends:{nextTabId:"market-intelligence",nextLabel:"Market intelligence",nextLabelAr:"معلومات السوق",relatedTabIds:["knowledge"]},
 "market-intelligence":{nextTabId:"knowledge",nextLabel:"Knowledge & memory",nextLabelAr:"المعرفة والذاكرة",relatedTabIds:["trends"]},
 knowledge:{nextTabId:"agents",nextLabel:"Configure AI agents",nextLabelAr:"إعداد وكلاء الذكاء",relatedTabIds:["market-intelligence"]},

 // 06 AI & Governance (14)
 agents:{nextTabId:"workforce",nextLabel:"AI workforce",nextLabelAr:"فريق الذكاء الاصطناعي",relatedTabIds:["workflows"]},
 workforce:{nextTabId:"workflows",nextLabel:"Workflow studio",nextLabelAr:"استوديو سير العمل",relatedTabIds:["agents"]},
 workflows:{nextTabId:"blueprints",nextLabel:"Blueprint studio",nextLabelAr:"استوديو المخططات",relatedTabIds:["agents"]},
 blueprints:{nextTabId:"users",nextLabel:"Manage access",nextLabelAr:"إدارة الصلاحيات",relatedTabIds:["workflows"]},
 users:{nextTabId:"rules",nextLabel:"Approval rules",nextLabelAr:"قواعد الموافقة",relatedTabIds:["settings"]},
 rules:{nextTabId:"settings",nextLabel:"Workspace settings",nextLabelAr:"إعدادات مساحة العمل",relatedTabIds:["approvals"]},
 settings:{nextTabId:"integrations",nextLabel:"Integrations",nextLabelAr:"التكاملات",relatedTabIds:["tab-management"]},
 integrations:{nextTabId:"tab-management",nextLabel:"Configure navigation",nextLabelAr:"تخصيص التنقل",relatedTabIds:["settings"]},
 "tab-management":{nextTabId:"configuration",nextLabel:"Configuration & kits",nextLabelAr:"الإعداد وحزم العمل",relatedTabIds:["settings"]},
 configuration:{nextTabId:"audit",nextLabel:"Inspect audit trail",nextLabelAr:"راجع سجل التدقيق",relatedTabIds:["settings"]},
 audit:{nextTabId:"quality",nextLabel:"Quality & safety",nextLabelAr:"الجودة والسلامة",relatedTabIds:["operations"]},
 quality:{nextTabId:"operations",nextLabel:"Operations console",nextLabelAr:"العمليات والحوادث",relatedTabIds:["audit"]},
 operations:{nextTabId:"acceptance",nextLabel:"Release acceptance",nextLabelAr:"قبول الإصدار",relatedTabIds:["performance","home"]},
 acceptance:{nextTabId:"home",nextLabel:"Return to Home",nextLabelAr:"العودة للرئيسية",relatedTabIds:["operations"]},
};

const TAB_TO_JOURNEY=new Map<string,JourneyStage>();
const TAB_ORDER=new Map<string,number>();
const TAB_TO_SUBGROUP=new Map<string,JourneySubGroup>();
for(const stage of JOURNEY_STAGES){
 stage.tabIds.forEach((id,index)=>{
  TAB_TO_JOURNEY.set(id,stage);
  TAB_ORDER.set(id,index);
 });
 for(const sg of stage.subGroups??[]){
  for(const id of sg.tabIds)TAB_TO_SUBGROUP.set(id,sg);
 }
}

export function journeyForTab(tabId:string):JourneyStage{
 return TAB_TO_JOURNEY.get(tabId)??JOURNEY_STAGES[0]!;
}

export function subGroupForTab(tabId:string):JourneySubGroup|null{
 return TAB_TO_SUBGROUP.get(tabId)??null;
}

export interface JourneyGroup{
 id:JourneyId|"pinned";
 step:string;
 label:string;
 labelAr:string;
 tone:JourneyTone;
 tabs:VisibleTab[];
}

export interface JourneySubGroupView{
 id:string;
 label:string;
 labelAr:string;
 tabs:VisibleTab[];
}

export function groupTabsByJourney(tabs:readonly VisibleTab[]):JourneyGroup[]{
 const pinned=tabs.filter(t=>t.pinned);
 const rest=tabs.filter(t=>!t.pinned);
 const groups:JourneyGroup[]=[];
 if(pinned.length){
  groups.push({id:"pinned",step:"★",label:"Pinned",labelAr:"المثبتة",tone:"emerald",tabs:[...pinned]});
 }
 for(const stage of JOURNEY_STAGES){
  const items=rest.filter(t=>TAB_TO_JOURNEY.get(t.id)?.id===stage.id);
  const hasCustomOrder=items.some(t=>t.order!==t.defaultOrder);
  items.sort((a,b)=>
   hasCustomOrder
    ?(a.order-b.order)||((TAB_ORDER.get(a.id)??999)-(TAB_ORDER.get(b.id)??999))
    :(TAB_ORDER.get(a.id)??999)-(TAB_ORDER.get(b.id)??999),
  );
  if(items.length){
   groups.push({id:stage.id,step:stage.step,label:stage.label,labelAr:stage.labelAr,tone:stage.tone,tabs:items});
  }
 }
 // Safety net: any future tab not yet listed in JOURNEY_STAGES stays visible under Govern.
 const unmapped=rest.filter(t=>!TAB_TO_JOURNEY.has(t.id));
 if(unmapped.length){
  const existing=groups.find(g=>g.id==="govern");
  if(existing)existing.tabs.push(...unmapped);
  else groups.push({id:"govern",step:"06",label:"AI & Governance",labelAr:"الذكاء والحوكمة",tone:"plum",tabs:unmapped});
 }
 return groups;
}

export function subGroupsForJourney(group:JourneyGroup):readonly JourneySubGroupView[]{
 if(group.id==="pinned")return [];
 const stage=JOURNEY_STAGES.find(s=>s.id===group.id);
 if(!stage?.subGroups?.length)return [];
 const assigned=new Set<string>();
 const out:JourneySubGroupView[]=[];
 for(const sg of stage.subGroups){
  const ids=new Set(sg.tabIds);
  for(const id of sg.tabIds)assigned.add(id);
  const tabs=group.tabs.filter(t=>ids.has(t.id));
  if(tabs.length)out.push({id:sg.id,label:sg.label,labelAr:sg.labelAr,tabs});
 }
 const remaining=group.tabs.filter(t=>!assigned.has(t.id));
 if(remaining.length)out.push({id:"other",label:"Other",labelAr:"أخرى",tabs:remaining});
 return out;
}

/** Suggests the next accessible step in the marketing lifecycle from the current workspace tab. */
export function nextLifecycleStep(tabId:string,visible:readonly VisibleTab[]):LifecycleStep|null{
 const visibleIds=new Set(visible.map(t=>t.id));
 const direct=LIFECYCLE_STEPS.findIndex(s=>s.id===tabId);
 const start=direct>=0?direct+1:LIFECYCLE_STEPS.findIndex(s=>journeyForTab(s.id).id===journeyForTab(tabId).id)+1;
 if(start<=0)return LIFECYCLE_STEPS.find(s=>s.id!==tabId&&visibleIds.has(s.id))??null;
 for(let i=start;i<LIFECYCLE_STEPS.length;i++){
  const step=LIFECYCLE_STEPS[i]!;
  if(visibleIds.has(step.id))return step;
 }
 return null;
}

export interface ContextualNextStep{
 id:string;
 label:string;
 labelAr:string;
 tone:JourneyTone;
}

/** Permission-safe contextual next step: checks TAB_HANDOFFS first, then falls back to nextLifecycleStep. */
export function nextContextualStep(tabId:string,visible:readonly VisibleTab[]):ContextualNextStep|null{
 const visibleIds=new Set(visible.map(t=>t.id));
 const handoff=Object.hasOwn(TAB_HANDOFFS,tabId)?TAB_HANDOFFS[tabId]:undefined;
 if(handoff&&handoff.nextTabId!==tabId&&visibleIds.has(handoff.nextTabId)){
  return {
   id:handoff.nextTabId,
   label:handoff.nextLabel,
   labelAr:handoff.nextLabelAr,
   tone:journeyForTab(handoff.nextTabId).tone,
  };
 }
 const fallback=nextLifecycleStep(tabId,visible);
 if(!fallback||fallback.id===tabId||!visibleIds.has(fallback.id))return null;
 return {
  id:fallback.id,
  label:fallback.label,
  labelAr:fallback.labelAr,
  tone:fallback.tone,
 };
}

export function searchWorkspaces(tabs:readonly VisibleTab[],query:string):VisibleTab[]{
 const q=query.trim().toLowerCase();
 if(!q)return [...tabs];
 if(q.length>80)return [];
 return tabs.filter(t=>{
  const j=journeyForTab(t.id);
  const sg=subGroupForTab(t.id);
  return [t.id,t.label,t.labelAr,j.label,j.labelAr,sg?.label??"",sg?.labelAr??""].some(text=>text.toLowerCase().includes(q));
 });
}

export type ThemeMode="light"|"dark"|"system";
export function resolveThemeMode(raw:unknown):ThemeMode{
 return raw==="light"||raw==="dark"||raw==="system"?raw:"system";
}

/** Used by unit tests to ensure every WORKSPACE_TABS entry is placed in a journey. */
export function unmappedWorkspaceTabIds():string[]{
 return WORKSPACE_TABS.map(t=>t.id).filter(id=>!TAB_TO_JOURNEY.has(id));
}
