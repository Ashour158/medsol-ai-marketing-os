"use client";
import {useEffect,useState} from "react";
import {visibleTabs,type ObservanceOccurrence,type TabLayout} from "@medsol/contracts";
import type {ResolvedSession} from "../../lib/workspace-shell";

/** K1 Home: quick access plus upcoming marketing moments. The AI daily brief (WF42) lands here in K3. */
const iso=(d:Date)=>d.toISOString().slice(0,10);
export default function HomeTab({session,layout}:{session:ResolvedSession;layout:TabLayout}){
 const [moments,setMoments]=useState<ObservanceOccurrence[]|null>(null);
 const [error,setError]=useState("");
 const canCalendar=session.permissions.includes("calendar:view");
 useEffect(()=>{
  if(!canCalendar)return;
  const from=iso(new Date()),to=iso(new Date(Date.now()+21*86400000));
  fetch("/api/marketing/calendar/observances?"+new URLSearchParams({from,to,excludeSomber:"false"}),{cache:"no-store",credentials:"same-origin"})
   .then(async r=>{const v=await r.json();if(!r.ok||v.organizationId!==session.organizationId)throw Error(v.message??"Calendar unavailable");return v;})
   .then(v=>setMoments(Array.isArray(v.occurrences)?v.occurrences.slice(0,8):[]))
   .catch(e=>setError(e instanceof Error?e.message:"Calendar unavailable"));
 },[canCalendar,session.organizationId]);
 const quick=visibleTabs(session.permissions,layout,session.roleKey).filter(t=>t.id!=="home").slice(0,8);
 const hour=new Date().getHours();
 return <>
  <section className="alpha-card">
   <div className="alpha-kicker">{hour<12?"Good morning":hour<18?"Good afternoon":"Good evening"}</div>
   <h2>Welcome, {session.email.split("@")[0]}</h2>
   <p className="alpha-subtle">Your daily AI operating brief appears here once AI drafting is enabled for your organization.</p>
   <div className="alpha-grid" style={{marginTop:12}}>
    {quick.map(t=><a key={t.id} href={t.path} className="alpha-stat" style={{textDecoration:"none",color:"inherit"}}><strong style={{fontSize:"1rem"}}>{t.label}</strong><span>{t.group}</span></a>)}
   </div>
  </section>
  {canCalendar&&<section className="alpha-card" style={{marginTop:16}}>
   <h3>Upcoming marketing moments · next 3 weeks</h3>
   {error&&<p role="alert">{error}</p>}
   {!moments&&!error&&<p role="status" className="alpha-subtle">Loading moments…</p>}
   {moments&&moments.length===0&&<p className="alpha-subtle">No moments in the next three weeks.</p>}
   {moments&&moments.length>0&&<ul className="alpha-status-list">{moments.map(m=><li key={m.observanceId+m.startDate}>
    <span><strong>{m.name}</strong> · {m.countries==="GLOBAL"?"Global":m.countries.slice(0,4).join(", ")+(m.countries.length>4?"…":"")}</span>
    <span className="alpha-subtle">{m.startDate<iso(new Date())?"ongoing until "+m.endDate:m.startDate}{m.dateCertainty==="ESTIMATED"?" (est.)":""}</span></li>)}</ul>}
   <a href="/app/calendar" style={{fontSize:".85rem"}}>Open the marketing calendar</a>
  </section>}
 </>;
}
