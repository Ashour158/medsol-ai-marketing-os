"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {approvalKind,humanize,relativeTime} from "../../lib/ui-format";

type Approval={id:string;objectType:string;objectId:string;riskLevel:string;requiredAuthority:string;createdAt:string;scopeExpiresAt:string|null;workflowExecutionId:string|null;
 requestedBy?:string|null;contract?:{label?:string;acceptance?:string[]}};

/**
 * One approval inbox. Campaign and creative decisions are made here; items owned by another workspace (regulated
 * materials, strategy plans, workflow gates…) link to where their full evidence is shown. The server enforces that
 * no one approves their own submission.
 */
export default function ApprovalsInbox({session}:{session:WorkspaceSession}){
 const [items,setItems]=useState<Approval[]|null>(null),[filter,setFilter]=useState("ALL"),[busy,setBusy]=useState<string|null>(null);
 const [reason,setReason]=useState<Record<string,string>>({}),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const decideAllowed=can(session,"campaign:approve")||can(session,"creative:approve");
 const [noStrategy,setNoStrategy]=useState<Set<string>>(new Set());
 const load=useCallback(async()=>{
  // Approvers see when a campaign arrives without an approved strategy plan (E06).
  void apiJson<{campaigns:{campaignId:string;strategyApproved:boolean}[]}>("campaigns/portfolio").then(p=>setNoStrategy(new Set(p.campaigns.filter(c=>!c.strategyApproved).map(c=>c.campaignId)))).catch(()=>{});
  try{setItems(await apiJson<Approval[]>("approvals/pending"));}catch(e){setMsg({ok:false,text:(e as Error).message});setItems([]);}},[]);
 useEffect(()=>{void load();},[load]);
 const kinds=useMemo(()=>[...new Set((items??[]).map(a=>approvalKind(a.objectType).label))].sort(),[items]);
 const shown=(items??[]).filter(a=>filter==="ALL"||approvalKind(a.objectType).label===filter);
 async function decide(a:Approval,decision:"APPROVED"|"REJECTED"){
  const rationale=(reason[a.id]??"").trim();
  if(rationale.length<3){setMsg({ok:false,text:"Write a short reason for your decision first."});return;}
  setBusy(a.id);setMsg(null);
  try{await apiJson("approvals/decide",{method:"POST",body:{commandId:crypto.randomUUID(),correlationId:crypto.randomUUID(),organizationId:session.organizationId,
   approvalId:a.id,approverUserId:session.userId,decision,rationale}});
   setMsg({ok:true,text:decision==="APPROVED"?"Approved.":"Rejected and returned to the requester."});await load();}
  catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(null);}
 }
 return <section className="ui-page">
  <header className="ui-page-head">
   <div><h2>Approvals</h2><p className="ui-lead">Decisions waiting for you. You can never approve something you submitted yourself.</p></div>
   <div className="ui-actions"><button type="button" className="ui-btn" onClick={()=>void load()}>Refresh</button></div>
  </header>
  {kinds.length>1&&<div className="ui-chips" role="tablist" aria-label="Filter approvals">
   {["ALL",...kinds].map(k=><button key={k} type="button" role="tab" aria-selected={filter===k} className={"ui-chip"+(filter===k?" ui-chip-on":"")} onClick={()=>setFilter(k)}>
    {k==="ALL"?"All":k}<span className="ui-count">{k==="ALL"?(items??[]).length:(items??[]).filter(a=>approvalKind(a.objectType).label===k).length}</span></button>)}
  </div>}
  {msg&&<p role={msg.ok?"status":"alert"} className={msg.ok?"ui-toast ui-toast-ok":"ui-toast ui-toast-error"}>{msg.text}</p>}
  {items===null?<div className="ui-skeleton-list" aria-busy="true"><div/><div/><div/></div>:
  !shown.length?<div className="ui-empty"><h3>You're all caught up</h3><p>Nothing is waiting for a decision.</p></div>:
  <ul className="ui-list">{shown.map(a=>{const k=approvalKind(a.objectType),own=a.requestedBy===session.userId,decideHere=!a.objectType.startsWith("Governed:")&&a.objectType!=="BlueprintWorkflowStep";
   return <li key={a.id} className="ui-list-item">
    <div className="ui-list-main">
     <div className="ui-tile-top"><span className="ui-badge">{k.label}</span><span className={"ui-badge ui-badge-risk-"+a.riskLevel.toLowerCase()}>Risk {a.riskLevel}</span></div>
     <h4>{a.contract?.label??k.label+" waiting for review"}</h4>
     {a.objectType==="Campaign"&&noStrategy.has(a.objectId)&&<p className="ui-hint ui-warn" role="note">No approved strategy plan for this campaign. <a href="/app/strategy">Check the plan</a> before approving.</p>}
     <p className="ui-muted">Requested {relativeTime(a.createdAt)}{a.scopeExpiresAt?" · expires "+relativeTime(a.scopeExpiresAt):""} · needs {humanize(a.requiredAuthority).toLowerCase()}</p>
    </div>
    <div className="ui-list-side">
     {own?<span className="ui-hint">You submitted this; another approver decides.</span>
     :!decideHere?<a className="ui-btn" href={k.tab?"/app/"+k.tab:"/app/tasks"}>Review in {k.tab?humanize(k.tab):"its workspace"}</a>
     :decideAllowed?<>
      <input aria-label="Reason for your decision" placeholder="Reason for your decision" value={reason[a.id]??""} onChange={e=>setReason({...reason,[a.id]:e.target.value})}/>
      <div className="ui-tile-actions"><button type="button" className="ui-btn ui-btn-primary" disabled={busy===a.id} onClick={()=>void decide(a,"APPROVED")}>Approve</button>
       <button type="button" className="ui-btn ui-btn-danger" disabled={busy===a.id} onClick={()=>void decide(a,"REJECTED")}>Reject</button></div></>
     :<span className="ui-hint">You can view this, but deciding needs approval rights.</span>}
    </div>
   </li>;})}</ul>}
 </section>;
}
