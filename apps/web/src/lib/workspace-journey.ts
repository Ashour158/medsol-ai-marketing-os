import {WORKSPACE_TABS,type VisibleTab} from "@medsol/contracts";

/**
 * Workspace areas: every governed tab belongs to exactly one of six business areas
 * (Home & company setup, Brand, Marketing management, Offline, Online, Studios), with
 * sub-groups and workflow handoffs that lead from one step to the next.
 * Pure presentation/navigation only — server RBAC remains authoritative.
 */
export type JourneyId="setup"|"brand"|"marketing"|"offline"|"online"|"studios";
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
  id:"setup",step:"01",label:"Home & company",labelAr:"الرئيسية والشركة",tone:"emerald",
  tabIds:["home","copilot","inbox","tasks","support","company","users","rules","settings","tab-management","configuration","audit","quality","operations","acceptance"],
  subGroups:[
   {id:"today",label:"Today",labelAr:"اليوم",tabIds:["home","copilot","inbox","tasks","support"]},
   {id:"company-people",label:"Company, roles & colleagues",labelAr:"الشركة والأدوار والزملاء",tabIds:["company","users","rules","settings"]},
   {id:"administration",label:"Administration",labelAr:"الإدارة",tabIds:["tab-management","configuration","audit","quality","operations","acceptance"]},
  ],
 },
 {
  id:"brand",step:"02",label:"Brand management",labelAr:"إدارة العلامة التجارية",tone:"plum",
  tabIds:["brand","templates","knowledge","localization","ugc","compliance"],
  subGroups:[
   {id:"identity",label:"Identity, voice & assets",labelAr:"الهوية والنبرة والأصول",tabIds:["brand","templates","knowledge"]},
   {id:"brand-protection",label:"Rights, regions & compliance",labelAr:"الحقوق والمناطق والامتثال",tabIds:["localization","ugc","compliance"]},
  ],
 },
 {
  id:"marketing",step:"03",label:"Marketing management",labelAr:"إدارة التسويق",tone:"ochre",
  tabIds:["cmo","dashboards","performance","reports","goals","budget","strategy","campaigns","journey","approvals","readiness","trends","market-intelligence","workflows","blueprints","agents","workforce"],
  subGroups:[
   {id:"overview",label:"Overview & dashboards",labelAr:"النظرة العامة ولوحات المعلومات",tabIds:["cmo","dashboards","performance","reports"]},
   {id:"strategy-budget",label:"Strategy, budget & campaigns",labelAr:"الاستراتيجية والميزانية والحملات",tabIds:["goals","budget","strategy","campaigns","journey"]},
   {id:"approvals",label:"Approvals & readiness",labelAr:"الموافقات والجاهزية",tabIds:["approvals","readiness"]},
   {id:"insights",label:"Market insights",labelAr:"رؤى السوق",tabIds:["trends","market-intelligence"]},
   {id:"workflows-ai",label:"Workflows & AI team",labelAr:"سير العمل وفريق الذكاء الاصطناعي",tabIds:["workflows","blueprints","agents","workforce"]},
  ],
 },
 {
  id:"offline",step:"04",label:"Offline management",labelAr:"الإدارة غير الرقمية",tone:"coral",
  tabIds:["events","field","engagements","collateral"],
  subGroups:[
   {id:"events-field",label:"Events, field & vendors",labelAr:"الفعاليات والميدان والموردون",tabIds:["events","field","engagements"]},
   {id:"materials",label:"Printed & presentation materials",labelAr:"المواد المطبوعة والعروض",tabIds:["collateral"]},
  ],
 },
 {
  id:"online",step:"05",label:"Online management",labelAr:"الإدارة الرقمية",tone:"teal",
  tabIds:["calendar","social","email","ads","web","social-inbox","community","leads","growth","integrations"],
  subGroups:[
   {id:"planner",label:"Planner",labelAr:"المخطط",tabIds:["calendar"]},
   {id:"platforms",label:"Platforms & channels",labelAr:"المنصات والقنوات",tabIds:["social","email","ads","web"]},
   {id:"audience-leads",label:"Comments, messages & leads",labelAr:"التعليقات والرسائل والعملاء المحتملون",tabIds:["social-inbox","community","leads","growth"]},
   {id:"connectors",label:"Connectors",labelAr:"الموصلات",tabIds:["integrations"]},
  ],
 },
 {
  id:"studios",step:"06",label:"Studios",labelAr:"الاستوديوهات",tone:"slate",
  tabIds:["content","creative","media","motion"],
  subGroups:[
   {id:"writing",label:"Copy & AI drafts",labelAr:"النصوص ومسودات الذكاء الاصطناعي",tabIds:["content"]},
   {id:"visual",label:"Design, image & video",labelAr:"التصميم والصور والفيديو",tabIds:["creative","media","motion"]},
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

/** The end-to-end marketing workflow shown on Home: each step opens the area where it happens. */
export const LIFECYCLE_STEPS:readonly LifecycleStep[]=[
 {id:"company",step:1,label:"Set up company & team",labelAr:"إعداد الشركة والفريق",tone:"emerald"},
 {id:"brand",step:2,label:"Define the brand",labelAr:"تحديد العلامة",tone:"plum"},
 {id:"campaigns",step:3,label:"Plan strategy & budget",labelAr:"خطط الاستراتيجية والميزانية",tone:"ochre"},
 {id:"content",step:4,label:"Create in the studios",labelAr:"أنشئ في الاستوديوهات",tone:"slate"},
 {id:"approvals",step:5,label:"Approve",labelAr:"الموافقة",tone:"ochre"},
 {id:"social",step:6,label:"Run online & offline",labelAr:"نفّذ رقمياً وميدانياً",tone:"teal"},
 {id:"dashboards",step:7,label:"Measure",labelAr:"القياس",tone:"ochre"},
];

export interface TabHandoff{
 nextTabId:string;
 nextLabel:string;
 nextLabelAr:string;
 relatedTabIds?:readonly string[]|undefined;
}

const h=(nextTabId:string,nextLabel:string,nextLabelAr:string,relatedTabIds?:readonly string[]):TabHandoff=>({nextTabId,nextLabel,nextLabelAr,relatedTabIds});
/** Workflow handoffs: from every workspace, the next step in the marketing workflow. */
export const TAB_HANDOFFS:Readonly<Record<string,TabHandoff>>={
 // 01 Home & company
 home:h("approvals","Review what is waiting for you","راجع ما ينتظرك",["inbox","calendar"]),
 inbox:h("approvals","Review approvals","راجع الموافقات",["tasks"]),
 tasks:h("campaigns","Open campaigns","افتح الحملات",["calendar"]),
 support:h("home","Back to Home","العودة للرئيسية"),
 company:h("users","Invite colleagues and assign roles","ادعُ الزملاء وحدد الأدوار",["brand"]),
 users:h("rules","Set approval rules","حدد قواعد الموافقة",["settings"]),
 rules:h("settings","Company settings","إعدادات الشركة",["approvals"]),
 settings:h("brand","Define the brand","حدد العلامة التجارية",["integrations"]),
 "tab-management":h("configuration","Configuration & kits","الإعداد وحزم العمل",["settings"]),
 configuration:h("audit","Inspect the audit trail","راجع سجل التدقيق",["settings"]),
 audit:h("quality","Quality & safety","الجودة والسلامة",["operations"]),
 quality:h("operations","Operations & incidents","العمليات والحوادث",["audit"]),
 operations:h("company","Company setup","إعداد الشركة",["acceptance"]),
 acceptance:h("home","Back to Home","العودة للرئيسية",["operations"]),
 // 02 Brand management
 brand:h("templates","Brand templates","قوالب العلامة",["knowledge","compliance"]),
 templates:h("knowledge","Brand knowledge","معرفة العلامة",["creative"]),
 knowledge:h("compliance","Regulated review rules","قواعد المراجعة التنظيمية",["market-intelligence"]),
 localization:h("compliance","Regulated review","المراجعة التنظيمية",["ugc"]),
 ugc:h("compliance","Regulated review","المراجعة التنظيمية",["localization"]),
 compliance:h("goals","Set goals & KPIs","حدد الأهداف والمؤشرات",["approvals"]),
 // 03 Marketing management
 cmo:h("dashboards","All dashboards","كل لوحات المعلومات",["performance","budget"]),
 copilot:h("strategy","Open the drafted strategy","افتح الاستراتيجية المسودة",["campaigns","approvals"]),
 dashboards:h("performance","Performance","الأداء",["reports","budget"]),
 performance:h("reports","Reports","التقارير",["dashboards"]),
 reports:h("budget","Adjust budgets","عدّل الميزانيات",["dashboards"]),
 goals:h("budget","Plan budgets","خطط الميزانيات",["campaigns"]),
 budget:h("strategy","Strategy & briefs","الاستراتيجية والموجزات",["campaigns"]),
 strategy:h("campaigns","Open campaigns","افتح الحملات",["journey"]),
 campaigns:h("content","Create content in the studio","أنشئ المحتوى في الاستوديو",["strategy","events","calendar"]),
 journey:h("calendar","Plan in the calendar","خطط في التقويم",["readiness"]),
 approvals:h("readiness","Check readiness","تحقق من الجاهزية",["social","events"]),
 readiness:h("calendar","Schedule in the planner","جدول في المخطط",["social","events"]),
 trends:h("market-intelligence","Market intelligence","معلومات السوق",["strategy"]),
 "market-intelligence":h("strategy","Use insights in strategy","استخدم الرؤى في الاستراتيجية",["trends"]),
 workflows:h("blueprints","Blueprint studio","استوديو المخططات",["agents"]),
 blueprints:h("agents","AI agents","وكلاء الذكاء الاصطناعي",["workflows"]),
 agents:h("workforce","AI workforce","فريق الذكاء الاصطناعي",["workflows"]),
 workforce:h("workflows","Workflow studio","استوديو سير العمل",["agents"]),
 // 04 Offline management
 events:h("field","Field marketing & vendors","التسويق الميداني والموردون",["collateral","budget"]),
 field:h("engagements","Professional engagement","المشاركة المهنية",["events"]),
 engagements:h("collateral","Printed & presentation materials","المواد المطبوعة والعروض",["compliance"]),
 collateral:h("approvals","Send for approval","أرسل للموافقة",["creative"]),
 // 05 Online management
 calendar:h("social","Publish on social platforms","انشر على المنصات الاجتماعية",["email","ads"]),
 social:h("social-inbox","Comments & messages","التعليقات والرسائل",["growth","performance"]),
 email:h("leads","Leads","العملاء المحتملون",["performance"]),
 ads:h("leads","Leads","العملاء المحتملون",["budget","performance"]),
 web:h("leads","Leads","العملاء المحتملون",["performance"]),
 "social-inbox":h("growth","Leads from your links","العملاء من روابطك",["community","leads"]),
 community:h("social-inbox","Reply in the social inbox","رد في صندوق التواصل",["social"]),
 leads:h("growth","Tracking links & revenue","روابط التتبع والإيرادات",["reports"]),
 growth:h("dashboards","Measure results","قِس النتائج",["ads","reports"]),
 integrations:h("social","Social publishing","النشر الاجتماعي",["settings"]),
 // 06 Studios
 content:h("creative","Design in the creative studio","صمم في الاستوديو الإبداعي",["approvals"]),
 creative:h("media","Edit images & video","حرر الصور والفيديو",["approvals"]),
 media:h("motion","Motion studio (video)","استوديو الحركة",["approvals"]),
 motion:h("approvals","Send for approval","أرسل للموافقة",["creative"]),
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
 // Safety net: any future tab not yet listed in JOURNEY_STAGES stays visible under Home & company.
 const unmapped=rest.filter(t=>!TAB_TO_JOURNEY.has(t.id));
 if(unmapped.length){
  const existing=groups.find(g=>g.id==="setup");
  if(existing)existing.tabs.push(...unmapped);
  else groups.push({id:"setup",step:"01",label:"Home & company",labelAr:"الرئيسية والشركة",tone:"emerald",tabs:unmapped});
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
