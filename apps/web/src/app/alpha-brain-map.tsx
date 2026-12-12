"use client";
import {useState} from "react";
import {readBrainMap,record,strings} from "../lib/alpha-brain-map";
import {usePilotMessages} from "../lib/pilot-messages";
type Step={agentId:string;status:string;executionId?:string|null};
export default function AlphaBrainMap({plan,roster,run,authenticated,onNavigate}:{
 plan:unknown;roster:unknown;run:unknown;authenticated:boolean;onNavigate:(id:string)=>void
}){
 const tr=usePilotMessages();
 const [selected,setSelected]=useState("");
 const data=readBrainMap(plan,roster);
 if(!authenticated||!data)return <div className="alpha-notice">{tr("Load the authorized brain map to see agent relationships. No execution is initiated.")}</div>;
 const id=data.byId.has(selected)?selected:data.agents[0]!.id;
 const a=data.byId.get(id)!;
 const steps:Step[]=record(run)&&Array.isArray(run.steps)?run.steps.filter((x):x is Step=>record(x)&&typeof x.agentId==="string"&&typeof x.status==="string"):[];
 const known=new Map(steps.map(s=>[s.agentId,s]));
 const outgoing=data.plan.handoffs[id]??[],incoming=Object.entries(data.plan.handoffs).filter(([,to])=>to.includes(id)).map(([from])=>from);
 return <section className="alpha-card" aria-label={tr("Visual agent and nervous system map")} style={{marginTop:14}}>
  <div className="alpha-kicker">{tr("Canonical coordination")}</div><h3>{tr("Agent network & handoffs")}</h3>
  <p className="alpha-subtle">{tr("Plan from the authorized Brain API; a declared handoff is not a completed execution. Checkpoint labels refer only to the inspected run.")}</p>
  <div className="alpha-flow">{data.plan.stages.map((s,i)=><div key={s.stage} className="alpha-stage"><span className="alpha-kicker">{String(i+1).padStart(2,"0")} · {s.stage}</span>{s.agents.map(k=><button type="button" key={k} aria-pressed={id===k} onClick={()=>setSelected(k)}>{data.byId.get(k)?.name}<br/><span className="alpha-subtle">{known.get(k)?.status??tr("Plan member")}</span></button>)}</div>)}</div>
  <div className="alpha-card" style={{marginTop:12,boxShadow:"none"}}><div className="alpha-status-row"><h3>{a.name}</h3><span className="alpha-pill">{id}</span></div><p>{typeof a.mission==="string"?a.mission:tr("Mission not supplied by roster.")}</p>
   <div className="alpha-grid"><div><strong>{tr("Capabilities")}</strong><ul>{(strings(a.capabilities)?a.capabilities:[]).map(c=><li key={c}>{c.replaceAll("_"," ")}</li>)}</ul></div><div><strong>{tr("Incoming handoffs")}</strong><ul>{incoming.map(k=><li key={k}>{data.byId.get(k)?.name}</li>)}</ul>{!incoming.length&&<p className="alpha-subtle">{tr("None declared")}</p>}</div><div><strong>{tr("Outgoing handoffs")}</strong><ul>{outgoing.map(k=><li key={k}>{data.byId.get(k)?.name}</li>)}</ul>{!outgoing.length&&<p className="alpha-subtle">{tr("None declared")}</p>}</div></div>
   <div className="alpha-status-row"><span className="alpha-subtle">{tr("Checkpoint:")} {known.get(id)?.status??tr("No inspected checkpoint")}</span><button type="button" onClick={()=>onNavigate("agent-studio")}>{tr("Signed agent configuration")}</button><button type="button" onClick={()=>onNavigate("knowledge")}>{tr("Knowledge & evidence")}</button><button type="button" onClick={()=>onNavigate("memory")}>{tr("Scoped memory")}</button></div>
  </div>
   <div className="alpha-grid" style={{marginTop:12}} aria-label={tr("Brain controls returned by the plan API")}>{Object.entries(data.plan.controls??{}).map(([key,value])=><div className="alpha-stat" key={key}><span>{key.replace(/([A-Z])/g," $1")}</span><div style={{fontWeight:700}}>{value?tr("Required / enabled in plan"):tr("Not enabled in plan")}</div></div>)}</div>
  <div className="alpha-notice" style={{marginTop:12}}><strong>{tr("Trigger and execution boundaries:")}</strong>  {tr("manual queued Brain execution, optional worker dispatch, reviewed-watch scheduling and signed offline workflow nodes. External triggers are not active. Worker health and incident evidence are available in operations.")}</div>
  <button style={{marginTop:10}} type="button" onClick={()=>onNavigate("workflow-studio")}>{tr("Open bounded workflow builder")}</button>
 </section>
}
