"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useEffect,useState} from "react";
import {visibleTabs,type ObservanceOccurrence,type TabLayout} from "@medsol/contracts";
import {safeAppLink} from "../../lib/notifications-reports";
import type {ResolvedSession} from "../../lib/workspace-shell";

/** K1 Home: quick access plus upcoming marketing moments. The AI daily brief (WF42) lands here in K3. */
const iso=(d:Date)=>d.toISOString().slice(0,10);
export default function HomeTab({session,layout}:{session:ResolvedSession;layout:TabLayout}){
 const tr=usePilotMessages();
 const [moments,setMoments]=useState<ObservanceOccurrence[]|null>(null);
 const [error,setError]=useState("");
 type Brief={organizationId:string;headline:string;date:string;sections:{id:string;title:string;count:number;items:{label:string;detail:string;link:string|null;severity:string}[]}[]};
 const [brief,setBrief]=useState<Brief|null>(null),[briefError,setBriefError]=useState("");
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
   .then(v=>setMoments(Array.isArray(v.occurrences)?v.occurrences.slice(0,8):[]))
   .catch(e=>setError(e instanceof Error?e.message:tr("Calendar unavailable")));
 },[canCalendar,session.organizationId]);
 const visible=visibleTabs(session.permissions,layout,session.roleKey,session.brandScoped===true);
 const quick=visible.filter(t=>t.id!=="home").slice(0,8);
 const can=(id:string)=>visible.some(t=>t.id===id);
 // First-run journey: company setup, then the team, then the first campaign. Only steps this user can open are shown.
 const steps=[
  {id:"company",title:tr("Set up your company"),detail:tr("Describe what you do, who you serve and what you must never say. Agents use the approved version."),action:tr("Open Company setup")},
  {id:"users",title:tr("Invite your team"),detail:tr("Add the people who write, review and approve. Nobody can approve their own work."),action:tr("Open Users & roles")},
  {id:"campaigns",title:tr("Start your first campaign"),detail:tr("Pick an objective and audience; drafts go to review before anything is published."),action:tr("Open Campaigns")},
 ].filter(x=>can(x.id));
 const briefEmpty=brief!==null&&brief.sections.every(x=>x.count===0);
 const hour=new Date().getHours();
 return <>
  <section className="alpha-card">
   <div className="alpha-kicker">{hour<12?tr("Good morning"):hour<18?tr("Good afternoon"):tr("Good evening")}</div>
   <h2>{tr("Welcome,")} {session.email.split("@")[0]}</h2>
   <p style={{fontWeight:600,margin:"6px 0"}}>{brief?brief.headline:briefError?"":tr("Preparing your daily brief…")}</p>
   {briefError&&<p role="alert" className="alpha-subtle">{briefError}</p>}
   {brief&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:12,margin:"10px 0"}}>
    {brief.sections.filter(s=>s.count>0).map(s=><div key={s.id} className="alpha-stage">
     <strong>{s.title} <span className="alpha-pill">{s.count}</span></strong>
     <ul style={{listStyle:tr("none"),padding:0,margin:"6px 0 0",fontSize:".82rem"}}>{s.items.map((i,n)=>{const href=safeAppLink(i.link);return <li key={n} style={{padding:"3px 0"}}>
      {href?<a href={href}>{i.label}</a>:<span>{i.label}</span>} <span className="alpha-subtle">{i.detail}</span></li>;})}</ul>
    </div>)}
   </div>}
   {briefEmpty&&<p className="alpha-subtle">{tr("Nothing needs your attention today. New approvals, tasks and alerts will appear here.")}</p>}
   <h3 style={{marginTop:16}}>{tr("Your workspaces")}</h3>
   <div className="alpha-grid">
    {quick.map(t=><a key={t.id} href={t.path} className="alpha-stat" style={{textDecoration:tr("none"),color:"inherit"}}><strong style={{fontSize:"1rem"}}>{t.label}</strong><span>{t.group}</span></a>)}
   </div>
  </section>
  {steps.length>0&&<section className="alpha-card" aria-labelledby="home-getting-started">
   <h3 id="home-getting-started">{tr("Getting started")}</h3>
   <p className="alpha-subtle">{tr("New to MedSol? Follow these steps in order. You can come back to any of them later.")}</p>
   <ol className="ui-steps">{steps.map(x=><li key={x.id}><div><strong>{x.title}</strong><p>{x.detail}</p>
    <a className="ui-btn" href={"/app/"+x.id}>{x.action}</a></div></li>)}</ol>
  </section>}
  {canCalendar&&<section className="alpha-card" style={{marginTop:16}}>
   <h3>{tr("Upcoming marketing moments · next 3 weeks")}</h3>
   {error&&<p role="alert">{error}</p>}
   {!moments&&!error&&<p role="status" className="alpha-subtle">{tr("Loading moments…")}</p>}
   {moments&&moments.length===0&&<p className="alpha-subtle">{tr("No moments in the next three weeks.")} {tr("Add your own dates in the marketing calendar.")}</p>}
   {moments&&moments.length>0&&<ul className="alpha-status-list">{moments.map(m=><li key={m.observanceId+m.startDate}>
    <span><strong>{m.name}</strong> · {m.countries==="GLOBAL"?tr("Global"):m.countries.slice(0,4).join(", ")+(m.countries.length>4?"…":"")}</span>
    <span className="alpha-subtle">{m.startDate<iso(new Date())?"ongoing until "+m.endDate:m.startDate}{m.dateCertainty==="ESTIMATED"?" (est.)":""}</span></li>)}</ul>}
   <a href="/app/calendar" style={{fontSize:".85rem"}}>{tr("Open the marketing calendar")}</a>
  </section>}
 </>;
}
