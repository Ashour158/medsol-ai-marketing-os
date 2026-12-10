// Blueprint: WF92
/** WF92 paid ads launch and budget rules: testable view logic for the Ads workspace. */
export type AdsMode="LIVE"|"SIMULATION"|null;
export interface AdLaunchRow{id:string;version:number;status:string;mode:AdsMode;provider:string;accountRef:string;headline:string;dailyBudgetMinor:number;
 currentDailyBudgetMinor:number;currency:string;createdBy:string;requestKey:string|null;providerAdRef:string|null;simulated:boolean;failure:string|null}
export interface BudgetRuleRow{id:string;version:number;status:string;name:string;provider:string;accountRef:string;currency:string;metric:string;windowHours:number;
 maxShareBps:number;spendCapMinor:number;periodDays:number;launchIds:string[];createdBy:string}
export interface BudgetEntry{launchId:string;beforeMinor:number;afterMinor:number}
export interface BudgetMoveRow{id:string;version:number;ruleId:string;kind:string;status:string;mode:AdsMode;currency:string;amountMinor:number;budgets:BudgetEntry[];
 proposedBy:string;reversesMoveId:string|null;reversedByMoveId:string|null;simulated:boolean;createdAt:string}
export interface EvaluationRow{id:string;ruleId:string;status:string;createdAt:string;result:{reasons:string[];sources:string[];excludedForCurrency:string[]}}
export interface GateRow{provider:string;connectorId:string;allowed:boolean;reasons:string[]}
export interface AdsGrowthData{gates:GateRow[];launches:AdLaunchRow[];rules:BudgetRuleRow[];evaluations:EvaluationRow[];moves:BudgetMoveRow[]}

/** A person may decide only something someone else made (the server enforces this too). */
export const canDecide=(row:{status:string;createdBy?:string;proposedBy?:string},userId:string,pending:string)=>
 row.status===pending&&(row.createdBy??row.proposedBy)!==userId;
export const canLaunch=(l:AdLaunchRow)=>l.status==="APPROVED"&&!l.requestKey;
export const canReverse=(m:BudgetMoveRow)=>m.status==="APPLIED"&&!m.reversedByMoveId&&m.kind!=="REVERSAL";
/** Launches that can share a rule: launched (or simulated) in the same provider, account and currency. */
export function ruleCandidates(launches:readonly AdLaunchRow[],provider:string,accountRef:string,currency:string){
 return launches.filter(l=>(l.status==="LAUNCHED"||l.status==="SIMULATED")&&l.provider===provider&&l.accountRef===accountRef.replace(/^act_/,"").replace(/-/g,"")&&l.currency===currency);
}
/** One request key per launch click; replays with the same key are idempotent on the server. */
export const newRequestKey=(id:string,now=Date.now())=>("launch-"+id.slice(0,24)+"-"+now.toString(36)).replace(/[^A-Za-z0-9_-]/g,"");
export const isSimulated=(row:{mode:AdsMode;simulated?:boolean})=>row.mode!=="LIVE";
export function moveSummary(m:BudgetMoveRow,headline:(id:string)=>string){
 return m.budgets.map(b=>headline(b.launchId)+": "+b.beforeMinor+" → "+b.afterMinor).join(" · ");
}
export const metricLabel=(m:string)=>({COST_PER_LEAD:"Cost per lead",ROAS:"Return on ad spend",CTR:"Click-through rate"} as Record<string,string>)[m]??m;
