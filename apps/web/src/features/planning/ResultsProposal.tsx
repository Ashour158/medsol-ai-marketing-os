"use client";
// Blueprint: E23/WF11 (Part XV) — results flow back to the strategy as a proposal a person approves.
import {useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson} from "../../lib/workspace-session";
import {RESULTS_STATUS_LABELS,canDraftProposal,formatMinor,resultsProposalPath,type ResultsProposal as Proposal} from "../../lib/campaign-strategy";

export default function ResultsProposal({campaignId,currency,canEdit,onSaved}:{campaignId:string;currency:string;canEdit:boolean;onSaved:()=>void}){
 const tr=usePilotMessages();
 const [p,setP]=useState<Proposal|null>(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const load=()=>apiJson<Proposal>(resultsProposalPath(campaignId)).then(setP).catch(e=>setMsg({ok:false,text:(e as Error).message}));
 useEffect(()=>{setP(null);setMsg(null);void load();},[campaignId]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!p&&!msg)return null;
 return <details open><summary>{tr("What the results suggest")}{p?" · "+tr(RESULTS_STATUS_LABELS[p.status]):""}</summary>
  {msg&&<p role={msg.ok?"status":"alert"} className={msg.ok?"ui-feedback":"ui-feedback ui-feedback-error"}>{msg.text}</p>}
  {p&&<>
   <p>{p.reason}</p>
   {p.evidence.length>0&&<table className="alpha-table"><thead><tr><th>{tr("Channel")}</th><th>{tr("Planned")}</th><th>{tr("Real leads")}</th><th>{tr("Qualified")}</th></tr></thead><tbody>
    {p.evidence.map(e=><tr key={e.channel}><td>{e.channel}</td><td>{formatMinor(e.budgetMinor,currency)}</td><td>{e.realLeads}</td><td>{e.qualified}</td></tr>)}</tbody></table>}
   {p.changes.length>0&&<ul>{p.changes.map(c=><li key={c.tacticId}>{c.tacticName}: {formatMinor(c.fromMinor,currency)} → {formatMinor(c.toMinor,currency)}</li>)}</ul>}
   <p className="alpha-subtle">{tr("Counts real leads only; simulated leads are ignored. Nothing changes until you save this as a draft and another person approves it.")}</p>
   {p.status==="PROPOSED"&&p.workingDraftExists&&<p className="alpha-subtle">{tr("Finish or discard the open draft first.")}</p>}
   {canDraftProposal(p,canEdit)&&<button type="button" disabled={busy} onClick={async()=>{setBusy(true);setMsg(null);
    try{await apiJson(resultsProposalPath(campaignId),{method:"POST"});setMsg({ok:true,text:tr("Saved as a draft. Check it, then submit for approval.")});onSaved();await load();}
    catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}}}>{tr("Save as a draft")}</button>}
  </>}
 </details>;
}
