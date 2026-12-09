import type {HomeQueueId} from "@medsol/contracts";
import {apiJson,type WorkspaceSession} from "./workspace-session";
import {COORDINATION_PATH,type CoordinationPortfolio} from "./production-pipeline";
import type {GoalsData,WorkHomeData} from "./x1-work-planning";

export type QueueCount={count:number;capped?:boolean;oldest?:string;deadline?:string};
export type BriefQueueSection={id:string;count:number};
type BriefQueue={briefSection:string};
type LiveQueue={load:(session:WorkspaceSession)=>Promise<QueueCount>};
type QueueDefinition={tab:string;label:string;labelAr:string;view?:string}&(BriefQueue|LiveQueue);
type PendingApproval={createdAt:string;scopeExpiresAt:string|null;objectType?:string};

function earliest(values:readonly (string|null)[]){
 return values.filter((value):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value))).sort()[0];
}

export function approvalQueue(items:readonly PendingApproval[],nextCursor:string|null):QueueCount{
 const oldest=earliest(items.map(item=>item.createdAt));
 const deadline=earliest(items.map(item=>item.scopeExpiresAt));
 return {count:items.length,capped:!!nextCursor,...(oldest?{oldest}:{}),...(deadline?{deadline}:{})};
}

export function incompleteTasks(tasks:WorkHomeData["tasks"],assignee?:string){
 return tasks.filter(task=>task.status!=="DONE"&&task.status!=="CANCELLED"&&(!assignee||task.assignee===assignee)).length;
}

const queueCount=(count:number,capped=false):QueueCount=>({count,capped});

const upcoming=(tab:string,label:string,labelAr:string,briefSection:string):QueueDefinition=>({tab,label,labelAr,briefSection});
const live=(tab:string,label:string,labelAr:string,load:LiveQueue["load"],view?:string):QueueDefinition=>({
 tab,label,labelAr,load,...(view?{view}:{}),
});

export const HOME_QUEUES:Readonly<Record<HomeQueueId,QueueDefinition>>={
 setup:upcoming("company","Company setup","إعداد الشركة","setup"),
 people:live("users","Pending invitations","الدعوات المعلّقة",async()=>queueCount(
  (await apiJson<{pending:boolean;disabled:boolean}[]>("admin/users")).filter(user=>user.pending&&!user.disabled).length)),
 audit:live("audit","Recent audit events","أحداث التدقيق الأخيرة",async()=>{
  const result=await apiJson<{records:unknown[];nextCursor:string|null}>("admin/audit");
  return queueCount(result.records.length,!!result.nextCursor);
 }),
 "waiting-approvals":live("approvals","Approvals waiting","الموافقات المعلّقة",async()=>{
  const result=await apiJson<{items:PendingApproval[];nextCursor:string|null}>("approvals/pending?view=mine");
  return approvalQueue(result.items,result.nextCursor);
 }),
 cmo:live("cmo","CMO view · stages awaiting review","لوحة مدير التسويق · مراحل بانتظار المراجعة",async()=>{
  const result=await apiJson<{production:{awaitingReview:{value:number}[]}}>("dashboards/cmo");
  return queueCount(result.production.awaitingReview.reduce((sum,item)=>sum+item.value,0));
 }),
 "blocked-campaigns":live("campaigns","Campaigns needing attention","الحملات التي تتطلب متابعة",async()=>queueCount(
  (await apiJson<CoordinationPortfolio>(COORDINATION_PATH)).campaigns.length)),
 "active-campaigns":upcoming("campaigns","Campaigns in flight","الحملات الجارية","campaigns"),
 "team-tasks":live("tasks","Open team tasks","مهام الفريق المفتوحة",async()=>queueCount(
  incompleteTasks((await apiJson<WorkHomeData>("work")).tasks))),
 calendar:upcoming("calendar","Marketing moments this week","المناسبات التسويقية هذا الأسبوع","moments-this-week"),
 "my-tasks":live("tasks","My open tasks","مهامي المفتوحة",async session=>queueCount(
  incompleteTasks((await apiJson<WorkHomeData>("work")).tasks,session.userId))),
 "returned-drafts":live("inbox","Unread drafts returned for changes","المسودات المعادة للتعديل غير المقروءة",async()=>{
  const result=await apiJson<{items:{type:string;title:string}[];nextCursor:string|null}>("notifications?unread=true");
  return queueCount(result.items.filter(item=>item.type==="approval.decided"&&
   /^Your (?:ContentDraft|CreativeAssetRevision|CustomMomentPlan|TrendDraftReview|Governed:ContentDraft) was rejected$/i.test(item.title)).length,!!result.nextCursor);
 }),
 "claims-review":live("compliance","Claims review deadlines","مواعيد مراجعة الادعاءات",async()=>{
  const result=await apiJson<{items:PendingApproval[];nextCursor:string|null}>("approvals/pending?view=mine");
  return approvalQueue(result.items.filter(item=>item.objectType==="RegulatedMaterial"||item.objectType==="BrandedClaimReference"),result.nextCursor);
 }),
 dashboards:live("dashboards","Saved dashboards","لوحات المعلومات المحفوظة",async()=>queueCount(
  (await apiJson<{layouts:unknown[]}>("dashboards/layouts")).layouts.length)),
 "scheduled-reports":live("reports","Scheduled reports","التقارير المجدولة",async()=>queueCount(
  (await apiJson<{schedules:{enabled:boolean}[]}>("reports/schedules")).schedules.filter(schedule=>schedule.enabled).length)),
 "kpi-alerts":live("goals","KPIs off track","مؤشرات الأداء المتأخرة عن الهدف",async()=>queueCount(
  (await apiJson<GoalsData>("goals")).kpis.filter(kpi=>kpi.state==="OFF_TRACK").length)),
 overview:live("campaigns","Campaigns in your workspace","الحملات المتاحة في مساحة عملك",async()=>queueCount(
  (await apiJson<unknown[]>("campaigns")).length)),
};

export function visibleHomeQueues(ids:readonly HomeQueueId[],visibleSectionIds:ReadonlySet<string>){
 return ids.filter(id=>visibleSectionIds.has(HOME_QUEUES[id].tab));
}

export function briefQueueCount(sectionId:string,sections:readonly BriefQueueSection[]|null){
 return sections===null?null:queueCount(sections.find(section=>section.id===sectionId)?.count??0);
}
