"use client";
import {humanError} from "../../lib/approvals-ui";
import {usePilotMessages} from '../../lib/pilot-messages';
import {useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {formatDuration,onTimeLabel,type AgentSlaRow} from '../../lib/organization';
import {formatMicros} from '../../lib/ui-format';
type Sla={currency:string;organizationCurrency:string;rateDate:string|null;days:number;targetMinutes:number;sampled:boolean;agents:(AgentSlaRow&{name:string|null})[];budget:{limitMicros?:string;reservedMicros?:string;spentMicros?:string;enabled?:false}|null};
/** R5b (WF85, WF69): agent turnaround against the company target, failures and stuck runs, and estimated AI spend. */
export default function AgentSla({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [days,setDays]=useState(7),[data,setData]=useState<Sla|null>(null),[error,setError]=useState('');
 const allowed=can(session,'workforce:view');
 useEffect(()=>{if(allowed)void apiJson<Sla>('agents/sla?days='+days).then(setData,e=>setError(tr(humanError(e))));},[days,allowed]);
 if(!allowed)return null;
 return <section style={{marginTop:16}}><h2>{tr("Agent service levels")}</h2>
  <p>{tr("Target: each agent run finishes within {minutes} minutes (change it in Settings → AI). Spend figures are estimates, not invoices.").replace("{minutes}",String(data?.targetMinutes??"…"))}</p>
  <label>{tr("Period")}<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[1,7,30,90].map(d=><option key={d} value={d}>{tr(d===1?"Last 1 day":"Last {days} days").replace("{days}",String(d))}</option>)}</select></label>
  {data?.rateDate&&<p>{tr("Approved reporting rate as of")} {data.rateDate}</p>}
  {data?.budget&&data.organizationCurrency&&data.currency!==data.organizationCurrency&&<p>{tr("No approved company conversion rate. Estimates are shown in their source currency.")}</p>}
  {error&&<p role="alert">{error}</p>}{data?.sampled&&<p>{tr("Showing the most recent 10,000 runs.")}</p>}
  {data?.budget&&'limitMicros' in data.budget&&data.budget.limitMicros&&<p>{tr("AI budget: {spent} spent and {reserved} reserved of {limit}.").replace("{spent}",formatMicros(data.budget.spentMicros??"0",data.currency)).replace("{reserved}",formatMicros(data.budget.reservedMicros??"0",data.currency)).replace("{limit}",formatMicros(data.budget.limitMicros,data.currency))}</p>}
  <div className="ui-table-wrap"><table><thead><tr><th>{tr("Agent")}</th><th>{tr("Runs")}</th><th>{tr("On time")}</th><th>{tr("Typical")}</th><th>{tr("Slowest 5%")}</th><th>{tr("Failed")}</th>{data?.agents.some(a=>a.spend)&&<th>{tr("Est. spend")}</th>}</tr></thead><tbody>
   {data?.agents.map(a=><tr key={a.agentId}><td>{a.name??tr("Agent name unavailable")}</td><td>{a.runs}</td><td>{onTimeLabel(a)}</td><td>{formatDuration(a.p50Ms)}</td><td>{formatDuration(a.p95Ms)}</td><td>{a.failed}</td>{a.spend&&<td>{formatMicros(a.spend.estimatedMicros,data.currency)}</td>}</tr>)}
  </tbody></table></div>{data&&!data.agents.length&&<p>{tr("No agent runs in this period.")}</p>}
 </section>;
}
