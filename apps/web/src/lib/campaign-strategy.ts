import {currencyPrecision} from "./ui-format";
export type MediaPlacement={label:string;budgetMinor:number;kpiTarget:number;simulatedCostMinor:number|null;simulatedKpi:number};
export type MediaFlight={label:string;startDate:string;endDate:string;budgetMinor:number;placements:MediaPlacement[]};
type Pacing={
 budgetMinor:number;expectedToDateMinor:number;simulatedCostMinor:number|null;pacingVarianceMinor:number|null;
 plannedCostPerKpiMinor:number|null;simulatedCostPerKpiMinor:number|null;
};
export type MediaBreakdown={asOf:string;plannedOnly:true;simulated:true;externalEffectsAuthorized:false;plans:(Pacing&{
 tacticId:string;name:string;channel:string;kpi:{name:string;target:number;unit:string};unassignedMinor:number;
 flights:(Pacing & Omit<MediaFlight,"placements"> & {placements:(Pacing&MediaPlacement)[]})[];
})[]};
/** Close-out round 2 (E06): helpers for the campaign strategy editor (the server validates the same shape). */
export type StrategySummary={totalBudgetMinor:number;currency:string;mediaPlan:Record<string,number>;window:{start:string;end:string};
 mediaBreakdown?:MediaBreakdown;kpis:{tactic:string;name:string;target:number;unit:string}[];checks:{id:string;ok:boolean;detail:string}[];readyForReview:boolean};
export type StrategyVersion={id:string;version:number;status:string;content:unknown;submittedBy:string;decidedBy:string|null};
export type StrategyState={approved:StrategyVersion|null;working:StrategyVersion|null;approvedSummary:StrategySummary|null;workingSummary:StrategySummary|null;
 canEdit:boolean;canDecide:boolean;campaign:{id:string;name:string;status:string};history:{id:string;version:number;status:string}[]};
export const CHECK_LABELS:Record<string,string>={BUDGET_WITHIN_CAP:"Budget within the cap",MESSAGES_HAVE_PROOF:"Every message has a proof point",
 DOWNSIDE_CONSIDERED:"A downside scenario is planned",KEY_DECISIONS_RECORDED:"Key decisions are recorded",
 KPI_TARGETS_SET:"Every tactic has a KPI target",OBJECTIVE_MEASURABLE:"The objective names a measurable outcome"};
/** A complete starting plan the team edits (dates are next quarter). */
export function strategyTemplate(today=new Date()){
 const q=Math.floor(today.getUTCMonth()/3)+1,y=today.getUTCFullYear()+(q===4?1:0),m=q===4?0:q*3;
 const d=(month:number,day:number)=>new Date(Date.UTC(y,month,day)).toISOString().slice(0,10);
 return{program:"Program name",positioning:"For [audience] who [need], we are the [category] that [benefit].",currency:"EGP",budgetCapMinor:null,
  audiences:[{name:"Primary audience",insight:"What they need and why now"}],
  keyMessages:[{message:"The one thing they should remember",proofPoint:"The evidence behind it"}],
  tactics:[{id:"tactic-1",name:"First tactic",channel:"SOCIAL",objective:"What this tactic achieves",startDate:d(m,1),endDate:d(m+2,28),budgetMinor:0,
   kpi:{name:"Primary KPI",target:0,unit:"count"}}],
  scenarios:[{kind:"BASE",assumptions:["What has to be true"],expectedOutcome:"What we expect to happen",probability:0.6},
   {kind:"DOWNSIDE",assumptions:["What could go wrong"],expectedOutcome:"What happens then",probability:0.25}],
  decisions:[{id:"decision-1",question:"A choice the team made",options:["Option A","Option B"],chosen:"Option A",rationale:"Why this option over the other",decidedOn:today.toISOString().slice(0,10)}],
  risks:[]};
}
export const formatMinor=(minor:number,currency:string)=>{const d=currencyPrecision(currency);return (minor/10**d).toLocaleString("en-GB",{minimumFractionDigits:d,maximumFractionDigits:d})+" "+currency;};
export function parseStrategyText(text:string):{ok:true;value:unknown}|{ok:false;error:string}{
 try{const v=JSON.parse(text);if(!v||typeof v!=="object"||Array.isArray(v))return{ok:false,error:"The plan must be a JSON object"};return{ok:true,value:v};}
 catch(e){return{ok:false,error:"Not valid JSON: "+(e as Error).message};}
}
/** Part XV (E23/WF11): results → strategy proposal. The server proposes; a person saves it as a draft; another person approves. */
export type ResultsProposal={status:"PROPOSED"|"INSUFFICIENT_EVIDENCE"|"NO_CHANGE"|"NO_APPROVED_STRATEGY";reason:string;
 evidence:{channel:string;budgetMinor:number;realLeads:number;qualified:number;leadsPerMillionMinor:number|null}[];
 changes:{tacticId:string;tacticName:string;channel:string;fromMinor:number;toMinor:number}[];basedOnVersion:number|null;workingDraftExists:boolean;
 autoApplied:false;requiresHumanApproval:true};
export const resultsProposalPath=(campaignId:string)=>"campaigns/"+encodeURIComponent(campaignId)+"/strategy/results-proposal";
export const RESULTS_STATUS_LABELS:Record<ResultsProposal["status"],string>={PROPOSED:"Results suggest a change",INSUFFICIENT_EVIDENCE:"Not enough results yet",
 NO_CHANGE:"Results support the approved plan",NO_APPROVED_STRATEGY:"No approved plan yet"};
/** Can this proposal be saved as a draft now? Pure. */
export const canDraftProposal=(p:ResultsProposal|null,canEdit:boolean)=>!!p&&canEdit&&p.status==="PROPOSED"&&!p.workingDraftExists;

/** Readable channel name for the plan: PR stays "PR", the rest are title-cased (G1-015). */
export const strategyChannelLabel=(key:string)=>key==="PR"?"PR":key.charAt(0)+key.slice(1).toLowerCase();
const PLAN_SECTIONS:Record<string,string>={scenarios:"Scenario",tactics:"Tactic",decisions:"Decision",audiences:"Audience",messages:"Message"};
/** Turns an API field path such as "decisions[0].options: 2-6 items" into words a planner can act on (G1-015). */
export function plainStrategyError(message:string):string{
 return message
  .replace(/\b(strategy\.)?(\w+)\[(\d+)\]\.(\w+)\b/g,(_,__,section:string,index:string,field:string)=>(PLAN_SECTIONS[section]??section)+" "+(Number(index)+1)+", "+field)
  .replace(/\bstrategy\.(\w+)/g,(_,section:string)=>(PLAN_SECTIONS[section]?PLAN_SECTIONS[section]+"s":section));
}
