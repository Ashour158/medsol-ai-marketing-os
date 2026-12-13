// WF98. Navigation is a projection of visible sections, never an approval.
import {workspaceSectionHref} from "./workspace-hubs";
import type {PipelineView,CoordinationPortfolio} from "./production-pipeline";
import type {Task} from "./x1-work-planning";
export const stages=[
 ["home","Brief","Return to brief"],["campaigns","Plan","Plan a campaign"],
 ["content","Content","Write campaign copy"],["approvals","Review","Check reviews"],
 ["social","Schedule (simulated)","Prepare simulated schedule"],["reports","Report","View reports"]
] as const;
const aliases:Record<string,string>={journey:"campaigns",strategy:"campaigns",goals:"campaigns",budget:"campaigns",tasks:"campaigns",creative:"content",calendar:"social",performance:"reports"};
export function loopIndex(id:string){return stages.findIndex(([tab])=>tab===(aliases[id]??id));}
export function loopHref(id:string,campaign="",item=""){
 const base=workspaceSectionHref(id,id==="content"?"variants":undefined);
 const q=new URLSearchParams();
 if(campaign)q.set("campaign",campaign);
 if(item)q.set("item",item);
 return base+(q.size?"&"+q:"");
}
export function searchItem(key="campaign"){return new URLSearchParams(window.location.search).get(key)??"";}
export function progress(view:PipelineView){
 const state=(name:string)=>view.stages.find(s=>s.stage===name)?.state;
 if(state("publication")==="PREPARED")return 4;
 if(state("approval")==="APPROVED")return 4;
 if(state("copy")==="REJECTED"||state("creative")==="REJECTED")return 2;
 if(["IN_REVIEW","APPROVED"].includes(state("copy")??""))return 3;
 return view.strategyApproved?2:1;
}
export function nextStage(index:number,visible:Set<string>,record?:number){
 const target=record!==undefined&&index!==record?record:(index+1)%stages.length;
 if(visible.has(stages[target]![0]))return stages[target];
 return index!==0&&visible.has("home")?stages[0]:undefined;
}
export type Vote={id:string;title:string|null;requestedBy:string|null;canVote:boolean;canDecideInWorkspace?:boolean;expired:boolean;scopeExpiresAt:string|null};
export type Priority={title:string;label:string;action:string;href:string;date?:string|null};
export const dueOrder=(date?:string|null)=>date&&Number.isFinite(Date.parse(date))?Date.parse(date):Infinity;
export function priorities(user:string,now:number,tasks:Task[],votes:Vote[],issues:CoordinationPortfolio["campaigns"]){
 const items:Priority[]=[];
 for(const v of votes)if((v.canVote||v.canDecideInWorkspace)&&v.requestedBy!==user&&!v.expired&&dueOrder(v.scopeExpiresAt)>now)
  items.push({title:v.title||"",label:"Waiting for you",action:"Open review",href:loopHref("approvals","",v.id),date:v.scopeExpiresAt});
 for(const t of tasks)if(t.assignee===user&&!["DONE","CANCELLED"].includes(t.status))
  items.push({title:t.title,label:t.status==="BLOCKED"?"Blocked":"Due",date:t.dueAt,action:"Open task",href:loopHref("tasks","",t.id)});
 for(const c of issues)if(c.issues.some(i=>i.health!=="OK"))
  items.push({title:c.name,label:"Stuck",action:"Review campaign",href:loopHref("journey",c.campaignId)});
 return items.sort((a,b)=>dueOrder(a.date)-dueOrder(b.date));
}
