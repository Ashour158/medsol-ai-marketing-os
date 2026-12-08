/** Part XV C9c (WF75): report template screen logic. The server re-checks every permission and maker/checker rule. */
export type ReportTemplate={id:string;name:string;sourceReportId:string;columns:string[];kpiIds:string[];status:"DRAFT"|"IN_REVIEW"|"APPROVED"|"RETIRED";
 createdBy:string;submittedBy:string|null;reviewedBy:string|null;reviewNote:string|null;version:number};
export type TemplateAction="SUBMIT"|"APPROVE"|"REJECT"|"RETIRE";
/** Buttons a viewer may press. Approve and Reject show only to someone who did not submit the template. */
export function templateActions(t:Pick<ReportTemplate,"status"|"submittedBy">,userId:string,canManage:boolean):TemplateAction[]{
 if(!canManage)return[];
 const out:TemplateAction[]=[];
 if(t.status==="DRAFT")out.push("SUBMIT");
 if(t.status==="IN_REVIEW"&&t.submittedBy!==userId)out.push("APPROVE","REJECT");
 if(t.status!=="RETIRED")out.push("RETIRE");
 return out;
}
export const toggle=(list:readonly string[],key:string)=>list.includes(key)?list.filter(k=>k!==key):[...list,key];
/** Moves a chosen column one place earlier (-1) or later (+1). */
export function move(list:readonly string[],key:string,by:-1|1){
 const i=list.indexOf(key),j=i+by;
 if(i<0||j<0||j>=list.length)return[...list];
 const out=[...list];[out[i],out[j]]=[out[j]!,out[i]!];return out;
}
export function templateRunPath(id:string,from:string,to:string){
 return "reports/templates/"+encodeURIComponent(id)+"/run?"+new URLSearchParams({from,to}).toString();
}
/** Template id carried by a scheduled-report inbox link, if any. */
export function templateIdFromSearch(search:string){
 const v=new URLSearchParams(search).get("templateId");
 return v&&/^[A-Za-z0-9_-]{1,128}$/.test(v)?v:null;
}
