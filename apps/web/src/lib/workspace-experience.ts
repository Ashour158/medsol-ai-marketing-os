import {type VisibleTab} from "@medsol/contracts";
import type {WorkspaceSession} from "./workspace-session";
import {groupTabsByJourney,subGroupForTab,TAB_HANDOFFS,type JourneyGroup} from "./workspace-journey";

const SETTINGS_SECTIONS=[
 {label:"Company & people",ids:["company","users"]},
 {label:"Preferences & policies",ids:["settings","rules","tab-management"]},
 {label:"Platform controls",ids:["integrations","configuration","audit","quality","operations","acceptance"]},
] as const;

const settingsIds=new Set<string>(SETTINGS_SECTIONS.flatMap(section=>section.ids));
export const isSettingsTab=(id:string)=>settingsIds.has(id);
export function workspaceHref(tab:Pick<VisibleTab,"id"|"path">){
 return isSettingsTab(tab.id)&&tab.id!=="settings"?"/app/settings?panel="+tab.id:tab.path;
}
export function settingsSections(tabs:readonly VisibleTab[]){
 return SETTINGS_SECTIONS.map(section=>({
  label:section.label,
  tabs:section.ids.flatMap(id=>tabs.filter(tab=>tab.id===id)),
 })).filter(section=>section.tabs.length);
}
export function navigationGroups(tabs:readonly VisibleTab[]):JourneyGroup[]{
 return groupTabsByJourney(tabs.filter(tab=>tab.id!=="home"&&!isSettingsTab(tab.id))).map(group=>
  group.id==="setup"?{...group,label:"My work",labelAr:"عملي"}:group,
 );
}
export function relatedWorkspaces(tabId:string,tabs:readonly VisibleTab[]){
 const visible=new Map(tabs.map(tab=>[tab.id,tab]));
 const handoffs=Object.hasOwn(TAB_HANDOFFS,tabId)?TAB_HANDOFFS[tabId]?.relatedTabIds:[];
 const group=subGroupForTab(tabId)?.tabIds??[];
 return [...new Set([...group,...(handoffs??[])])].filter(id=>id!==tabId&&!isSettingsTab(id))
  .flatMap(id=>visible.get(id)??[]).slice(0,5);
}

export const AUTOMATION_LINKS=[
 {tab:"rules",label:"Approval routing",description:"Set who reviews work, what requires approval and how deadlines escalate."},
 {tab:"workflows",label:"Workflow automation",description:"Configure and inspect approved workflows, handoffs and conditions."},
 {tab:"tasks",section:"plan",label:"Recurring work",description:"Schedule recurring internal tasks in the work plan."},
 {tab:"reports",label:"Scheduled reports",description:"Set report cadence and review scheduled internal deliveries."},
 {tab:"settings",label:"Notifications and reminders",description:"Manage notification preferences and available reminder settings."},
] as const;
export function automationLinks(tabs:readonly VisibleTab[],session:WorkspaceSession){
 return AUTOMATION_LINKS.flatMap(link=>{
  const tab=tabs.find(tab=>tab.id===link.tab);
  if(!tab||link.tab==="workflows"&&!session.permissions.includes("workflow:manage")||
    link.tab==="tasks"&&!session.permissions.includes("tasks:manage")||
    link.tab==="reports"&&!session.permissions.includes("reports:manage"))return [];
  return [{...link,href:workspaceHref(tab)+("section" in link?"?section="+link.section:"")}];
 });
}

const HOME_FLOWS=[
 {roles:["org-admin"], title:"Administration desk", description:"Set up the company, manage access, and review how work is governed.", actions:["company","users","rules","audit"]},
 {roles:["marketing-director"], title:"Marketing leadership desk", description:"Review results, make approval decisions, and unblock campaigns.", actions:["cmo","approvals","campaigns","reports"]},
 {roles:["marketing-manager"], title:"Campaign delivery desk", description:"Plan campaigns, assign the work, and coordinate the calendar.", actions:["campaigns","strategy","tasks","calendar"]},
 {roles:["content-creator","agency-collaborator"], title:"Creative desk", description:"Find your work, create campaign assets, and check the handoff.", actions:["tasks","creative","content","calendar"]},
 {roles:["claims-reviewer"], title:"Review desk", description:"Review regulated materials and resolve items waiting for a decision.", actions:["approvals","compliance","tasks","inbox"]},
 {roles:["analyst"], title:"Analysis desk", description:"Track performance, investigate results, and share reports.", actions:["dashboards","performance","reports","market-intelligence"]},
 {roles:["viewer"], title:"Marketing overview", description:"See campaign progress, reports, and updates available to you.", actions:["dashboards","campaigns","reports","inbox"]},
] as const;

export function homeFlow(roleKey:string|undefined,tabs:readonly VisibleTab[]){
 const flow=HOME_FLOWS.find(candidate=>candidate.roles.some(role=>role===roleKey));
 const visible=new Map(tabs.map(tab=>[tab.id,tab]));
 const actions=flow?.actions.flatMap(id=>visible.get(id)??[])??[];
 return {
  title:flow?.title??"Your work desk",
  description:flow?.description??"Start with the work and updates available to your role.",
  actions:(actions.length?actions:tabs.filter(tab=>tab.id!=="home"&&!isSettingsTab(tab.id))).slice(0,4),
 };
}
