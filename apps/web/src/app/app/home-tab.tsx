"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useEffect,useMemo,useState} from "react";
import {visibleTabs,type ObservanceOccurrence,type TabLayout} from "@medsol/contracts";
import {safeAppLink} from "../../lib/notifications-reports";
import type {ResolvedSession} from "../../lib/workspace-shell";
import RevenueBriefCard from "../../features/growth/RevenueBriefCard";
import {homeFlow,workspaceRole} from "../../lib/workspace-experience";
import {workspaceSectionHref} from "../../lib/workspace-hubs";
import HomeQueueCards from "./home-queue-cards";
import {visibleHomeQueues} from "../../lib/workspace-queues";
import CampaignJourney from "./campaign-journey";

const iso=(d:Date)=>d.toISOString().slice(0,10);

export default function HomeTab({session,layout,pinnedSections}:{session:ResolvedSession;layout:TabLayout;pinnedSections:readonly string[]}){
 const tr=usePilotMessages(),ar=usePilotLanguage()==="ar";
 const [moments,setMoments]=useState<ObservanceOccurrence[]|null>(null);
 const [error,setError]=useState("");
 type Brief={organizationId:string;headline:string;date:string;sections:{id:string;title:string;count:number;items:{label:string;detail:string;link:string|null;severity:string}[]}[]};
 const [brief,setBrief]=useState<Brief|null>(null),[briefError,setBriefError]=useState("");
 const [priorityFilter,setPriorityFilter]=useState("all");

 useEffect(()=>{
  fetch("/api/marketing/brief/daily",{cache:"no-store",credentials:"same-origin"})
   .then(async r=>{const v=await r.json();if(!r.ok||v.organizationId!==session.organizationId)throw Error(v.message??"Brief unavailable");return v as Brief;})
   .then(setBrief).catch(e=>setBriefError(e instanceof Error?e.message:tr("Brief unavailable")));
 },[session.organizationId]);

 const canCalendar=session.permissions.includes("calendar:view");
 useEffect(()=>{
  if(!canCalendar)return;
  const from=iso(new Date()),to=iso(new Date(Date.now()+21*86400000));
  fetch("/api/marketing/calendar/observances?"+new URLSearchParams({from,to,excludeSomber:"false"}),{cache:"no-store",credentials:"same-origin"})
   .then(async r=>{const v=await r.json();if(!r.ok||v.organizationId!==session.organizationId)throw Error(v.message??"Calendar unavailable");return v;})
   .then(v=>setMoments(Array.isArray(v.occurrences)?v.occurrences.slice(0,6):[]))
   .catch(e=>setError(e instanceof Error?e.message:tr("Calendar unavailable")));
 },[canCalendar,session.organizationId]);

 const visible=useMemo(()=>visibleTabs(session.permissions,layout,session.roleKey,session.brandScoped===true),[session,layout]);
 const visibleIds=useMemo(()=>new Set(visible.map(tab=>tab.id)),[visible]);
 const role=workspaceRole(session);
 const flow=homeFlow(role.key);
 const queue=useMemo(()=>visibleHomeQueues(role.workspace.queue,visibleIds),[role,visibleIds]);
 const activeSections=brief?brief.sections.filter(s=>s.count>0):[];
 const shownSections=priorityFilter==="all"?activeSections:activeSections.filter(s=>s.id===priorityFilter);
 const pins=pinnedSections.flatMap(id=>visible.find(tab=>tab.id===id)??[]);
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
  <section className="sanc-hero ws-desk-hero">
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",gap:16,flexWrap:"wrap"}}>
    <div>
     <div className="alpha-kicker">{greeting}, {firstName}</div>
     <h2 className="sanc-display">{tr(flow.title)}</h2>
     <p className="ui-lead">{tr(flow.description)}</p>
     {briefError&&<p role="alert" className="alpha-subtle" style={{marginBlockStart:8}}>{briefError}</p>}
    </div>
   </div>
   <HomeQueueCards ids={queue} session={session} briefSections={brief?.sections??null} briefFailed={!!briefError}/>
   {pins.length>0&&<nav className="ws-desk-actions" aria-label={ar?"الأقسام المثبتة":"Pinned sections"}>
    {pins.map(tab=><a className="ui-btn" key={tab.id} href={workspaceSectionHref(tab.id)}>{ar?tab.labelAr:tab.label}</a>)}
   </nav>}
  </section>

  <div className="sanc-split">
   <section className="alpha-card" style={{margin:0}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:12,flexWrap:"wrap"}}>
     <h3 style={{margin:0}}>{tr("Today's priorities")}</h3>
     {activeSections.length>0&&<span className="sanc-step-tag sanc-pill-coral">{activeSections.reduce((total,section)=>total+section.count,0)}</span>}
    </div>
    {activeSections.length>1&&<div className="ui-chips" style={{marginBlockEnd:10}}>
     <button type="button" className={"ui-chip"+(priorityFilter==="all"?" ui-chip-on":"")} onClick={()=>setPriorityFilter("all")}>{tr("All")}</button>
     {activeSections.map(s=><button key={s.id} type="button" className={"ui-chip"+(priorityFilter===s.id?" ui-chip-on":"")} onClick={()=>setPriorityFilter(s.id)}>{s.title} <span className="ui-count">{s.count}</span></button>)}
    </div>}
    {!brief&&!briefError&&<p role="status">{tr("Preparing your daily brief…")}</p>}
    {shownSections.length>0?<div style={{display:"grid",gap:10}}>
     {shownSections.map(s=><div key={s.id} className="alpha-stage" style={{borderBlockStartColor:"var(--tone-coral)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
       <strong>{s.title}</strong>
       <span className="sanc-step-tag sanc-pill-coral">{s.count}</span>
      </div>
      <ul style={{listStyle:"none",padding:0,margin:"8px 0 0",display:"grid",gap:5,fontSize:".84rem"}}>
       {s.items.slice(0,5).map((i,n)=>{const href=priorityHref(i.link);return <li key={n} style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
        {href?<a href={href} style={{fontWeight:600}}>{i.label}</a>:<span>{i.label}</span>}
        <span className="alpha-subtle">{i.detail}</span>
       </li>;})}
      </ul>
     </div>)}
    </div>:brief&&<p className="alpha-subtle" style={{margin:0}}>{tr("All caught up.")}</p>}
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
  {visibleIds.has("campaigns")&&<CampaignJourney session={session}/>}

  {(visibleIds.has("growth")||visibleIds.has("cmo"))&&<RevenueBriefCard session={session}/>}
 </div>;
}
