// Close-out round 2 (WF83): pure rules for supervising brain runs (same vocabulary as workflow-run supervision).
export const BRAIN_CONTROL_ACTIONS=['PAUSE','RESUME','TERMINATE','RETRY_STEP','RECONCILE','SKIP_REQUEST','SKIP_DECIDE'] as const;
export type BrainControlAction=typeof BRAIN_CONTROL_ACTIONS[number];
export const doneStep=(status:string)=>status==='COMPLETED'||status==='SKIPPED';
/** The last step before `ordinal` that actually executed (skipped steps carry no execution). */
export function previousExecuted<T extends {ordinal:number;status:string}>(steps:readonly T[],ordinal:number):T|null{
 return [...steps].filter(s=>s.ordinal<ordinal&&s.status!=='SKIPPED').sort((a,b)=>b.ordinal-a.ordinal)[0]??null;
}
export function brainControlAllowed(status:string,action:BrainControlAction,step:{ordinal:number;last:boolean}|null):{ok:true}|{ok:false;reason:string}{
 const no=(reason:string)=>({ok:false as const,reason});
 if(['CANCELLED','REVIEW_REQUIRED','COMPLETED'].includes(status))return no('The run has finished');
 switch(action){
  case 'PAUSE':return status==='PENDING'?{ok:true}:no('Only a run that has not started can be paused; terminate a running one');
  case 'RESUME':return status==='PAUSED'?{ok:true}:no('Only a paused run can be resumed');
  case 'TERMINATE':return {ok:true};
  case 'RETRY_STEP':case 'RECONCILE':
   if(status!=='NEEDS_INTERVENTION')return no('Retry and reconcile apply to a run that needs intervention');
   return step?{ok:true}:no('No step is waiting');
  case 'SKIP_REQUEST':case 'SKIP_DECIDE':
   if(!['PENDING','PAUSED','NEEDS_INTERVENTION'].includes(status))return no('A step can be skipped only while the run is not executing');
   if(!step)return no('No step is waiting');
   if(step.last)return no('The final step cannot be skipped: its output is what the reviewer checks');
   return {ok:true};
 }
}
