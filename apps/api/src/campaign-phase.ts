import type {Prisma} from '@prisma/client';
import {effectiveSettingsInTransaction} from './settings.service.js';
/**
 * Campaign lifecycle wiring: what each phase needs before a campaign may enter it, and what the team does next.
 * Pure rules over facts gathered from the owners of each record (strategy profiles, plan lines, KPI targets, copy,
 * publications, measured results, close-out). Campaign transitions refuse to move until the target phase's gates pass.
 */
export interface CampaignFacts{strategyRequired?:boolean;strategyApproved:boolean;planLines:number;kpiTargets:number;copyVariants:number;publications:number;reviewedResults:number;closeoutAccepted:boolean}
export interface PhaseGate{id:string;label:string;ok:boolean;tab:string;blocking:boolean}
const g=(id:string,label:string,ok:boolean,tab:string,blocking=true):PhaseGate=>({id,label,ok,tab,blocking});
/** Gates for entering a status. Statuses without entry gates return []. */
export function gatesFor(to:string,f:CampaignFacts):PhaseGate[]{
 switch(to){
  // Advisory by default (automated proposal workflows send campaigns for approval; approvers see a warning).
  // Blocking when the tenant turns on approvals.requireApprovedStrategy.
  case'APPROVAL_PENDING':return[g('strategy','An approved strategy plan',f.strategyApproved,'strategy',f.strategyRequired===true)];
  case'IN_PRODUCTION':return[g('budget','At least one approved budget line',f.planLines>0,'budget'),g('kpis','At least one KPI target',f.kpiTargets>0,'goals')];
  case'REVIEW':return[g('copy','At least one piece of copy drafted',f.copyVariants>0,'content')];
  case'LIVE':return[g('schedule','At least one scheduled post',f.publications>0,'calendar')];
  case'ANALYZED':return[g('results','At least one reviewed result',f.reviewedResults>0,'performance')];
  case'LEARNED':return[g('closeout','Close-out report accepted',f.closeoutAccepted,'budget')];
  default:return[];
 }
}
/** The next thing to do in each status, and the workspace it happens in. */
export const NEXT_ACTION:Record<string,{text:string;tab:string}>={
 IDEA:{text:'Assess the idea: audience, objective and risk.',tab:'campaigns'},
 ASSESSMENT:{text:'Write the proposal and its strategy plan.',tab:'strategy'},
 PROPOSED:{text:'Get the strategy plan approved, then send the campaign for approval.',tab:'strategy'},
 APPROVAL_PENDING:{text:'Waiting for an independent approver.',tab:'approvals'},
 APPROVED:{text:'Start planning: budget lines and KPI targets.',tab:'budget'},
 PLANNING:{text:'Add budget lines and KPI targets, then start production.',tab:'budget'},
 IN_PRODUCTION:{text:'Draft the copy and creative, then send them to review.',tab:'content'},
 REVIEW:{text:'Review and approve the content.',tab:'approvals'},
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
export const blockingFailures=(to:string,f:CampaignFacts)=>gatesFor(to,f).filter(x=>x.blocking&&!x.ok);
export const hasBlockingGates=(to:string)=>['IN_PRODUCTION','REVIEW','LIVE','ANALYZED','LEARNED'].includes(to);

export async function strategyRequiredIn(tx:Prisma.TransactionClient,org:string){
 return (await effectiveSettingsInTransaction(tx,org))['approvals.requireApprovedStrategy']===true;
}
export async function campaignFacts(tx:Prisma.TransactionClient,org:string,campaignId:string):Promise<CampaignFacts>{
 const w={organizationId:org,campaignId};
 const strategyRequired=await strategyRequiredIn(tx,org);
 const [strategy,planLines,kpiTargets,copyVariants,publications,reviewedResults,closeout]=await Promise.all([
  tx.governedProfile.findFirst({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:campaignId,status:'APPROVED'},select:{id:true}}),
  tx.marketingPlanLine.count({where:{...w,status:'APPROVED'}}),
  tx.marketingKpiTarget.count({where:w}),
  tx.copyVariant.count({where:w}),
  // Failed, blocked or unresolved posts are not a schedule.
  tx.campaignPublication.count({where:{...w,status:{notIn:['CANCELLED','BLOCKED','FAILED','OUTCOME_UNKNOWN']}}}),
  tx.marketingMetricObservation.count({where:{...w,status:'REVIEWED'}}),
  tx.marketingCampaignCloseout.findFirst({where:w,select:{status:true}}),
 ]);
 return{strategyRequired,strategyApproved:!!strategy,planLines,kpiTargets,copyVariants,publications,reviewedResults,closeoutAccepted:closeout?.status==='REVIEW_ACCEPTED'};
}

const GATE_TABLES:Record<string,readonly string[]>={IN_PRODUCTION:['MarketingPlanLine','MarketingKpiTarget'],REVIEW:['CopyVariant'],
 LIVE:['CampaignPublication'],ANALYZED:['MarketingMetricObservation'],LEARNED:['MarketingCampaignCloseout']};
/** Holds the gate's source rows (FOR SHARE) until the transition commits, so they cannot be changed or deleted between check and move. */
export async function lockGateRows(tx:Prisma.TransactionClient,org:string,campaignId:string,to:string){
 for(const table of GATE_TABLES[to]??[])
  await tx.$queryRawUnsafe('SELECT "id" FROM "'+table+'" WHERE "organizationId"=$1 AND "campaignId"=$2 FOR SHARE',org,campaignId);
 // The strategy plan is a governed profile scoped by campaign id.
 if(to==='APPROVAL_PENDING')
  await tx.$queryRawUnsafe('SELECT "id" FROM "GovernedProfile" WHERE "organizationId"=$1 AND "kind"=$2 AND "scopeKey"=$3 FOR SHARE',org,'CAMPAIGN_STRATEGY',campaignId);
}
