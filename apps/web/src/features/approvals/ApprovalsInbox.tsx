"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useRef,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {reviewHint} from "../../lib/loop-access";
import {loopHref} from "../../lib/daily-loop";
import {deadline,byDeadline,loopError} from "../../lib/desk";
import {approvalKind, relativeTime} from "../../lib/ui-format";
import {useMoney} from "../../lib/money";
import {decisionWorkspace,formatDateTime,humanError,riskLabel,summarizeOutcomes,validReason} from "../../lib/approvals-ui";

type Approval={id:string;objectType:string;objectId:string;riskLevel:string;title:string|null;brandId:string|null;
 createdAt:string;scopeExpiresAt:string|null;requestedBy:string|null;expired:boolean;canVote:boolean;canDecideInWorkspace?:boolean;decideIn?:"INBOX"|"WORKSPACE";workspacePath?:string;
 requesterName?:string|null;campaignName?:string|null;brandName?:string|null;amounts?:{amountMinor:number;currency:string}[];
 actingFor:string|null;openLevel:number|null;steps:{name:string;level:number;votes:number;required:number}[]};
type Page={items:Approval[];brands:{id:string;name:string}[];objectTypes:string[];nextCursor:string|null};
type Filters={view:"mine"|"all";objectType:string;brandId:string;risk:string;age:string};
type Outcome={id:string;title:string;result:"APPROVED"|"REJECTED"|"PENDING"|"ERROR";error?:string};

