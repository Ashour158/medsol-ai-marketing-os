"use client";

import {useEffect,useState} from "react";
import {apiJson} from "../../lib/workspace-session";
import {humanize,relativeTime} from "../../lib/ui-format";
import {LoadingList} from "../shared/WorkspaceFields";
import {AccessDeniedNote} from "../shared/AccessDenied";
import {isAccessDenied,loadErrorMessage} from "../../lib/access-denied";
import {stepLabel,type RunStep} from "../../lib/brain-run-steps";

type Run={id:string;status:string;createdAt?:string;updatedAt?:string};
type Detail=Run&{steps?:RunStep[]};

export default function BrainRuns(){
 const [runs,setRuns]=useState<Run[]|null>(null),[selected,setSelected]=useState("");
 const [detail,setDetail]=useState<Detail|null>(null),[error,setError]=useState(""),[denied,setDenied]=useState(false);
 const [agentNames,setAgentNames]=useState<Record<string,string>>({});
 useEffect(()=>{
  let live=true;
  void apiJson<{id:string;name:string}[]>("agents").then(list=>{if(live)setAgentNames(Object.fromEntries(list.map(a=>[a.id,a.name])));}).catch(()=>{});
  return()=>{live=false;};
 },[]);
 useEffect(()=>{
  const query=new URLSearchParams(window.location.search).get("run");
  if(query&&/^[a-zA-Z0-9_-]{1,128}$/.test(query))setSelected(query);
  let live=true;
  void apiJson<Run[]>("brain/runs").then(value=>{if(live)setRuns(value);})
   .catch(reason=>{if(!live)return;if(isAccessDenied(reason))setDenied(true);else setError(loadErrorMessage(reason,"Agent activity could not be loaded."));});
  return()=>{live=false;};
 },[]);
 useEffect(()=>{
  setDetail(null);
  if(!selected)return;
  let live=true;
  void apiJson<Detail>("brain/runs/"+encodeURIComponent(selected)).then(value=>{if(live)setDetail(value);})
   .catch(reason=>{if(live)setError(loadErrorMessage(reason,"Run details could not be loaded."));});
  return()=>{live=false;};
 },[selected]);
 if(denied)return <section className="ui-card"><h3>Agent activity</h3><AccessDeniedNote what="Agent activity is not shown."/></section>;
 return <section className="ui-card">
  <h3>Agent activity</h3>
  {error&&<p role="alert">{error}</p>}
  {!runs&&!error&&<LoadingList label="Loading agent activity"/>}
  {runs?.length===0&&!selected&&<p className="ui-empty">No agent activity recorded yet.</p>}
  {(!!runs?.length||selected)&&<label>Review a run<select className="ui-select" value={selected} onChange={event=>{setError("");setSelected(event.target.value);}}>
   <option value="">Choose a run</option>
   {selected&&!runs?.some(run=>run.id===selected)&&<option value={selected}>Selected run</option>}
   {runs?.map((run,index)=><option key={run.id} value={run.id}>{humanize(run.status)} · {run.createdAt?relativeTime(run.createdAt):"Run "+(index+1)}</option>)}
  </select></label>}
  {selected&&!detail&&!error&&<LoadingList label="Loading run details"/>}
  {detail&&<div><p>Status <strong>{humanize(detail.status)}</strong></p>
   {detail.steps?.length?<ol>{detail.steps.map((step,index)=><li key={step.id??index}>{stepLabel(step,index,agentNames)} · {humanize(step.status)}</li>)}</ol>:null}
   <a href="/app/operations">Open operations and recovery</a>
  </div>}
 </section>;
}
