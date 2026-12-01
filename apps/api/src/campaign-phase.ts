import type {Prisma} from '@prisma/client';
import {effectiveSettingsInTransaction} from './settings.service.js';
/**
 * Campaign lifecycle wiring: what each phase needs before a campaign may enter it, and what the team does next.
 * Pure rules over facts gathered from the owners of each record (strategy profiles, plan lines, KPI targets, copy,
 * publications, measured results, close-out). Campaign transitions refuse to move until the target phase's gates pass.
 */
export interface CampaignFacts{strategyRequired?:boolean;strategyApproved:boolean;planLines:number;kpiTargets:number;copyVariants:number;approvedCopy?:number;publications:number;reviewedResults:number;closeoutAccepted:boolean;approvalRejected?:boolean}
export interface PhaseGate{id:string;label:string;ok:boolean;tab:string;blocking:boolean}
const g=(id:string,label:string,ok:boolean,tab:string,blocking=true):PhaseGate=>({id,label,ok,tab,blocking});
/** Gates for entering a status (from the current one). Statuses without entry gates return []. */
export function gatesFor(to:string,f:CampaignFacts,from?:string):PhaseGate[]{
 // Rework: back to the proposal only after the approver rejected it (a pending decision cannot be bypassed).
 if(to==='PROPOSED'&&from==='APPROVAL_PENDING')return[g('rejected','The approver sent it back, or the request expired',f.approvalRejected===true,'approvals')];
 // Cancelling an idea or proposal and sending content back for changes need nothing.
 if((to==='ARCHIVED'&&from!=='LEARNED')||(to==='IN_PRODUCTION'&&from==='REVIEW'))return[];
 switch(to){
  // Advisory by default (automated proposal workflows send campaigns for approval; approvers see a warning).
  // Blocking when the tenant turns on approvals.requireApprovedStrategy.
  case'APPROVAL_PENDING':return[g('strategy','An approved strategy plan',f.strategyApproved,'strategy',f.strategyRequired===true)];
  case'IN_PRODUCTION':return[g('budget','At least one approved budget line',f.planLines>0,'budget'),g('kpis','At least one KPI target',f.kpiTargets>0,'goals')];
  case'REVIEW':return[g('copy','At least one piece of copy drafted',f.copyVariants>0,'content')];
  case'READY':return[g('approved-copy','At least one piece of copy approved by a reviewer',(f.approvedCopy??0)>0,'approvals')];
  case'LIVE':return[g('schedule','At least one scheduled post',f.publications>0,'calendar')];
  case'ANALYZED':return[g('results','At least one reviewed result',f.reviewedResults>0,'performance')];
  case'LEARNED':return[g('closeout','Close-out report accepted',f.closeoutAccepted,'budget')];
  default:return[];
 }
}
/** The next thing to do in each status, and the workspace it happens in. */
export const NEXT_ACTION:Record<string,{text:string;tab:string}>={
 IDEA:{text:'Assess the idea: audience, objective and risk (or archive it to drop it).',tab:'campaigns'},
 ASSESSMENT:{text:'Write the proposal and its strategy plan.',tab:'strategy'},
 PROPOSED:{text:'Get the strategy plan approved, then send the campaign for approval.',tab:'strategy'},
 APPROVAL_PENDING:{text:'Waiting for an independent approver. If it is rejected, move it back to Proposed and rework it.',tab:'approvals'},
 APPROVED:{text:'Start planning: budget lines and KPI targets.',tab:'budget'},
 PLANNING:{text:'Add budget lines and KPI targets, then start production.',tab:'budget'},
 IN_PRODUCTION:{text:'Draft the copy and creative, then send them to review.',tab:'content'},
 REVIEW:{text:'Review and approve the content, or send it back to production for changes.',tab:'approvals'},
 READY:{text:'Schedule the approved posts on the calendar, then go live.',tab:'calendar'},
 LIVE:{text:'Import results and review them.',tab:'performance'},
 OPTIMIZING:{text:'Adjust, then return to live or complete.',tab:'performance'},
 COMPLETED:{text:'Review the measured results.',tab:'performance'},
 ANALYZED:{text:'Write the close-out report and get it accepted.',tab:'budget'},
 LEARNED:{text:'Archive when the lessons are shared.',tab:'campaigns'},
 ARCHIVED:{text:'Nothing left to do.',tab:'campaigns'},
};
/** Same wording as the web helper humanize(): "IN_PRODUCTION" → "In production". */
export const statusLabel=(s:string)=>{const t=s.toLowerCase().replace(/_/g,' ');return t.charAt(0).toUpperCase()+t.slice(1);};
export const blockingFailures=(to:string,f:CampaignFacts,from?:string)=>gatesFor(to,f,from).filter(x=>x.blocking&&!x.ok);
/** Whether a move can have a blocking gate (so the transition must lock and check facts). Rework and drop moves are free. */
export const hasBlockingGates=(to:string,from?:string)=>to==='PROPOSED'?from==='APPROVAL_PENDING':
 to==='IN_PRODUCTION'&&from==='REVIEW'?false:['IN_PRODUCTION','REVIEW','READY','LIVE','ANALYZED','LEARNED'].includes(to);

