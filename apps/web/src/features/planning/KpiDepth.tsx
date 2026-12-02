"use client";
import {friendlyError} from "../../lib/k6";
import {usePilotMessages} from "../../lib/pilot-messages";
import RecordSummary from "../shared/RecordSummary";
import StructuredJson from "../shared/StructuredJson";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Target={id:string;objectiveId:string;name:string;unit:string;period:string;actual:number|null};
type History={id:string;kpiId:string;period:string;value:number|null;evidence:string};
import {useWorkspaceOptions} from "../../lib/workspace-options";
export default function KpiDepth({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage")&&can(session,"tasks:manage");
 const w=useX2<{targets:Target[];history:History[];reviews:{id:string;period:string;notes:string}[]}>("goals/history",allowed);
 const users=useWorkspaceOptions("plans",manage,"users");
 const [preview,setPreview]=useState<unknown>(null),[error,setError]=useState("");
 if(!allowed)return <p role="alert">{tr("You don't have access to plans and budgets. Ask your administrator for budget viewing access.")}</p>;
 return <section className="alpha-card"><h3>{tr("KPI history and monthly review")}</h3><Feedback {...w}/>
 {!w.loading&&!w.data?.history.length&&<p className="ui-empty">{tr("No observations recorded.")}</p>}
 {w.data?.history.map(h=><p key={h.id}>{w.data?.targets.find(t=>t.id===h.kpiId)?.name??"KPI"} · {h.period} ·
 {h.value===null?"Missing":h.value} · {h.evidence}</p>)}
 <Form busy={w.busy} button={tr("Calculate roll-up")} onSubmit={f=>void(async()=>{
  try{setPreview(await apiJson("goals/rollup",{method:"POST",body:{period:val(f,"period"),name:val(f,"name"),unit:val(f,"unit"),
   aggregation:val(f,"aggregation"),level:val(f,"level")}}));setError("");}
  catch(e){setError(friendlyError(e));}
 })()}>
  <Field name="period" title={tr("Month (YYYY-MM)")}/><Field name="name" title={tr("KPI name")}/><Field name="unit" title={tr("Unit")}/>
  <Select name="aggregation" title={tr("Aggregation")} options={["SUM","MEAN"]}/>
  <Select name="level" title={tr("Level")} options={["CAMPAIGN","PLAN","GOAL"]}/>
 </Form>{preview!==null&&<RecordSummary value={preview}/>}{error&&<p role="alert">{error}</p>}
 {manage&&w.data&&<Form busy={w.busy} button={tr("Record monthly review")} onSubmit={f=>{
  try{void w.post("goals/monthly-review",{objectiveId:val(f,"objective"),period:val(f,"month"),notes:val(f,"notes"),
   actions:JSON.parse(val(f,"actions"))});setError("");}catch(e){setError(tr("Could not read the corrective tasks. Check each task has a title."));}
 }}>
  <Select name="objective" title={tr("Objective")} options={[...new Set(w.data.targets.map(t=>t.objectiveId))].map(id=>({
   id,name:w.data?.targets.find(t=>t.objectiveId===id)?.name??"Goal"}))}/>
  <Field name="month" title={tr("Review month (YYYY-MM)")}/><Area name="notes" title={tr("Review notes")}/>
  <StructuredJson name="actions" label={tr("Corrective tasks")} initial={[]} schema={{item:{
   label:"Corrective task",sample:{title:"",description:"",assignee:"",estimateMinutes:30},
   fields:{title:{},description:{},assignee:{label:"Assignee",options:users.data??[]},estimateMinutes:{type:"number"}},
  }}}/>
 </Form>}{w.data?.reviews.map(r=><p key={r.id}>{r.period} · {r.notes}</p>)}</section>;
}
