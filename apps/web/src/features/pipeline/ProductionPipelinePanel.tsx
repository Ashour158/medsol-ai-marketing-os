// Blueprint: E24/WF96/WF97
"use client";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {usePilotMessages} from "../../lib/pilot-messages";
import {friendlyError} from "../../lib/k6";
import {STAGE_LABELS,STATE_LABELS,canHandOff,pipelinePath,pipelineProgress,safeWorkspaceLink,stateTone,type PipelineView,HEALTH_LABELS,healthTone,issueFor} from "../../lib/production-pipeline";
import {SanctuaryCard,SectionGrid,StatusPill,HonestStatusBadge,LoadingState,ErrorBanner,InlineNotice,EmptyState} from "../../components/sanctuary";

/**
 * Blueprint v2.8 Part XIV brain pipeline: strategy → brief → copy → creative/storyboard → approval → publication preparation
 * for one campaign. Each card reads its state from the owning workspace; a person hands an approved output to the next stage.
 * Nothing here approves, publishes or spends.
 */
export default function ProductionPipelinePanel({session,campaignId}:{session:WorkspaceSession;campaignId:string}){
 const tr=usePilotMessages();
 const [view,setView]=useState<PipelineView|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const load=useCallback(()=>{setError("");void apiJson<PipelineView>(pipelinePath(campaignId)).then(setView).catch(e=>setError(friendlyError(e)));},[campaignId]);
 useEffect(()=>{setView(null);load();},[load]);
 async function handOff(stage:string){
  setBusy(true);setNotice("");setError("");
  try{
   const r=await apiJson<{queued:boolean}>(pipelinePath(campaignId)+"/handoffs",{method:"POST",body:{stage}});
   setNotice(r.queued?tr("Handoff queued. The next stage's draft request will appear in Tasks & requests for its owner."):tr("This approved output was already handed off."));
   load();
  }catch(e){setError(friendlyError(e));}finally{setBusy(false);}
 }
 if(error&&!view)return <ErrorBanner message={error} onRetry={load} retryLabel={tr("Try again")}/>;
 if(!view)return <LoadingState label={tr("Loading production pipeline")}/>;
 const progress=pipelineProgress(view.stages);
 return <SanctuaryCard title={tr("Production pipeline")} subtitle={view.campaign.name+" · "+progress.done+"/"+progress.total+" "+tr("stages approved")}
  badge={view.modelMode==="SIMULATED_TEMPLATE"?<HonestStatusBadge kind="SIMULATION" label={tr("AI drafts use templates (no model provider)")}/>:<HonestStatusBadge kind="REVIEW_REQUIRED" label={tr("AI drafts need human approval")}/>}>
  <p className="ui-muted">{tr("Each approved output becomes the declared input of the next stage. A person decides every approval; nothing is approved, published or spent automatically.")}</p>
  {!view.strategyApproved&&<InlineNotice tone="warn" message={tr("AI production is blocked until the campaign strategy is approved.")}/>}
  {view.missingApprovals.length>0&&<p className="ui-muted">{tr("Missing approvals:")} {view.missingApprovals.join(", ")}</p>}
  {notice&&<InlineNotice tone="ok" message={notice}/>}
  {error&&<ErrorBanner message={error}/>}
  <SectionGrid>
   {view.stages.map((s,i)=><SanctuaryCard key={s.stage} title={(i+1)+". "+tr(STAGE_LABELS[s.stage])} subtitle={s.owner}
    badge={<StatusPill label={tr(STATE_LABELS[s.state])} tone={stateTone(s.state)} dot/>}>
    {s.blocker&&<p role="note"><strong>{tr("Blocker:")}</strong> {s.blocker}</p>}
    {(()=>{const i=issueFor(view,s.stage);return i?<InlineNotice tone={healthTone(i.health)==="danger"?"danger":"warn"} message={tr(HEALTH_LABELS[i.health])+": "+(i.reason??"")+(i.action?". "+i.action:"")}/>:null;})()}
    <p>{s.nextAction}</p>
    <p><a className="ui-btn" href={safeWorkspaceLink(s.workspace)}>{tr("Open workspace")}</a>{" "}
     {canHandOff(s,view.canHandoff&&can(session,"campaign:edit"))&&<button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void handOff(s.stage)}>{tr("Hand off to next stage")}</button>}
     {s.handoffRecorded&&<span className="ui-muted"> {tr("Handed off")}</span>}</p>
   </SanctuaryCard>)}
  </SectionGrid>
  <h3>{tr("Campaign memory")}</h3>
  <p className="ui-muted">{tr("Every brain reads these approved outputs, so each stage builds on the last.")}</p>
  {!view.memory?.length?<EmptyState title={tr("Nothing approved yet")} hint={tr("Approved outputs appear here as the campaign moves forward.")}/>:
   <ul>{view.memory.map(m=><li key={m.stage}><strong>{tr(STAGE_LABELS[m.stage])}</strong>: {m.summary}</li>)}</ul>}
  <h3>{tr("Pipeline work items")}</h3>
  {view.workItems.length===0?<EmptyState title={tr("No handoffs yet")} hint={tr("Approve the strategy, then hand it off to open the brief request.")}/>:
   <ul>{view.workItems.map(w=><li key={w.id}>{w.title} <StatusPill label={w.status} tone="neutral"/></li>)}</ul>}
  <p className="ui-muted">{tr("Internal only: no external effects are authorized from this panel.")}</p>
 </SanctuaryCard>;
}
