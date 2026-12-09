"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useEffect,useState,type CSSProperties} from "react";
import {visibleTabs,type ObservanceOccurrence,type TabLayout} from "@medsol/contracts";
import {safeAppLink} from "../../lib/notifications-reports";
import type {ResolvedSession} from "../../lib/workspace-shell";
import RevenueBriefCard from "../../features/growth/RevenueBriefCard";
import SetupChecklist from "../../features/setup/SetupChecklist";
import {LIFECYCLE_STEPS,groupTabsByJourney,journeyForTab,subGroupsForJourney} from "../../lib/workspace-journey";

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

 const visible=visibleTabs(session.permissions,layout,session.roleKey,session.brandScoped===true);
 const visibleIds=new Set(visible.map(t=>t.id));
 const lifecycle=LIFECYCLE_STEPS.filter(s=>visibleIds.has(s.id));
 const areas=groupTabsByJourney(visible.map(t=>({...t,pinned:false})));
 const quick=visible.filter(t=>t.id!=="home").slice(0,6);
 const activeSections=brief?brief.sections.filter(s=>s.count>0):[];
 const shownSections=priorityFilter==="all"?activeSections:activeSections.filter(s=>s.id===priorityFilter);
 const totalAttention=activeSections.reduce((sum,s)=>sum+s.count,0);
 const hour=new Date().getHours();
 const greeting=hour<12?tr("Good morning"):hour<18?tr("Good afternoon"):tr("Good evening");
 const firstName=session.email.split("@")[0]??"";

 return <div className="ui-page">
  <SetupChecklist session={session}/>
  <section className="sanc-hero">
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",gap:16,flexWrap:"wrap"}}>
    <div>
     <div className="alpha-kicker">{greeting}</div>
     <h2 className="sanc-display">{tr("Welcome,")} {firstName}</h2>
     <p className="ui-lead">{brief?brief.headline:briefError?"":tr("Preparing your daily brief…")}</p>
     {briefError&&<p role="alert" className="alpha-subtle" style={{marginBlockStart:8}}>{briefError}</p>}
    </div>
    <div className="ui-actions">
     {visibleIds.has("dashboards")&&<a href="/app/dashboards" className="ui-btn ui-btn-primary">{tr("Dashboards")}</a>}
     {visibleIds.has("approvals")&&<a href="/app/approvals" className="ui-btn">{tr("Approvals")}</a>}
    </div>
   </div>

   <div className="sanc-kpi-grid" style={{marginBlockStart:18}}>
    <a href={visibleIds.has("approvals")?"/app/approvals":"/app/inbox"} className="sanc-kpi" style={{textDecoration:"none","--kpi-accent":"var(--tone-coral)"} as CSSProperties}>
     <span className="sanc-kpi-label">{tr("Needs attention")}</span>
     <span className="sanc-kpi-value">{brief?totalAttention:"—"}</span>
     <span className="sanc-kpi-sub">{activeSections.length?`${activeSections.length} ${tr("active queues")}`:tr("All clear")}</span>
    </a>
    <a href={visibleIds.has("campaigns")?"/app/campaigns":"/app/home"} className="sanc-kpi" style={{textDecoration:"none","--kpi-accent":"var(--tone-emerald)"} as CSSProperties}>
     <span className="sanc-kpi-label">{tr("Your workspaces")}</span>
     <span className="sanc-kpi-value">{visible.length}</span>
     <span className="sanc-kpi-sub">{session.brandScoped?tr("Brand-scoped access"):tr("6 business areas")}</span>
    </a>
    {canCalendar&&<a href="/app/calendar" className="sanc-kpi" style={{textDecoration:"none","--kpi-accent":"var(--tone-ochre)"} as CSSProperties}>
     <span className="sanc-kpi-label">{tr("Upcoming moments")}</span>
     <span className="sanc-kpi-value">{moments?moments.length:"—"}</span>
     <span className="sanc-kpi-sub">{tr("Next 3 weeks")}</span>
    </a>}
   </div>
  </section>

  {lifecycle.length>0&&<section className="alpha-card" aria-labelledby="home-lifecycle">
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBlockEnd:12,flexWrap:"wrap"}}>
    <h3 id="home-lifecycle" style={{margin:0}}>{tr("Marketing workflow")}</h3>
    <span className="sanc-step-tag sanc-pill-emerald">{lifecycle.length} {tr("steps")}</span>
   </div>
   <ol className="sanc-stepper">
    {lifecycle.map(s=><li key={s.id}>
     <a href={"/app/"+s.id} className="sanc-step-card">
      <span className={"sanc-step-num sanc-pill-"+s.tone}>{s.step}</span>
      <span className="sanc-step-title">{ar?s.labelAr:s.label}</span>
     </a>
    </li>)}
   </ol>
  </section>}

  <RevenueBriefCard session={session}/>

  <section className="alpha-card" aria-labelledby="home-areas">
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBlockEnd:6,flexWrap:"wrap"}}>
    <h3 id="home-areas" style={{margin:0}}>{tr("Your areas")}</h3>
    <span className="sanc-step-tag sanc-pill-emerald">{areas.length}</span>
   </div>
   <p className="alpha-subtle" style={{marginBlockStart:0}}>{tr("Everything is organized in six areas. Follow the workflow above, or open an area directly.")}</p>
   <div className="sanc-area-grid">
    {areas.map(area=>{const subs=subGroupsForJourney(area);return <article key={area.id} className="sanc-area-card" data-tone={area.tone}>
     <header><span className={"sanc-step-num sanc-pill-"+area.tone}>{area.step}</span><h4>{ar?area.labelAr:area.label}</h4><span className="alpha-subtle">{area.tabs.length} {tr("pages")}</span></header>
     {(subs.length?subs:[{id:"all",label:"",labelAr:"",tabs:area.tabs}]).map(sg=><div key={sg.id} className="sanc-area-sub">
      {sg.label&&<div className="sanc-subgroup-label">{ar?sg.labelAr:sg.label}</div>}
      <ul>{sg.tabs.map(t=><li key={t.id}><a href={t.path}>{ar?t.labelAr:t.label}</a></li>)}</ul>
     </div>)}
    </article>;})}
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
     {activeSections.map(s=><button key={s.id} type="button" className={"ui-chip"+(priorityFilter===s.id?" ui-chip-on":"")} onClick={()=>setPriorityFilter(s.id)}>{s.title} <span className="ui-count">{s.count}</span></button>)}
    </div>}
    {shownSections.length>0?<div style={{display:"grid",gap:10}}>
     {shownSections.map(s=><div key={s.id} className="alpha-stage" style={{borderBlockStartColor:"var(--tone-coral)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
       <strong>{s.title}</strong>
       <span className="sanc-step-tag sanc-pill-coral">{s.count}</span>
      </div>
      <ul style={{listStyle:"none",padding:0,margin:"8px 0 0",display:"grid",gap:5,fontSize:".84rem"}}>
       {s.items.slice(0,5).map((i,n)=>{const href=safeAppLink(i.link);return <li key={n} style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
        {href?<a href={href} style={{fontWeight:600}}>{i.label}</a>:<span>{i.label}</span>}
        <span className="alpha-subtle">{i.detail}</span>
       </li>;})}
      </ul>
     </div>)}
    </div>:<p className="alpha-subtle" style={{margin:0}}>{tr("All caught up.")}</p>}

    <div style={{marginBlockStart:16}}>
     <h4 style={{margin:"0 0 8px",fontSize:".84rem",color:"var(--muted)",textTransform:"uppercase",letterSpacing:".06em"}}>{tr("Quick jump")}</h4>
     <div className="alpha-grid">
      {quick.map(t=>{const j=journeyForTab(t.id);return <a key={t.id} href={t.path} className="alpha-stat" style={{textDecoration:"none"}}>
       <strong style={{fontSize:".95rem"}}>{ar?t.labelAr:t.label}</strong>
       <span style={{display:"inline-flex",alignItems:"center",gap:6}}><span className={"sanc-journey-dot sanc-tone-"+j.tone} aria-hidden="true"/>{ar?j.labelAr:j.label}</span>
      </a>;})}
     </div>
    </div>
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
 </div>;
}
