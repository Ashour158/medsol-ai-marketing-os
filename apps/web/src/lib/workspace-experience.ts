import {ROLE_TEMPLATES,legacyRoleTemplate,type VisibleTab} from "@medsol/contracts";
import type {WorkspaceSession} from "./workspace-session";
import {workspaceSectionHref} from "./workspace-hubs";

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
 {roles:["org-admin"], title:"Administration desk", description:"Set up the company, manage access, and review how work is governed."},
 {roles:["marketing-director"], title:"Marketing leadership desk", description:"Review results, make approval decisions, and unblock campaigns."},
 {roles:["marketing-manager"], title:"Campaign delivery desk", description:"Plan campaigns, assign the work, and coordinate the calendar."},
 {roles:["content-creator","agency-collaborator"], title:"Creative desk", description:"Find your work, create campaign assets, and check the handoff."},
 {roles:["claims-reviewer"], title:"Review desk", description:"Review regulated materials and resolve items waiting for a decision."},
 {roles:["analyst"], title:"Analysis desk", description:"Track performance, investigate results, and share reports."},
 {roles:["viewer"], title:"Marketing overview", description:"See campaign progress, reports, and updates available to you."},
] as const;

export function workspaceRole(session:{role:string;roleKey?:string|undefined}){
 return ROLE_TEMPLATES.find(template=>template.key===session.roleKey)??legacyRoleTemplate(session.role);
}

export function homeFlow(roleKey:string){
 const flow=HOME_FLOWS.find(candidate=>candidate.roles.some(role=>role===roleKey));
 return {
  title:flow?.title??"Your work desk",
  description:flow?.description??"Start with the work and updates available to your role.",
 };
}
