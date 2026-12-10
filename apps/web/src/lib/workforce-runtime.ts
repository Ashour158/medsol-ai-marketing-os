export type RuntimeTelemetry={
 days:number;
 canReadCost:boolean;
 agents:{
  agentId:string;name:string;recorded:number;completed:number;blocked:number;failed:number;running:number;other:number;
  cost:{settledRequests:number;estimatedMicros:string|null;verifiedMicros:string|null}|null;
 }[];
};

export function formatRuntimeMoney(micros:string|null):string{
 if(micros===null||!/^\d+$/.test(micros))return "Unavailable";
 const units=BigInt(micros);
 const whole=units/1_000_000n;
 const fractional=(units%1_000_000n).toString().padStart(6,"0").replace(/0{1,4}$/,"");
 return "USD "+whole.toLocaleString("en-US")+"."+fractional;
}

/** Close-out round 2 (WF83): supervision actions that make sense for a brain run in each state (the server enforces the same rules). */
export const BRAIN_ACTION_LABELS:Record<string,string>={PAUSE:"Pause",RESUME:"Resume",TERMINATE:"Terminate",RETRY_STEP:"Retry the waiting step",
 RECONCILE:"Adopt the completed step result",SKIP_REQUEST:"Ask to skip the waiting step",SKIP_DECIDE:"Decide a skip request"};
export function brainRunActions(status:string):string[]{
 switch(status){
  case "PENDING":return["PAUSE","TERMINATE","SKIP_REQUEST","SKIP_DECIDE"];
  case "PAUSED":return["RESUME","TERMINATE","SKIP_REQUEST","SKIP_DECIDE"];
  case "NEEDS_INTERVENTION":return["RETRY_STEP","RECONCILE","SKIP_REQUEST","SKIP_DECIDE","TERMINATE"];
  case "RUNNING":return["TERMINATE"];
  default:return[];
 }
}
