"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useEffect,useState,type CSSProperties} from "react";
import {legacyRoleTemplate,visibleTabs,type ObservanceOccurrence,type TabLayout} from "@medsol/contracts";
import {safeAppLink} from "../../lib/notifications-reports";
import type {ResolvedSession} from "../../lib/workspace-shell";
import {loopError} from "../../lib/desk";
import CreatorDesk from "./creator-desk";
import ApprovalsInbox from "../../features/approvals/ApprovalsInbox";
import {briefCopy} from "../../lib/brief-copy";
import Priorities from "./priorities";
import RevenueBriefCard from "../../features/growth/RevenueBriefCard";
import SetupChecklist from "../../features/setup/SetupChecklist";
import MyTargets from "../../features/planning/MyTargets";
import {homeFlow} from "../../lib/workspace-experience";
import {workspaceSectionHref} from "../../lib/workspace-hubs";

const iso=(d:Date)=>d.toISOString().slice(0,10);

export default function HomeTab({session,layout}:{session:ResolvedSession;layout:TabLayout}){
 const tr=usePilotMessages(),ar=usePilotLanguage()==="ar";
 const [moments,setMoments]=useState<ObservanceOccurrence[]|null>(null);
 const [error,setError]=useState("");
 type Brief={organizationId:string;headline:string;date:string;sections:{id:string;title:string;count:number;items:{label:string;detail:string;link:string|null;severity:string}[]}[]};
 const [brief,setBrief]=useState<Brief|null>(null),[briefError,setBriefError]=useState("");
 const [priorityFilter,setPriorityFilter]=useState("all");

 useEffect(()=>{
  fetch("/api/marketing/brief/daily",{cache:"no-store",credentials:"same-origin"})
   .then(async r=>{const v=await r.json();if(!r.ok||v.organizationId!==session.organizationId)throw Error(v.message??"Brief unavailable");return v as Brief;})
   .then(setBrief).catch(e=>setBriefError(tr(loopError(e))));
 },[session.organizationId]);

 const creator=session.roleKey==="content-creator",reviewer=session.roleKey==="claims-reviewer";
 const manager=session.roleKey==="marketing-manager"||session.roleKey==="marketing-director";
 const canCalendar=!creator&&!reviewer&&!manager&&session.permissions.includes("calendar:manage");
 useEffect(()=>{
  if(!canCalendar)return;
  const from=iso(new Date()),to=iso(new Date(Date.now()+21*86400000));
  fetch("/api/marketing/calendar/observances?"+new URLSearchParams({from,to,excludeSomber:"false"}),{cache:"no-store",credentials:"same-origin"})
   .then(async r=>{const v=await r.json();if(!r.ok||v.organizationId!==session.organizationId)throw Error(v.message??"Calendar unavailable");return v;})
   .then(v=>setMoments(Array.isArray(v.occurrences)?v.occurrences.slice(0,6):[]))
   .catch(e=>setError(tr(loopError(e))));
 },[canCalendar,session.organizationId]);

 const visible=visibleTabs(session.permissions,layout,session.roleKey,session.brandScoped===true);
 const visibleIds=new Set(visible.map(t=>t.id));
 const flow=homeFlow(session.roleKey??legacyRoleTemplate(session.role).key,visible);
 const activeSections=brief?brief.sections.filter(s=>!["moments-this-week","prep-opening"].includes(s.id)).map(s=>({...s,items:s.items.filter(i=>priorityHref(i.link))})).map(s=>({...s,count:s.items.length})).filter(s=>s.count>0):[];
 const shownSections=priorityFilter==="all"?activeSections:activeSections.filter(s=>s.id===priorityFilter);
 const totalAttention=activeSections.reduce((sum,s)=>sum+s.count,0);
 function priorityHref(link:string|null){
  const href=safeAppLink(link);
  if(!href)return null;
  const tab=visible.find(t=>t.path===href.split(/[?#]/,1)[0]);
  if(!tab)return null;
  return href;
 }
 const hour=new Date().getHours();
 const greeting=hour<12?tr("Good morning"):hour<18?tr("Good afternoon"):tr("Good evening");
 const firstName=session.email.split("@")[0]??"";

 return <div className="ui-page">
  <SetupChecklist session={session}/>
  <MyTargets session={session}/>
  {creator&&visibleIds.has("content")&&session.permissions.includes("creative:view")&&<CreatorDesk session={session}/>}
  {reviewer&&visibleIds.has("approvals")&&<ApprovalsInbox session={session}/>}
  {manager&&<Priorities session={session} visible={visibleIds}/>}
  <section className="sanc-hero ws-desk-hero">
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",gap:16,flexWrap:"wrap"}}>
    <div>
     <div className="alpha-kicker">{greeting}, {firstName}</div>
     <h2 className="sanc-display">{tr(flow.title)}</h2>
     <p className="ui-lead">{tr(flow.description)}</p>
     {briefError&&<p role="alert" className="alpha-subtle" style={{marginBlockStart:8}}>{briefError} <button className="ui-btn" onClick={()=>window.location.reload()}>{tr("Try again")}</button></p>}
    </div>
    {flow.actions[0]&&<a className="ui-btn ui-btn-primary" href={workspaceSectionHref(flow.actions[0].id)}>
     {ar?flow.actions[0].labelAr:flow.actions[0].label}
    </a>}
   </div>
   <div className="ws-desk-actions" aria-label={tr("Your next actions")}>
    {flow.actions.slice(1).map(tab=><a key={tab.id} className="ui-btn" href={workspaceSectionHref(tab.id)}>{ar?tab.labelAr:tab.label}</a>)}
   </div>
   <div className="sanc-kpi-grid" style={{marginBlockStart:18}}>
    {!creator&&!reviewer&&!manager&&visibleIds.has("inbox")&&<a href="/app/inbox" className="sanc-kpi">
     <span className="sanc-kpi-label">{tr("Needs attention")}</span>
     <span className="sanc-kpi-value">{brief?totalAttention:"—"}</span>
    </a>}
    {canCalendar&&<a href="/app/calendar" className="sanc-kpi" style={{textDecoration:"none","--kpi-accent":"var(--tone-ochre)"} as CSSProperties}>
     <span className="sanc-kpi-label">{tr("Upcoming moments")}</span>
     <span className="sanc-kpi-value">{moments?moments.length:"—"}</span>
     <span className="sanc-kpi-sub">{tr("Next 3 weeks")}</span>
    </a>}
   </div>
  </section>

  <div className="sanc-split">
   <section className="alpha-card" style={{margin:0}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:12,flexWrap:"wrap"}}>
     <h3 style={{margin:0}}>{tr("Today's priorities")}</h3>
     {activeSections.length>0&&<span className="sanc-step-tag sanc-pill-coral">{totalAttention}</span>}
    </div>
    {activeSections.length>1&&<div className="ui-chips" style={{marginBlockEnd:10}}>
     <button type="button" className={"ui-chip"+(priorityFilter==="all"?" ui-chip-on":"")} onClick={()=>setPriorityFilter("all")}>{tr("All")}</button>
     {activeSections.map(s=><button key={s.id} type="button" className={"ui-chip"+(priorityFilter===s.id?" ui-chip-on":"")} onClick={()=>setPriorityFilter(s.id)}><bdi>{briefCopy(s.title,tr)}</bdi> <span className="ui-count">{s.count}</span></button>)}
    </div>}
    {!brief&&!briefError&&<p role="status">{tr("Preparing your daily brief…")}</p>}
    {shownSections.length>0?<div style={{display:"grid",gap:10}}>
     {shownSections.map(s=><div key={s.id} className="alpha-stage" style={{borderBlockStartColor:"var(--tone-coral)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
       <strong><bdi>{briefCopy(s.title,tr)}</bdi></strong>
       <span className="sanc-step-tag sanc-pill-coral">{s.count}</span>
      </div>
      <ul style={{listStyle:"none",padding:0,margin:"8px 0 0",display:"grid",gap:5,fontSize:".84rem"}}>
       {s.items.slice(0,5).map((i,n)=>{const href=priorityHref(i.link);return <li key={n} style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
        {href?<a href={href} style={{fontWeight:600}}><bdi>{briefCopy(i.label,tr)}</bdi></a>:<span><bdi>{briefCopy(i.label,tr)}</bdi></span>}
        <span className="alpha-subtle"><bdi>{briefCopy(i.detail,tr)}</bdi></span>
       </li>;})}
      </ul>
     </div>)}
    </div>:brief&&<p className="alpha-subtle" style={{margin:0}}>{tr("Your brief is clear. Choose a workspace available to you above to continue.")}</p>}
   </section>

   {canCalendar&&<section className="alpha-card" style={{margin:0}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:12}}>
     <h3 style={{margin:0}}>{tr("Upcoming moments")}</h3>
     <a href="/app/calendar" style={{fontSize:".82rem",fontWeight:600}}>{tr("Calendar")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>
    </div>
    {error&&<p role="alert">{error}</p>}
    {!moments&&!error&&<p role="status" className="alpha-subtle">{tr("Loading…")}</p>}
    {moments&&moments.length===0&&<p className="alpha-subtle">{tr("None in the next 3 weeks.")}</p>}
    {moments&&moments.length>0&&<ul className="alpha-status-list">{moments.map(m=><li key={m.observanceId+m.startDate}>
     <span><strong>{m.name}</strong><br/><small className="alpha-subtle">{m.countries==="GLOBAL"?tr("Global"):m.countries.slice(0,4).join(", ")}</small></span>
     <span className="sanc-step-tag sanc-pill-ochre" style={{alignSelf:"center"}}>{m.startDate<iso(new Date())?m.endDate:m.startDate}</span>
    </li>)}</ul>}
   </section>}
  </div>
  {!creator&&!reviewer&&!manager&&(visibleIds.has("growth")||visibleIds.has("cmo"))&&<RevenueBriefCard session={session}/>}
 </div>;
}