export default function ApprovalsInbox({session}:{session:WorkspaceSession}){
 const money=useMoney();
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [confirmation,setConfirmation]=useState<{ids:string[];decision:"APPROVED"|"REJECTED"}|null>(null);
 const [filters,setFilters]=useState<Filters>({view:"mine",objectType:"",brandId:"",risk:"",age:""});
 const [page,setPage]=useState<Page|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [selected,setSelected]=useState<string[]>([]),[reason,setReason]=useState(""),[itemReasons,setItemReasons]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false),[outcomes,setOutcomes]=useState<Outcome[]>([]),[now,setNow]=useState(Date.now);
 const [noStrategy,setNoStrategy]=useState<Set<string>>(new Set());
 const request=useRef(0),resultsRef=useRef<HTMLElement>(null),errorRef=useRef<HTMLParagraphElement>(null),confirmRef=useRef<HTMLFieldSetElement>(null);
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 useEffect(()=>{if(confirmation)confirmRef.current?.focus();},[confirmation]);
 const load=useCallback(async(cursor?:string)=>{
  const sequence=++request.current;
  setLoading(true);setError("");
  try{
   const query=new URLSearchParams(Object.entries(filters).filter(([,value])=>value));
   if(cursor)query.set("cursor",cursor);
   const next=await apiJson<Page>("approvals/pending?"+query);
   if(sequence===request.current)setPage(previous=>({...next,items:cursor?[...(previous?.items??[]),...next.items]:next.items}));
  }catch(e){if(sequence===request.current)setError(tr(loopError(e)));}
  finally{if(sequence===request.current)setLoading(false);}
 },[filters,session.organizationId,session.userId]);
 useEffect(()=>{setSelected([]);setConfirmation(null);setPage(null);void load();return()=>{request.current++;};},[load]);
 useEffect(()=>{
  let current=true;
  void apiJson<{campaigns:{campaignId:string;strategyApproved:boolean}[]}>("campaigns/portfolio")
   .then(p=>{if(current)setNoStrategy(new Set(p.campaigns.filter(c=>!c.strategyApproved).map(c=>c.campaignId)));}).catch(()=>undefined);
  return()=>{current=false;};
 },[session.organizationId,session.userId]);
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),30000);return()=>window.clearInterval(timer);},[]);
 const elapsed=(row:Approval)=>row.expired||!!row.scopeExpiresAt&&Date.parse(row.scopeExpiresAt)<=now;
 const chosen=(page?.items??[]).filter(row=>selected.includes(row.id)&&row.canVote&&!elapsed(row));
 const title=(row:Approval)=>row.title??tr(approvalKind(row.objectType).label);
 async function decide(rows:Approval[],decision:"APPROVED"|"REJECTED",text=reason){
  const rationale=text.trim();
  if(!rows.length||!validReason(rationale))return;
  setConfirmation(null);setBusy(true);setOutcomes([]);setError("");
  try{
   for(const row of rows){
    let outcome:Outcome;
    try{
     const result=await apiJson<{decision:"APPROVED"|"REJECTED"|"PENDING"}>("approvals/decide",{method:"POST",body:{
      commandId:crypto.randomUUID(),correlationId:crypto.randomUUID(),organizationId:session.organizationId,
      approvalId:row.id,approverUserId:session.userId,decision,rationale}});
     outcome={id:row.id,title:title(row),result:result.decision};
    }catch(e){outcome={id:row.id,title:title(row),result:"ERROR",error:tr(loopError(e))};}
    setOutcomes(previous=>[...previous,outcome]);
   }
   setSelected([]);setItemReasons(previous=>Object.fromEntries(Object.entries(previous).filter(([id])=>!rows.some(row=>row.id===id))));await load();
  }finally{setBusy(false);window.setTimeout(()=>resultsRef.current?.focus(),0);}
 }
 function preview(decision:"APPROVED"|"REJECTED"){
  if(chosen.length===1){void decide(chosen,decision);return;}
  setConfirmation({ids:chosen.map(row=>row.id),decision});
 }
 const confirmed=(page?.items??[]).filter(row=>confirmation?.ids.includes(row.id));
 const summary=summarizeOutcomes(outcomes);
 const resultLabel={APPROVED:tr("Approved."),REJECTED:tr("Rejected and returned to the requester."),PENDING:tr("Vote recorded. Other reviewers must still vote."),ERROR:tr("Decision failed")};
 return <section className="ui-page">
  <header className="ui-page-head">
   <div><h2>{tr("Approvals")}</h2><p className="ui-lead">{tr("Independent decisions (maker ≠ checker).")}</p></div>
   <button type="button" className="ui-btn" disabled={loading||busy} onClick={()=>void load()}>{tr("Refresh")}</button>
  </header>
  <fieldset className="ui-fieldset ui-form-grid" disabled={busy}><legend>{tr("Filter approvals")}</legend>
   <label>{tr("Show")}<select value={filters.view} onChange={e=>setFilters({...filters,view:e.target.value==="mine"?"mine":"all"})}>
    <option value="mine">{tr("Waiting for me")}</option><option value="all">{tr("All pending")}</option>
   </select></label>
   <label>{tr("Object type")}<select value={filters.objectType} onChange={e=>setFilters({...filters,objectType:e.target.value})}>
    <option value="">{tr("All")}</option>{page?.objectTypes.map(type=><option key={type} value={type}>{tr(approvalKind(type).label)}</option>)}
   </select></label>
   <label>{tr("Brand")}<select value={filters.brandId} onChange={e=>setFilters({...filters,brandId:e.target.value})}>
    <option value="">{tr("All")}</option>{page?.brands.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
   </select></label>
   <label>{tr("Risk")}<select value={filters.risk} onChange={e=>setFilters({...filters,risk:e.target.value})}>
    <option value="">{tr("All")}</option>{["R0","R1","R2","R3","R4"].map(risk=><option key={risk}>{risk}</option>)}
   </select></label>
   <label>{tr("Age")}<select value={filters.age} onChange={e=>setFilters({...filters,age:e.target.value})}>
    <option value="">{tr("Any age")}</option>{[["1","At least one day"],["7","At least seven days"],["30","At least 30 days"]].map(([days,label])=><option key={days} value={days}>{tr(label!)}</option>)}
   </select></label>
  </fieldset>
  {error&&<p role="alert" ref={errorRef} tabIndex={-1} className="ui-feedback ui-feedback-error">{error}</p>}
  {outcomes.length>0&&<section ref={resultsRef} tabIndex={-1} role="status" aria-live="polite" className={"ui-feedback "+(summary.allOk?"":"ui-feedback-error")}>
   <h3>{tr("Decision results")}</h3>
   <p>{[summary.APPROVED&&summary.APPROVED+" "+tr("approved"),summary.REJECTED&&summary.REJECTED+" "+tr("rejected"),summary.PENDING&&summary.PENDING+" "+tr("waiting for other reviewers"),summary.ERROR&&summary.ERROR+" "+tr("failed")].filter(Boolean).join(" · ")}</p>
   <ul>{outcomes.map(outcome=><li key={outcome.id}><strong>{outcome.title}</strong> · {resultLabel[outcome.result]}{outcome.error&&" · "+outcome.error}</li>)}</ul>
   {!summary.allOk&&<p className="ui-hint">{tr("Failed items are still in the list. Fix the problem and decide on them again.")}</p>}
  </section>}
  {!!page?.items.some(row=>row.canVote)&&<fieldset className="ui-fieldset ui-form-grid" disabled={busy}>
   <legend>{tr("Decide selected approvals")} ({chosen.length})</legend>
   <p className="ui-hint">{tr("Or decide one item at a time with its own Approve and Reject buttons.")}</p>
   <label>{tr("Reason for your decision")}<input maxLength={2000} value={reason} aria-describedby="approval-reason-hint" onChange={e=>setReason(e.target.value)}/>
    <span id="approval-reason-hint" className="ui-hint">{tr("Required, at least 3 characters. The requester sees this reason.")}</span></label>
   <div className="ui-actions"><button type="button" className="ui-btn ui-btn-primary" disabled={!!confirmation||!chosen.length||reason.trim().length<3} onClick={()=>preview("APPROVED")}>{tr("Approve selected")}</button>
    <button type="button" className="ui-btn ui-btn-danger" disabled={!!confirmation||!chosen.length||reason.trim().length<3} onClick={()=>preview("REJECTED")}>{tr("Reject selected")}</button></div>
  </fieldset>}
  {confirmation&&<fieldset ref={confirmRef} tabIndex={-1} className="ui-fieldset" role="group">
   <legend>{tr(confirmation.decision==="APPROVED"?"Confirm selected approvals":"Confirm selected rejections")}</legend>
   <p>{tr("You are about to decide on these requests with the reason:")} “{reason.trim()}”</p>
   <ul>{confirmed.map(row=><li key={row.id} ref={node=>{if(node&&new URLSearchParams(window.location.search).get("item")===row.id&&!node.dataset.reached){node.dataset.reached="true";node.scrollIntoView?.({block:"center"});}}}>{title(row)}{row.brandName&&" · "+row.brandName}</li>)}</ul>
   <button type="button" className="ui-btn ui-btn-primary" disabled={confirmed.length!==confirmation.ids.length||confirmed.some(row=>!row.canVote||elapsed(row))||reason.trim().length<3} onClick={()=>void decide(confirmed,confirmation.decision)}>{tr("Confirm")}</button>
   <button type="button" className="ui-btn" onClick={()=>setConfirmation(null)}>{tr("Cancel")}</button>
  </fieldset>}
  {!page&&loading?<div className="ui-skeleton-list" aria-busy="true"><div/><div/><div/></div>:
  !page?.items.length&&!error?<div className="ui-empty"><h3>{tr("You're all caught up")}</h3><p>{tr("Nothing is waiting for a decision.")}</p><p>{tr(reviewHint(session.permissions))}</p>
   {filters.view==="mine"&&<button type="button" className="ui-btn" onClick={()=>setFilters({...filters,view:"all"})}>{tr("All pending")}</button>}</div>:
  <ul className="ui-list">{byDeadline(page?.items??[]).map(row=>{const kind=approvalKind(row.objectType),expired=elapsed(row),workspace=decisionWorkspace(row.workspacePath,locale);
   return <li key={row.id} className="ui-list-item" aria-labelledby={"decision-title-"+row.id}>
    <div className="ui-list-main">
     <div className="ui-tile-top"><span className="ui-badge">{tr(kind.label)}</span><span className="ui-badge">{tr("Risk")} {row.riskLevel} · {tr(riskLabel(row.riskLevel))}</span>{expired&&<span className="ui-badge">{tr("Expired")}</span>}</div>
     <h3 id={"decision-title-"+row.id}>{title(row)}</h3>
     {row.requesterName&&<p>{tr("Requested by")} {row.requesterName}</p>}
     {row.campaignName&&row.campaignName!==row.title&&<p>{tr("Campaign")} · {row.campaignName}</p>}
     {row.brandName&&<p>{tr("Brand")} · {row.brandName}</p>}
     {!!row.amounts?.length&&<p>{tr("Amount")} · {row.amounts.map(amount=>money(amount.amountMinor,amount.currency)).join(" · ")}</p>}
     {row.objectType==="Campaign"&&noStrategy.has(row.objectId)&&<p className="ui-hint ui-warn">{tr("No approved strategy plan for this campaign.")} <a href="/app/strategy">{tr("Check the plan")}</a></p>}
     <p className="ui-muted"><span className="ui-badge">{tr(deadline(row.scopeExpiresAt,now))}</span> {tr("Requested")} {relativeTime(row.createdAt,new Date(now),locale)}{row.scopeExpiresAt&&<> · {expired?tr("Expired"):tr("Expires")} <time dateTime={row.scopeExpiresAt} title={formatDateTime(row.scopeExpiresAt,locale)}>{relativeTime(row.scopeExpiresAt,new Date(now),locale)}</time></>}</p>
     {expired&&row.objectType==="Campaign"&&<p className="ui-hint"><a href="/app/campaigns">{tr("Move the campaign back to Proposed and submit it again.")}</a></p>}
     {row.openLevel!==null&&<p>{tr("Open level")} {row.openLevel}</p>}
     {row.steps.length>0&&<ul>{row.steps.map((step,index)=><li key={index}>{step.name} · {tr("Level")} {step.level} · {step.votes}/{step.required} {tr("votes")}</li>)}</ul>}
     {row.actingFor&&<p className="ui-hint">{tr("Voting as approval cover")}</p>}
    </div>
    <div className="ui-list-side">
     {!row.canDecideInWorkspace&&(row.workspacePath||kind.tab)&&<a className="ui-btn" href={row.workspacePath?workspace.href:"/app/"+kind.tab}>{tr("Open")}</a>}
     {row.requestedBy===session.userId?<span className="ui-hint">{tr("You submitted this; another approver decides.")}</span>:
      row.canVote&&!expired?<fieldset className="ui-fieldset" disabled={busy||!!confirmation}>
       <legend>{tr("Your decision")}</legend>
       <label>{tr("Reason for your decision")}<input maxLength={2000} value={itemReasons[row.id]??""} aria-describedby={"approval-reason-hint-"+row.id}
        onChange={e=>{const value=e.target.value;setItemReasons(previous=>({...previous,[row.id]:value}));}}/>
        <span id={"approval-reason-hint-"+row.id} className="ui-hint">{tr("Required, at least 3 characters. The requester sees this reason.")}</span></label>
       <div className="ui-actions">
        <button type="button" className="ui-btn ui-btn-primary" disabled={!validReason(itemReasons[row.id])} onClick={()=>void decide([row],"APPROVED",itemReasons[row.id]??"")}>{tr("Approve")}</button>
        <button type="button" className="ui-btn ui-btn-danger" disabled={!validReason(itemReasons[row.id])} onClick={()=>void decide([row],"REJECTED",itemReasons[row.id]??"")}>{tr("Reject")}</button>
       </div>
       <label><input type="checkbox" checked={selected.includes(row.id)} onChange={e=>setSelected(e.target.checked?[...selected,row.id]:selected.filter(id=>id!==row.id))}/>{tr("Select for decision")}</label>
      </fieldset>:
      row.canDecideInWorkspace&&!expired?<>
       <a className="ui-btn ui-btn-primary" href={row.objectType==="Governed:CopyVariant"?loopHref("content","",row.objectId):workspace.href}>{tr("Decide in")} {workspace.label}</a>
       <span className="ui-hint">{tr("This decision also updates the item, so it is made in its workspace.")}</span>
      </>:
      null}
    </div>
   </li>;})}</ul>}
  {page?.nextCursor&&<button type="button" className="ui-btn" disabled={loading||busy} onClick={()=>void load(page.nextCursor!)}>{tr("Load more")}</button>}
 </section>;
}