/** The approver sent it back, or the request lapsed (approvals.expiryHours) before anyone decided. */
export const approvalReturned=(a:{decision:string;scopeExpiresAt:Date|null}|null|undefined,now=new Date())=>
 !!a&&(a.decision==='REJECTED'||(a.decision==='PENDING'&&!!a.scopeExpiresAt&&a.scopeExpiresAt<=now));
/** Validity window for a new campaign approval request, from the tenant's approvals.expiryHours setting (default 72). */
export async function approvalExpiryIn(tx:Prisma.TransactionClient,org:string,now=new Date()){
 const hours=Number((await effectiveSettingsInTransaction(tx,org))['approvals.expiryHours']??72);
 return new Date(now.getTime()+(Number.isFinite(hours)&&hours>=1&&hours<=720?hours:72)*3_600_000);
}
export async function strategyRequiredIn(tx:Prisma.TransactionClient,org:string){
 return (await effectiveSettingsInTransaction(tx,org))['approvals.requireApprovedStrategy']===true;
}
export async function campaignFacts(tx:Prisma.TransactionClient,org:string,campaignId:string):Promise<CampaignFacts>{
 const w={organizationId:org,campaignId};
 const strategyRequired=await strategyRequiredIn(tx,org);
 const [strategy,planLines,kpiTargets,copyVariants,approvedCopy,publications,reviewedResults,closeout,lastApproval]=await Promise.all([
  tx.governedProfile.findFirst({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:campaignId,status:'APPROVED'},select:{id:true}}),
  tx.marketingPlanLine.count({where:{...w,status:'APPROVED'}}),
  tx.marketingKpiTarget.count({where:w}),
  tx.copyVariant.count({where:w}),
  tx.copyVariant.count({where:{...w,status:'APPROVED'}}),
  // Failed, blocked or unresolved posts are not a schedule.
  tx.campaignPublication.count({where:{...w,status:{notIn:['CANCELLED','BLOCKED','FAILED','OUTCOME_UNKNOWN']}}}),
  tx.marketingMetricObservation.count({where:{...w,status:'REVIEWED'}}),
  tx.marketingCampaignCloseout.findFirst({where:w,select:{status:true}}),
  tx.approval.findFirst({where:{organizationId:org,objectType:'Campaign',objectId:campaignId},orderBy:{createdAt:'desc'},select:{decision:true,scopeExpiresAt:true}}),
 ]);
 return{strategyRequired,strategyApproved:!!strategy,planLines,kpiTargets,copyVariants,approvedCopy,publications,reviewedResults,closeoutAccepted:closeout?.status==='REVIEW_ACCEPTED',approvalRejected:approvalReturned(lastApproval)};
}

const GATE_TABLES:Record<string,readonly string[]>={IN_PRODUCTION:['MarketingPlanLine','MarketingKpiTarget'],REVIEW:['CopyVariant'],READY:['CopyVariant'],
 LIVE:['CampaignPublication'],ANALYZED:['MarketingMetricObservation'],LEARNED:['MarketingCampaignCloseout']};
/** Holds the gate's source rows (FOR SHARE) until the transition commits, so they cannot be changed or deleted between check and move. */
export async function lockGateRows(tx:Prisma.TransactionClient,org:string,campaignId:string,to:string){
 for(const table of GATE_TABLES[to]??[])
  await tx.$queryRawUnsafe('SELECT "id" FROM "'+table+'" WHERE "organizationId"=$1 AND "campaignId"=$2 FOR SHARE',org,campaignId);
 // The strategy plan is a governed profile scoped by campaign id.
 if(to==='PROPOSED')
  await tx.$queryRawUnsafe('SELECT "id" FROM "Approval" WHERE "organizationId"=$1 AND "objectType"=$2 AND "objectId"=$3 FOR SHARE',org,'Campaign',campaignId);
 if(to==='APPROVAL_PENDING')
  await tx.$queryRawUnsafe('SELECT "id" FROM "GovernedProfile" WHERE "organizationId"=$1 AND "kind"=$2 AND "scopeKey"=$3 FOR SHARE',org,'CAMPAIGN_STRATEGY',campaignId);
}
