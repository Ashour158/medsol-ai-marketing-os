/** Part XV WF21: pure row shaping for the reviewed market-watch report. */
type Watch={topic:string;sector:string;status:string;lastEvaluatedAt:Date|null;lastEvaluation:unknown};
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null;
const text=(v:unknown)=>typeof v==='string'?v:null;
export function marketWatchRows(watches:readonly Watch[]){
 return watches.map(w=>{
  const e=(w.lastEvaluation&&typeof w.lastEvaluation==='object'?w.lastEvaluation:{}) as Record<string,unknown>;
  return{topic:w.topic,sector:w.sector,watch:w.status,result:text(e.status)??'NOT_EVALUATED',evidence:num(e.evidenceCount),
   added:num(e.addedCount),removed:num(e.removedCount),sources:num(e.distinctSourceHosts),
   freshness:text(e.freshness),evaluatedAt:w.lastEvaluatedAt?.toISOString()??null};
 });
}
