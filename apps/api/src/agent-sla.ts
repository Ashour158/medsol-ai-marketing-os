/**
 * R5b (WF85, WF69): agent turnaround against the tenant's target (agents.runTargetMinutes). Descriptive only: durations
 * come from recorded run start and completion times; runs still open past the target count as stuck.
 */
export type AgentRun={agentId:string;status:string;startedAt:Date;completedAt:Date|null};
export type AgentSla={agentId:string;runs:number;completed:number;failed:number;open:number;stuck:number;
 withinTarget:number;missedTarget:number;onTimeRate:number|null;p50Ms:number|null;p95Ms:number|null};
const percentile=(sorted:number[],p:number)=>sorted.length?sorted[Math.min(sorted.length-1,Math.ceil(p*sorted.length)-1)]!:null;
const FAILED=new Set(['FAILED','ERROR','CANCELLED','NEEDS_INTERVENTION']);
export function agentSla(runs:readonly AgentRun[],targetMinutes:number,now=new Date()):AgentSla[]{
 const target=targetMinutes*60_000,by=new Map<string,AgentRun[]>();
 for(const r of runs){const xs=by.get(r.agentId)??[];xs.push(r);by.set(r.agentId,xs);}
 return [...by.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([agentId,xs])=>{
  const done=xs.filter(r=>r.completedAt);
  const durations=done.map(r=>r.completedAt!.getTime()-r.startedAt.getTime()).filter(d=>d>=0).sort((a,b)=>a-b);
  const open=xs.filter(r=>!r.completedAt);
  const stuck=open.filter(r=>now.getTime()-r.startedAt.getTime()>target).length;
  const within=durations.filter(d=>d<=target).length;
  const measured=durations.length+stuck;
  return{agentId,runs:xs.length,completed:done.filter(r=>!FAILED.has(r.status)).length,failed:xs.filter(r=>FAILED.has(r.status)).length,open:open.length,stuck,
   withinTarget:within,missedTarget:durations.length-within+stuck,onTimeRate:measured?Math.round(within/measured*1000)/1000:null,
   p50Ms:percentile(durations,0.5),p95Ms:percentile(durations,0.95)};
 });
}
