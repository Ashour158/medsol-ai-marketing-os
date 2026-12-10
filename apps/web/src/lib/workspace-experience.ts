import {type VisibleTab} from "@medsol/contracts";
import type {WorkspaceSession} from "./workspace-session";
import {hubForSection,workspaceSectionHref} from "./workspace-hubs";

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
  return [{...link,href:workspaceSectionHref(tab.id,"section" in link?link.section:undefined)}];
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
  actions:(actions.length?actions:tabs.filter(tab=>tab.id!=="home"&&hubForSection(tab.id)?.id!=="settings")).slice(0,4),
 };
}
