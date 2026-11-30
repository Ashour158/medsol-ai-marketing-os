"use client";
import {useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {friendlyError} from "../../lib/k6";

/** Build-24 K7: which engines each brain and agent uses, and which blueprint items are wired. Advisory only. */
type Hook={id:string;agentId:string;trigger:string;blueprintIds:string[];description:string};
type Wiring={brains:{id:string;name:string;canonicalAgentName:string;hooks:Hook[]}[];coverage:{id:string;name:string;state:string;wired:boolean;hooks:string[]}[];
 summary:{hooks:number;targets:number;wired:number;partial:number}};
const TRIGGER:Record<string,string>={ON_REQUEST:"On request",DAILY:"Daily",WEEKLY:"Weekly",EVENT:"When it happens"};
export default function BrainWiring({session:_session}:{session:WorkspaceSession}){
 const [w,setW]=useState<Wiring|null>(null),[error,setError]=useState("");
 useEffect(()=>{apiJson<Wiring>("brain/wiring").then(setW).catch(e=>setError(friendlyError(e)));},[]);
 return <div className="ws-form">
  <section><h2>AI agents and brains</h2>
   <p className="alpha-subtle">The 13 AI agents and their 10 brains use these engines. Every output is a proposal for a person to review; nothing is published, sent or spent automatically.</p>
   <p><a href="/#agent-brain">Open the agent console (runs, plans and recovery)</a></p>
   {error&&<p role="alert" aria-live="assertive" style={{color:"#9b1c1c"}}>{error}</p>}
   {!w&&!error&&<p role="status">Loading wiring…</p>}
   {w&&<div className="alpha-grid" style={{maxWidth:640}}>
    <div className="alpha-stat"><strong>{w.summary.hooks}</strong><span>Engine connections</span></div>
    <div className="alpha-stat"><strong>{w.summary.wired}/{w.summary.targets}</strong><span>New blueprint items wired</span></div>
    <div className="alpha-stat"><strong>{w.summary.partial}</strong><span>New items built (partial)</span></div></div>}
  </section>
  {w&&<section><h3>Brains</h3>
   {w.brains.map(b=><details key={b.id} open={b.hooks.length>0}>
    <summary><strong>{b.name}</strong> · {b.canonicalAgentName} · {b.hooks.length} connection{b.hooks.length===1?"":"s"}</summary>
    {!b.hooks.length?<p className="alpha-subtle">No new engines connected yet.</p>:<ul>{b.hooks.map(h=><li key={h.id}>{h.description} <span className="alpha-pill">{TRIGGER[h.trigger]??h.trigger}</span> <span className="alpha-subtle">{h.blueprintIds.join(", ")}</span></li>)}</ul>}
   </details>)}
  </section>}
  {w&&<section><h3>Blueprint coverage (new items)</h3>
   <table><thead><tr><th scope="col">Item</th><th scope="col">Status</th><th scope="col">Wired to agents</th></tr></thead>
    <tbody>{w.coverage.map(c=><tr key={c.id}><td>{c.id} · {c.name}</td><td>{c.state==="PARTIAL"?"Built (partial)":"Not built yet"}</td><td>{c.wired?"Yes":"Not yet"}</td></tr>)}</tbody></table>
  </section>}
 </div>;
}
