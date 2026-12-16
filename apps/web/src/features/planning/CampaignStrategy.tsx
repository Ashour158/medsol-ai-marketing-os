"use client";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {usePilotMessages} from "../../lib/pilot-messages";
// Close-out Z5b
import OwnerRecordFields from "../configuration-k10/OwnerRecordFields";
import {useState} from "react";
import {MediaFlightSummary} from "./MediaFlights";
import ResultsProposal from "./ResultsProposal";
import StrategyForm,{normalizePlan} from "./StrategyForm";
import {useMoney} from "../../lib/money";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {CHECK_LABELS,plainStrategyError,strategyChannelLabel,parseStrategyText,strategyTemplate,type StrategyState,type StrategySummary} from "../../lib/campaign-strategy";

/** Close-out round 2 (E06): campaign strategy plan — versioned, checked, and approved by someone other than its author. */
function Summary({s}:{s:StrategySummary}){
 const money=useMoney();
 const tr=usePilotMessages();
 return <div>
  <p><strong>{tr("Planned budget:")}</strong> {money(s.totalBudgetMinor,s.currency)} · {s.window.start} {tr("to")} {s.window.end}</p>
  <table className="alpha-table"><thead><tr><th>{tr("Channel")}</th><th>{tr("Planned")}</th></tr></thead><tbody>
   {Object.entries(s.mediaPlan).map(([c,v])=><tr key={c}><td>{strategyChannelLabel(c)}</td><td>{money(v,s.currency)}</td></tr>)}</tbody></table>
  <ul>{s.kpis.map(k=><li key={k.tactic}>{k.tactic}: {k.name} {tr("target")} {k.target} {k.unit}</li>)}</ul>
  <ul className="ui-checklist">{s.checks.map(c=><li key={c.id}>{c.ok?"✓":"✗"} {CHECK_LABELS[c.id]??c.id} <span className="alpha-subtle">— {c.detail}</span></li>)}</ul>
  {s.mediaBreakdown&&<MediaFlightSummary breakdown={s.mediaBreakdown} currency={s.currency}/>}
  <p className="alpha-subtle">{tr("Planned amounts only; no spend, booking or media buy happens here.")}</p>
 </div>;
}
export default function CampaignStrategy({session,campaigns}:{session:WorkspaceSession;campaigns:{id:string;name:string}[]}){
 const {askReason}=useConfirmDialog();
 const tr=usePilotMessages();
 const [campaignId,setCampaignId]=useState(""),[state,setState]=useState<StrategyState|null>(null),[text,setText]=useState("");
 const [plan,setPlan]=useState(normalizePlan(null)),[advanced,setAdvanced]=useState(false);
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 if(!can(session,"campaign:view"))return null;
 const base="campaigns/"+encodeURIComponent(campaignId)+"/strategy";
 async function load(id=campaignId){if(!id)return;setMsg(null);
  try{const s=await apiJson<StrategyState>("campaigns/"+encodeURIComponent(id)+"/strategy");setState(s);
   const c=(s.working??s.approved)?.content??strategyTemplate();setPlan(normalizePlan(c));setText(JSON.stringify(c,null,2));}catch(e){setMsg({ok:false,text:plainStrategyError((e as Error).message)});}}
 const act=async(fn:()=>Promise<unknown>,ok:string)=>{setBusy(true);setMsg(null);try{await fn();await load();setMsg({ok:true,text:ok});}catch(e){setMsg({ok:false,text:plainStrategyError((e as Error).message)});}finally{setBusy(false);}};
 const latest=Math.max(0,...(state?.history??[]).map(h=>h.version));
 const w=state?.working;
 return <section className="alpha-card"><h3>{tr("Campaign strategy plan")}</h3>
  <p className="alpha-subtle">{tr("Positioning, audiences, messages, tactics with budgets and KPIs, scenarios and the decisions behind them. An approver who did not write the plan signs it off.")}</p>
  <label>{tr("Campaign")}<select value={campaignId} onChange={e=>{setCampaignId(e.target.value);setState(null);void load(e.target.value);}}>
   <option value="">{tr("Choose…")}</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>

 {campaignId&&<OwnerRecordFields key={campaignId} session={session} objectType="CAMPAIGN" objectId={campaignId}/>}
 {msg&&<p role={msg.ok?"status":"alert"} className={msg.ok?"ui-feedback":"ui-feedback ui-feedback-error"}>{msg.text}</p>}
  {state&&<>
   {state.approved&&state.approvedSummary&&<details open><summary>{tr("Approved plan · version")} {state.approved.version}</summary><Summary s={state.approvedSummary}/></details>}
   {state.approved&&state.approvedSummary&&can(session,"analytics:view")&&<ResultsProposal campaignId={campaignId} currency={state.approvedSummary.currency} canEdit={state.canEdit} onSaved={()=>void load()}/>}
   {w&&state.workingSummary&&<details open><summary>{w.status==="IN_REVIEW"?tr("Waiting for approval"):tr("Draft")} {tr("· version")} {w.version}</summary><Summary s={state.workingSummary}/>
    {w.status==="DRAFT"&&state.canEdit&&<button type="button" disabled={busy||!state.workingSummary.readyForReview} onClick={()=>void act(()=>apiJson(base+"/"+w.id+"/submit",{method:"POST"}),tr("Sent for approval."))}>{tr("Submit for approval")}</button>}
    {w.status==="IN_REVIEW"&&state.canDecide&&(w.submittedBy===session.userId?<p className="alpha-subtle">{tr("Another approver must decide your plan.")}</p>:<>
     <button type="button" disabled={busy} onClick={()=>void act(()=>apiJson(base+"/"+w.id+"/decide",{method:"POST",body:{decision:"APPROVED"}}),tr("Plan approved."))}>{tr("Approve plan")}</button>
     <button type="button" disabled={busy} onClick={async()=>{const r=await askReason("What needs to change?");if(r)void act(()=>apiJson(base+"/"+w.id+"/decide",{method:"POST",body:{decision:"REJECTED",rationale:r}}),tr("Returned to the author."));}}>{tr("Return to author with a reason")}</button></>)}
   </details>}
   {state.canEdit&&<div className="ws-form">
    {!advanced?<StrategyForm value={plan} onChange={setPlan}/>
     :<label>{tr("Plan as JSON (amounts in the currency's smallest unit, e.g. cents)")}<textarea rows={18} value={text} onChange={e=>setText(e.target.value)} dir="ltr" spellCheck={false}/></label>}
    <div className="ui-tile-actions">
     <button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>{let value:unknown=plan;
      if(advanced){const p=parseStrategyText(text);if(!p.ok){setMsg({ok:false,text:p.error});return;}value=p.value;}
      void act(()=>apiJson(base,{method:"POST",body:{expectedVersion:latest,strategy:value}}),tr("Draft saved. Check the readiness list, then submit."));}}>{tr("Save draft")}</button>
     <button type="button" className="ui-btn ui-btn-ghost" onClick={()=>{if(advanced){const p=parseStrategyText(text);if(p.ok)setPlan(normalizePlan(p.value));}else setText(JSON.stringify(plan,null,2));setAdvanced(a=>!a);}}>
      {advanced?tr("Back to the form"):tr("Advanced: edit as JSON")}</button></div>
   </div>}
  </>}
 </section>;
}
