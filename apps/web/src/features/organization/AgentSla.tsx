"use client";
import {useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {formatDuration,onTimeLabel,type AgentSlaRow} from '../../lib/organization';
import {formatMicros} from '../../lib/ui-format';
type Sla={days:number;targetMinutes:number;sampled:boolean;agents:AgentSlaRow[];budget:{limitMicros?:string;reservedMicros?:string;spentMicros?:string;enabled?:false}|null};
/** R5b (WF85, WF69): agent turnaround against the company target, failures and stuck runs, and estimated AI spend. */
export default function AgentSla({session}:{session:WorkspaceSession}){
 const [days,setDays]=useState(7),[data,setData]=useState<Sla|null>(null),[error,setError]=useState('');
 const allowed=can(session,'workforce:view');
 useEffect(()=>{if(allowed)void apiJson<Sla>('agents/sla?days='+days).then(setData,e=>setError(e instanceof Error?e.message:String(e)));},[days,allowed]);
 if(!allowed)return null;
 return <section style={{marginTop:16}}><h2>Agent service levels</h2>
  <p>Target: each agent run finishes within {data?.targetMinutes??'…'} minutes (change it in Settings → AI). Spend figures are estimates, not invoices.</p>
  <label>Period<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[1,7,30,90].map(d=><option key={d} value={d}>Last {d} day{d>1?'s':''}</option>)}</select></label>
  {error&&<p role="alert">{error}</p>}{data?.sampled&&<p>Showing the most recent 10,000 runs.</p>}
  {data?.budget&&'limitMicros' in data.budget&&data.budget.limitMicros&&<p>AI budget: {formatMicros(data.budget.spentMicros??'0','USD')} spent and {formatMicros(data.budget.reservedMicros??'0','USD')} reserved of {formatMicros(data.budget.limitMicros,'USD')}.</p>}
  <div className="ui-table-wrap"><table><thead><tr><th>Agent</th><th>Runs</th><th>On time</th><th>Typical</th><th>Slowest 5%</th><th>Failed</th>{data?.agents.some(a=>a.spend)&&<th>Est. spend</th>}</tr></thead><tbody>
   {data?.agents.map(a=><tr key={a.agentId}><td>{a.agentId}</td><td>{a.runs}</td><td>{onTimeLabel(a)}</td><td>{formatDuration(a.p50Ms)}</td><td>{formatDuration(a.p95Ms)}</td><td>{a.failed}</td>{a.spend&&<td>{formatMicros(a.spend.estimatedMicros,'USD')}</td>}</tr>)}
  </tbody></table></div>{data&&!data.agents.length&&<p>No agent runs in this period.</p>}
 </section>;
}
