"use client";
import {usePilotMessages} from "../lib/pilot-messages";
import {useEffect,useMemo,useState} from "react";
import type {ObservanceOccurrence,ObservanceSearchResult,IndustryPack} from "@medsol/contracts";
import {occurrencesCsv} from "../lib/observance-calendar-export";

/** Marketing-moments calendar: searches national days, religious feasts,
 * commercial moments and industry awareness days/weeks/months. Read-only
 * planning evidence; it never creates a schedule, brief or post. */
type Identity={userId:string;organizationId:string;email:string;role:string};
type Result=ObservanceSearchResult&{organizationId:string};
const field={padding:8,border:"1px solid var(--line-2)",borderRadius:6,width:"100%",boxSizing:"border-box" as const};
const button={background:"var(--brand)",color:"white",border:0,borderRadius:7,padding:"9px 12px",cursor:"pointer"};
const ghost={...button,background:"white",color:"var(--brand)",border:"1px solid var(--brand)"};
const CATEGORIES=["NATIONAL","RELIGIOUS","CULTURAL","COMMERCIAL","AWARENESS","PROFESSIONAL"] as const;
const SENSITIVITY_COLOR:Record<string,string>={CELEBRATORY:"var(--ok)",AWARENESS:"#1d4ed8",RESPECTFUL:"#7c3aed",SOMBER:"var(--danger)"};
const iso=(d:Date)=>d.toISOString().slice(0,10);
const addDays=(n:number)=>iso(new Date(Date.now()+n*86400000));
const monthLabel=(s:string)=>new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
const dayLabel=(s:string)=>new Intl.DateTimeFormat("en-GB",{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
function download(name:string,type:string,body:string){
 const url=URL.createObjectURL(new Blob([body],{type}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}

export default function ObservanceCalendarStudio({identity}:{identity:Identity|null}){
 const tr=usePilotMessages();
 const [from,setFrom]=useState(addDays(0)),[to,setTo]=useState(addDays(90));
 const [countries,setCountries]=useState(""),[industries,setIndustries]=useState<string[]>([]);
 const [categories,setCategories]=useState<string[]>([]),[q,setQ]=useState("");
 const [includeGlobal,setIncludeGlobal]=useState(true),[excludeSomber,setExcludeSomber]=useState(false);
 const [packs,setPacks]=useState<IndustryPack[]>([]),[result,setResult]=useState<Result|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  if(!identity)return;
  fetch("/api/marketing/calendar/industry-packs",{cache:"no-store",credentials:"same-origin"})
   .then(r=>r.ok?r.json():Promise.reject()).then((v:{packs:IndustryPack[]})=>setPacks(Array.isArray(v.packs)?v.packs:[])).catch(()=>setPacks([]));
 },[identity]);
 const params=()=>new URLSearchParams({from,to,countries:countries.replace(/\s+/g,"").toUpperCase(),industries:industries.join(","),
  categories:categories.join(","),q:q.trim(),includeGlobal:String(includeGlobal),excludeSomber:String(excludeSomber)});
 async function search(){
  setBusy(true);setError("");
  try{
   const r=await fetch("/api/marketing/calendar/observances?"+params(),{cache:"no-store",credentials:"same-origin"});
   const v=await r.json() as Result&{message?:string|string[]};
   if(!r.ok)throw Error(Array.isArray(v.message)?v.message.join("; "):v.message??tr("Calendar search denied"));
   if(v.organizationId!==identity?.organizationId||v.schedulesCreated!==false||v.externalEffectsAuthorized!==false||!Array.isArray(v.occurrences))
    throw Error(tr("Unexpected calendar response scope"));
   setResult(v);
  }catch(e){setResult(null);setError(e instanceof Error?e.message:tr("Calendar unavailable"));}finally{setBusy(false);}
 }
 async function exportIcs(){
  setError("");
  try{
   const r=await fetch("/api/marketing/calendar/observances/ics?"+params(),{cache:"no-store",credentials:"same-origin"});
   const v=await r.json() as {filename:string;ics:string;organizationId:string;message?:string};
   if(!r.ok||v.organizationId!==identity?.organizationId||typeof v.ics!=="string")throw Error(v.message??tr("Calendar export denied"));
   download(v.filename,"text/calendar",v.ics);
  }catch(e){setError(e instanceof Error?e.message:tr("Calendar export unavailable"));}
 }
 const byMonth=useMemo(()=>{
  const groups=new Map<string,ObservanceOccurrence[]>();
  for(const o of result?.occurrences??[]){const k=o.startDate.slice(0,7);groups.set(k,[...(groups.get(k)??[]),o]);}
  return [...groups.entries()];
 },[result]);
 const toggle=(list:string[],set:(v:string[])=>void,v:string)=>set(list.includes(v)?list.filter(x=>x!==v):[...list,v]);
 if(!identity)return <section style={{padding:12,border:"1px solid var(--line-2)",borderRadius:8}}><h3>{tr("Marketing moments calendar")}</h3><p>{tr("Sign in to search observances.")}</p></section>;
 return <section aria-label={tr("Marketing moments calendar")} style={{padding:12,border:"1px solid var(--line-2)",borderRadius:8}}>
  <h3 style={{marginTop:0}}>{tr("Marketing moments calendar")}</h3>
  <p style={{fontSize:13}}>{tr("Search national days, religious feasts, cultural and commercial moments, and industry awareness days, weeks and months for any market and industry. Lunar feasts are computed and labelled when local moon sighting can move them. Results are planning evidence only: nothing is scheduled, drafted or posted.")}</p>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:8}}>
   <label>{tr("From")}<input type="date" style={field} value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label>{tr("To")}<input type="date" style={field} value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label>{tr("Search")}<input style={field} placeholder={tr("e.g. DNA, breast cancer, eid, black friday")} value={q} maxLength={100} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void search();}}/></label>
   <label>{tr("Countries (ISO codes)")}<input style={field} placeholder={tr("EG, SA, AE, US")} value={countries} onChange={e=>setCountries(e.target.value)}/></label>
  </div>
  <div style={{display:"flex",gap:6,flexWrap:"wrap",margin:"8px 0"}}>
   {[[tr("Next 30 days"),30],[tr("Next quarter"),90],[tr("Next 6 months"),182],[tr("Next 12 months"),365]].map(([label,n])=>
    <button key={label} type="button" style={ghost} onClick={()=>{setFrom(addDays(0));setTo(addDays(n as number));}}>{label}</button>)}
  </div>
  <fieldset style={{border:"1px solid var(--line-2)",borderRadius:6,marginTop:8}}>
   <legend>{tr("Industries")} {industries.length?`(${industries.length})`:tr("(all)")}</legend>
   <div style={{display:"flex",flexWrap:"wrap",gap:"4px 12px",fontSize:12}}>
    {packs.map(p=><label key={p.id}><input type="checkbox" checked={industries.includes(p.id)} onChange={()=>toggle(industries,setIndustries,p.id)}/> {p.label}</label>)}
    {!packs.length&&<span>{tr("Industry packs unavailable")}</span>}
   </div>
  </fieldset>
  <fieldset style={{border:"1px solid var(--line-2)",borderRadius:6,marginTop:8}}>
   <legend>{tr("Types")} {categories.length?`(${categories.length})`:tr("(all)")}</legend>
   <div style={{display:"flex",flexWrap:"wrap",gap:"4px 12px",fontSize:12}}>
    {CATEGORIES.map(c=><label key={c}><input type="checkbox" checked={categories.includes(c)} onChange={()=>toggle(categories,setCategories,c)}/> {c.toLowerCase()}</label>)}
    <label><input type="checkbox" checked={includeGlobal} onChange={e=>setIncludeGlobal(e.target.checked)}/> {tr("include global days when filtering by country")}</label>
    <label><input type="checkbox" checked={excludeSomber} onChange={e=>setExcludeSomber(e.target.checked)}/> {tr("hide remembrance / somber days")}</label>
   </div>
  </fieldset>
  <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}>
   <button type="button" style={button} disabled={busy} onClick={()=>void search()}>{busy?tr("Searching…"):tr("Search marketing moments")}</button>
   <button type="button" style={ghost} disabled={!result?.occurrences.length} onClick={()=>void exportIcs()}>{tr("Export to calendar (.ics)")}</button>
   <button type="button" style={ghost} disabled={!result?.occurrences.length} onClick={()=>result&&download("marketing-moments.csv","text/csv",occurrencesCsv(result.occurrences))}>{tr("Export CSV")}</button>
  </div>
  {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
  {result&&<div style={{marginTop:12}}>
   <p style={{fontSize:13}}><strong>{result.totalMatched}</strong> {tr("moments between")} {result.from} {tr("and")} {result.to}{result.truncated?" "+tr("(showing first")+" "+result.occurrences.length+")":""} {tr("· catalog of")} {result.catalogSize} {tr("observances")}</p>
   {byMonth.map(([month,rows])=><div key={month}>
    <h4 style={{margin:"14px 0 4px",borderBottom:"1px solid var(--line-2)"}}>{monthLabel(month+"-01")}</h4>
    {rows.map(o=><article key={o.observanceId+o.startDate} style={{padding:"6px 0",borderBottom:"1px dashed var(--line-2)",fontSize:13}}>
     <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"baseline"}}>
      <strong style={{minWidth:110}}>{dayLabel(o.startDate)}{o.durationDays>1?" – "+dayLabel(o.endDate):""}</strong>
      <span style={{fontWeight:600}}>{o.name}</span>
      <span style={{fontSize:11,padding:"1px 6px",borderRadius:10,background:"var(--surface-2)"}}>{o.category.toLowerCase()}</span>
      <span style={{fontSize:11,padding:"1px 6px",borderRadius:10,color:"white",background:SENSITIVITY_COLOR[o.sensitivity]??"#475569"}}>{o.sensitivity.toLowerCase()}</span>
      {o.dateCertainty==="ESTIMATED"&&<span style={{fontSize:11,padding:"1px 6px",borderRadius:10,background:"var(--warn-50)"}}>{tr("estimated date")}</span>}
     </div>
     <div style={{color:"var(--muted)",fontSize:12}}>{o.countries==="GLOBAL"?tr("Global"):o.countries.join(", ")} · {o.authority} {tr("· start preparing")} {o.prepStartDate} ({o.leadDays} {tr("days ahead)")}</div>
     <div style={{fontSize:12}}>{o.guidance}{o.certaintyNote?" "+o.certaintyNote:""}{o.note?" "+o.note:""}</div>
     {o.sensitivity!=="SOMBER"&&<a href={"/app/content?plan="+encodeURIComponent(o.observanceId)+"&date="+o.startDate} style={{fontSize:12}}>{tr("Plan content for this moment →")}</a>}
    </article>)}
   </div>)}
   {!result.occurrences.length&&<p>{tr("No moments match these filters.")}</p>}
   {result.undated.length>0&&<div style={{marginTop:12,fontSize:12}}>
    <h4 style={{margin:"8px 0 4px"}}>{tr("Needs an authoritative almanac (date not guessed)")}</h4>
    {result.undated.map(u=><p key={u.observanceId} style={{margin:"2px 0"}}><strong>{u.name}</strong> · {u.reason}</p>)}
   </div>}
  </div>}
 </section>;
}
