"use client";
// Close-out Z5b
import OwnerRecordFields from "../configuration-k10/OwnerRecordFields";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {CHECK_LABELS,formatMinor,parseStrategyText,strategyTemplate,type StrategyState,type StrategySummary} from "../../lib/campaign-strategy";

/** Close-out round 2 (E06): campaign strategy plan — versioned, checked, and approved by someone other than its author. */
function Summary({s}:{s:StrategySummary}){
 return <div>
  <p><strong>Planned budget:</strong> {formatMinor(s.totalBudgetMinor,s.currency)} · {s.window.start} to {s.window.end}</p>
  <table className="alpha-table"><thead><tr><th>Channel</th><th>Planned</th></tr></thead><tbody>
   {Object.entries(s.mediaPlan).map(([c,v])=><tr key={c}><td>{c}</td><td>{formatMinor(v,s.currency)}</td></tr>)}</tbody></table>
  <ul>{s.kpis.map(k=><li key={k.tactic}>{k.tactic}: {k.name} target {k.target} {k.unit}</li>)}</ul>
  <ul style={{listStyle:"none",padding:0}}>{s.checks.map(c=><li key={c.id}>{c.ok?"✓":"✗"} {CHECK_LABELS[c.id]??c.id} <span className="alpha-subtle">— {c.detail}</span></li>)}</ul>
  <p className="alpha-subtle">Planned amounts only; no spend, booking or media buy happens here.</p>
 </div>;
}
export default function CampaignStrategy({session,campaigns}:{session:WorkspaceSession;campaigns:{id:string;name:string}[]}){
 const [campaignId,setCampaignId]=useState(""),[state,setState]=useState<StrategyState|null>(null),[text,setText]=useState("");
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 if(!can(session,"campaign:view"))return null;
 const base="campaigns/"+encodeURIComponent(campaignId)+"/strategy";
 async function load(id=campaignId){if(!id)return;setMsg(null);
  try{const s=await apiJson<StrategyState>("campaigns/"+encodeURIComponent(id)+"/strategy");setState(s);
   setText(JSON.stringify((s.working??s.approved)?.content??strategyTemplate(),null,2));}catch(e){setMsg({ok:false,text:(e as Error).message});}}
 const act=async(fn:()=>Promise<unknown>,ok:string)=>{setBusy(true);setMsg(null);try{await fn();await load();setMsg({ok:true,text:ok});}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}};
 const latest=Math.max(0,...(state?.history??[]).map(h=>h.version));
 const w=state?.working;
 return <section className="alpha-card"><h3>Campaign strategy plan</h3>
  <p className="alpha-subtle">Positioning, audiences, messages, tactics with budgets and KPIs, scenarios and the decisions behind them. An approver who did not write the plan signs it off.</p>
  <label>Campaign<select value={campaignId} onChange={e=>{setCampaignId(e.target.value);setState(null);void load(e.target.value);}}>
   <option value="">Choose…</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>

 {campaignId&&<OwnerRecordFields key={campaignId} session={session} objectType="CAMPAIGN" objectId={campaignId}/>}
 {msg&&<p role={msg.ok?"status":"alert"} style={msg.ok?{}:{color:"#9b1c1c"}}>{msg.text}</p>}
  {state&&<>
   {state.approved&&state.approvedSummary&&<details open><summary>Approved plan · version {state.approved.version}</summary><Summary s={state.approvedSummary}/></details>}
   {w&&state.workingSummary&&<details open><summary>{w.status==="IN_REVIEW"?"Waiting for approval":"Draft"} · version {w.version}</summary><Summary s={state.workingSummary}/>
    {w.status==="DRAFT"&&state.canEdit&&<button type="button" disabled={busy||!state.workingSummary.readyForReview} onClick={()=>void act(()=>apiJson(base+"/"+w.id+"/submit",{method:"POST"}),"Sent for approval.")}>Submit for approval</button>}
    {w.status==="IN_REVIEW"&&state.canDecide&&(w.submittedBy===session.userId?<p className="alpha-subtle">Another approver must decide your plan.</p>:<>
     <button type="button" disabled={busy} onClick={()=>void act(()=>apiJson(base+"/"+w.id+"/decide",{method:"POST",body:{decision:"APPROVED"}}),"Plan approved.")}>Approve plan</button>
     <button type="button" disabled={busy} onClick={()=>{const r=window.prompt("What needs to change?");if(r)void act(()=>apiJson(base+"/"+w.id+"/decide",{method:"POST",body:{decision:"REJECTED",rationale:r}}),"Sent back.");}}>Send back</button></>)}
   </details>}
   {state.canEdit&&<div className="ws-form">
    <label>Plan (JSON; amounts in minor units)<textarea rows={18} value={text} onChange={e=>setText(e.target.value)} style={{fontFamily:"monospace"}}/></label>
    <button type="button" disabled={busy} onClick={()=>{const p=parseStrategyText(text);if(!p.ok){setMsg({ok:false,text:p.error});return;}
     void act(()=>apiJson(base,{method:"POST",body:{expectedVersion:latest,strategy:p.value}}),"Draft saved. Check the readiness list, then submit.");}}>Save draft</button>
   </div>}
  </>}
 </section>;
}
