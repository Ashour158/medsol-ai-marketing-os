"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useRef,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {approvalKind,formatMoney,relativeTime} from "../../lib/ui-format";

type Approval={id:string;objectType:string;objectId:string;riskLevel:string;title:string|null;brandId:string|null;
 createdAt:string;scopeExpiresAt:string|null;requestedBy:string|null;expired:boolean;canVote:boolean;
 requesterName?:string|null;campaignName?:string|null;brandName?:string|null;amounts?:{amountMinor:number;currency:string}[];
 actingFor:string|null;openLevel:number|null;steps:{name:string;level:number;votes:number;required:number}[]};
type Page={items:Approval[];brands:{id:string;name:string}[];objectTypes:string[];nextCursor:string|null};
type Filters={view:"mine"|"all";objectType:string;brandId:string;risk:string;age:string};
type Outcome={id:string;title:string;result:"APPROVED"|"REJECTED"|"PENDING"|"ERROR";error?:string};

export default function ApprovalsInbox({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [confirmation,setConfirmation]=useState<{ids:string[];decision:"APPROVED"|"REJECTED"}|null>(null);
 const [filters,setFilters]=useState<Filters>({view:"mine",objectType:"",brandId:"",risk:"",age:""});
 const [page,setPage]=useState<Page|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [selected,setSelected]=useState<string[]>([]),[reason,setReason]=useState("");
 const [busy,setBusy]=useState(false),[outcomes,setOutcomes]=useState<Outcome[]>([]),[now,setNow]=useState(Date.now);
 const [noStrategy,setNoStrategy]=useState<Set<string>>(new Set());
 const request=useRef(0);
 const load=useCallback(async(cursor?:string)=>{
  const sequence=++request.current;
  setLoading(true);setError("");
  try{
   const query=new URLSearchParams(Object.entries(filters).filter(([,value])=>value));
   if(cursor)query.set("cursor",cursor);
   const next=await apiJson<Page>("approvals/pending?"+query);
   if(sequence===request.current)setPage(previous=>({...next,items:cursor?[...(previous?.items??[]),...next.items]:next.items}));
  }catch(e){if(sequence===request.current)setError((e as Error).message);}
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
 async function decide(rows:Approval[],decision:"APPROVED"|"REJECTED"){
  const rationale=reason.trim();
  if(!rows.length||rationale.length<3)return;
  setConfirmation(null);setBusy(true);setOutcomes([]);setError("");
  try{
   for(const row of rows){
    let outcome:Outcome;
    try{
     const result=await apiJson<{decision:"APPROVED"|"REJECTED"|"PENDING"}>("approvals/decide",{method:"POST",body:{
      commandId:crypto.randomUUID(),correlationId:crypto.randomUUID(),organizationId:session.organizationId,
      approvalId:row.id,approverUserId:session.userId,decision,rationale}});
     outcome={id:row.id,title:title(row),result:result.decision};
    }catch(e){outcome={id:row.id,title:title(row),result:"ERROR",error:(e as Error).message};}
    setOutcomes(previous=>[...previous,outcome]);
   }
   setSelected([]);await load();
  }finally{setBusy(false);}
 }
 function preview(decision:"APPROVED"|"REJECTED"){
  if(chosen.length===1){void decide(chosen,decision);return;}
  setConfirmation({ids:chosen.map(row=>row.id),decision});
 }
 const confirmed=(page?.items??[]).filter(row=>confirmation?.ids.includes(row.id));
 const resultLabel={APPROVED:tr("Approved."),REJECTED:tr("Rejected and returned to the requester."),PENDING:tr("Vote recorded. Other reviewers must still vote."),ERROR:tr("Decision failed")};
 return <section className="ui-page">
  <header className="ui-page-head">
   <div><h2>{tr("Approvals")}</h2><p className="ui-lead">{tr("Decisions waiting for you. You can never approve something you submitted yourself.")}</p></div>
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
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}
  {outcomes.length>0&&<ul aria-live="polite" className="ui-list">{outcomes.map(outcome=><li key={outcome.id}>
   {outcome.title} · {resultLabel[outcome.result]}{outcome.error&&" · "+outcome.error}</li>)}</ul>}
  {!!page?.items.some(row=>row.canVote)&&<fieldset className="ui-fieldset ui-form-grid" disabled={busy}>
   <legend>{tr("Decide selected approvals")} ({chosen.length})</legend>
   <label>{tr("Reason for your decision")}<input maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label>
   <div className="ui-actions"><button type="button" className="ui-btn ui-btn-primary" disabled={!!confirmation||!chosen.length||reason.trim().length<3} onClick={()=>preview("APPROVED")}>{tr("Approve selected")}</button>
    <button type="button" className="ui-btn ui-btn-danger" disabled={!!confirmation||!chosen.length||reason.trim().length<3} onClick={()=>preview("REJECTED")}>{tr("Reject selected")}</button></div>
  </fieldset>}
  {confirmation&&<fieldset className="ui-fieldset">
   <legend>{tr(confirmation.decision==="APPROVED"?"Confirm selected approvals":"Confirm selected rejections")}</legend>
   <ul>{confirmed.map(row=><li key={row.id}>{title(row)}{row.brandName&&" · "+row.brandName}</li>)}</ul>
   <button type="button" className="ui-btn ui-btn-primary" disabled={confirmed.length!==confirmation.ids.length||confirmed.some(row=>!row.canVote||elapsed(row))||reason.trim().length<3} onClick={()=>void decide(confirmed,confirmation.decision)}>{tr("Confirm")}</button>
   <button type="button" className="ui-btn" onClick={()=>setConfirmation(null)}>{tr("Cancel")}</button>
  </fieldset>}
  {!page&&loading?<div className="ui-skeleton-list" aria-busy="true"><div/><div/><div/></div>:
  !page?.items.length&&!error?<div className="ui-empty"><h3>{tr("You're all caught up")}</h3><p>{tr("Nothing is waiting for a decision.")}</p></div>:
  <ul className="ui-list">{page?.items.map(row=>{const kind=approvalKind(row.objectType),expired=elapsed(row);
   return <li key={row.id} className="ui-list-item">
    <div className="ui-list-main">
     <div className="ui-tile-top"><span className="ui-badge">{tr(kind.label)}</span><span className="ui-badge">{tr("Risk")} {row.riskLevel}</span></div>
     <h4>{title(row)}</h4>
     {row.requesterName&&<p>{tr("Requested by")} {row.requesterName}</p>}
     {row.campaignName&&row.campaignName!==row.title&&<p>{tr("Campaign")} · {row.campaignName}</p>}
     {row.brandName&&<p>{tr("Brand")} · {row.brandName}</p>}
     {!!row.amounts?.length&&<p>{tr("Amount")} · {row.amounts.map(amount=>formatMoney(amount.amountMinor,amount.currency,locale)).join(" · ")}</p>}
     {row.objectType==="Campaign"&&noStrategy.has(row.objectId)&&<p className="ui-hint ui-warn">{tr("No approved strategy plan for this campaign.")} <a href="/app/strategy">{tr("Check the plan")}</a></p>}
     <p className="ui-muted">{tr("Requested")} {relativeTime(row.createdAt,new Date(now),locale)}{row.scopeExpiresAt&&<> · {expired?tr("Expired"):tr("Expires")} {relativeTime(row.scopeExpiresAt,new Date(now),locale)}</>}</p>
     {expired&&row.objectType==="Campaign"&&<p className="ui-hint"><a href="/app/campaigns">{tr("Move the campaign back to Proposed and submit it again.")}</a></p>}
     {row.openLevel!==null&&<p>{tr("Open level")} {row.openLevel}</p>}
     {row.steps.length>0&&<ul>{row.steps.map((step,index)=><li key={index}>{step.name} · {tr("Level")} {step.level} · {step.votes}/{step.required} {tr("votes")}</li>)}</ul>}
     {row.actingFor&&<p className="ui-hint">{tr("Voting as approval cover")}</p>}
    </div>
    <div className="ui-list-side">
     {kind.tab&&<a className="ui-btn" href={"/app/"+kind.tab}>{tr("Open")}</a>}
     {row.requestedBy===session.userId?<span className="ui-hint">{tr("You submitted this; another approver decides.")}</span>:
      row.canVote&&!expired?<label><input type="checkbox" checked={selected.includes(row.id)} disabled={busy||!!confirmation} onChange={e=>setSelected(e.target.checked?[...selected,row.id]:selected.filter(id=>id!==row.id))}/>{tr("Select for decision")}</label>:
      null}
    </div>
   </li>;})}</ul>}
  {page?.nextCursor&&<button type="button" className="ui-btn" disabled={loading||busy} onClick={()=>void load(page.nextCursor!)}>{tr("Load more")}</button>}
 </section>;
}
