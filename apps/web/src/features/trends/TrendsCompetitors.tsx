"use client";
import TrendBaselines from "./TrendBaselines";
import TrendReviewQueue from "./TrendReviewQueue";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {friendlyError,statusLabel} from "../../lib/k6";

/** E44 trend radar, WF77 competitor benchmark, WF47 fast lane to a reviewed draft. Recorded observations only. */
type Card={subject:string;velocityPct:number;status:string;relevance:number|null;relevanceTerms:string[];safetyFlags:string[];actBy:string|null;sources:string[];observations:number};
type Bench={own:{name:string;metrics:Record<string,number>}|null;competitors:{competitor:string;observedAt:string;metrics:Record<string,number>;source:string;gaps:string[];responseIdeas:string[]}[];note:string;knownCompetitors:string[]};
const METRIC_LABELS:Record<string,string>={mentions:"Mentions",engagement:"Engagement",searchInterest:"Search interest",postsPerWeek:"Posts per week",avgEngagementRate:"Engagement rate %",
 followers:"Followers",activeAds:"Active ads",shareOfVoicePct:"Share of voice %",priceIndex:"Price index"};
export default function TrendsCompetitors({session}:{session:WorkspaceSession}){
 const [cards,setCards]=useState<Card[]|null>(null),[note,setNote]=useState(""),[bench,setBench]=useState<Bench|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [trendDraft,setTrendDraft]=useState<{id:string;title:string;version:number}|null>(null);
 const [obs,setObs]=useState({kind:"TREND",subject:"",sourceLabel:"Manual",observedAt:new Date().toISOString().slice(0,10),metric:"mentions",value:"",notes:""});
 const load=useCallback(async()=>{setError("");try{const [t,c]=await Promise.all([apiJson<{cards:Card[];note:string}>("trends"),apiJson<Bench>("competitors")]);
  setCards(t.cards);setNote(t.note);setBench(c);}catch(e){setError(friendlyError(e));setCards([]);}},[]);
 useEffect(()=>{void load();},[load]);
 async function act(fn:()=>Promise<unknown>,ok:string){setBusy(true);setError("");setMessage("");try{await fn();setMessage(ok);await load();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 const metrics=obs.kind==="TREND"?["mentions","engagement","searchInterest"]:["postsPerWeek","avgEngagementRate","followers","activeAds","shareOfVoicePct","priceIndex"];
 if(!cards&&!error)return <section className="alpha-card"><p role="status">Loading trends…</p></section>;
 return <div className="ws-form">
  <section><h2>Trends & competitors</h2>
   <p className="alpha-subtle">Built only from observations your team records or imports, with their source. Nothing is scraped. {note}</p>
   {error&&<p role="alert" aria-live="assertive" style={{color:"var(--danger)"}}>{error}</p>}{message&&<p role="status" aria-live="polite">{message}</p>}
  </section>
  {can(session,"trends:manage")&&<section><h3>Record an observation</h3>
   <label>Type<select value={obs.kind} onChange={e=>setObs({...obs,kind:e.target.value,metric:e.target.value==="TREND"?"mentions":"postsPerWeek"})}><option value="TREND">Trend / topic</option><option value="COMPETITOR">Competitor (or your own company)</option></select></label>
   <label>{obs.kind==="TREND"?"Topic":"Company"}<input value={obs.subject} onChange={e=>setObs({...obs,subject:e.target.value})} list="known-competitors"/></label>
   <datalist id="known-competitors">{bench?.knownCompetitors.map(c=><option key={c} value={c}/>)}</datalist>
   <label>Source<input value={obs.sourceLabel} onChange={e=>setObs({...obs,sourceLabel:e.target.value})}/></label>
   <label>Date<input type="date" value={obs.observedAt} onChange={e=>setObs({...obs,observedAt:e.target.value})}/></label>
   <label>Metric<select value={obs.metric} onChange={e=>setObs({...obs,metric:e.target.value})}>{metrics.map(m=><option key={m} value={m}>{METRIC_LABELS[m]}</option>)}</select></label>
   <label>Value<input type="number" min={0} value={obs.value} onChange={e=>setObs({...obs,value:e.target.value})}/></label>
   <label style={{minWidth:"min(100%,360px)"}}>Notes<input value={obs.notes} onChange={e=>setObs({...obs,notes:e.target.value})}/></label>
   <button type="button" disabled={busy||!obs.subject.trim()||obs.value===""} onClick={()=>void act(()=>apiJson("trends/observations",{method:"POST",body:{kind:obs.kind,subject:obs.subject,
    sourceLabel:obs.sourceLabel,observedAt:obs.observedAt,metrics:{[obs.metric]:Number(obs.value)},...(obs.notes?{notes:obs.notes}:{})}}),"Observation recorded.")}>Record</button>
  </section>}
  <section><h3>Trend radar</h3>
   {!cards?.length?<p>No trends yet. Record mentions for a topic on two or more dates to see its direction.</p>:
   <div className="alpha-grid">{cards.map(c=><article key={c.subject} className="alpha-stat">
    <strong style={{fontSize:"1rem"}}>{c.subject}</strong>
    <span>{statusLabel(c.status)}{c.status==="NEW"?"":" · "+(c.velocityPct>0?"+":"")+c.velocityPct+"% week on week"}</span>
    <span>Relevance: {c.relevance===null?"approve company setup to score":c.relevance+"/100"}{c.relevanceTerms.length?" ("+c.relevanceTerms.join(", ")+")":""}</span>
    {c.safetyFlags.map(f=><span key={f} style={{color:"var(--danger)"}}>{f.split(":")[1]?.trim()??f}</span>)}
    {c.actBy&&<span>Act by {c.actBy}</span>}
    <span className="alpha-subtle">Sources: {c.sources.join(", ")}</span>
    {c.actBy&&can(session,"agents:run")&&<button type="button" disabled={busy} onClick={()=>void act(async()=>{
     const prepared=await apiJson<{draft:{id:string;title:string;version:number}}>("trends/fast-lane",{
      method:"POST",body:{subject:c.subject,reviewTemplate:true},
     });
     setTrendDraft(prepared.draft);
    },"Template draft ready for independent review.")}>Draft a timely post</button>}
   </article>)}</div>}
  </section>
  <TrendReviewQueue session={session} draft={trendDraft}/>
  <section><h3>Competitor benchmark</h3>
   <p className="alpha-subtle">{bench?.note}</p>
   {!bench?.competitors.length?<p>No competitor observations yet.</p>:<table><thead><tr><th scope="col">Competitor</th><th scope="col">Latest</th><th scope="col">Metrics</th><th scope="col">Gaps and ideas</th></tr></thead>
    <tbody>{bench.competitors.map(c=><tr key={c.competitor}><td>{c.competitor}</td><td>{c.observedAt}<br/><span className="alpha-subtle">{c.source}</span></td>
     <td>{Object.entries(c.metrics).map(([k,v])=><div key={k}>{METRIC_LABELS[k]??k}: {v}</div>)}</td>
     <td>{c.gaps.length?c.gaps.map((g,i)=><div key={g}>{g}. <em>{c.responseIdeas[i]}</em></div>):"No large gaps"}</td></tr>)}</tbody></table>}
  </section>
  <TrendBaselines session={session}/>
 </div>;
}
