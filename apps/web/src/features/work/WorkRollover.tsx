"use client";

import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {rolloverBody,rolloverOptions,type RollableTask} from "../../lib/work-rollover";
import {Area,Field,Select,Submit} from "./X1Fields";

export default function WorkRollover({session,tasks,onSaved}:{
 session:WorkspaceSession;tasks:readonly RollableTask[];onSaved:()=>Promise<void>;
}){
 const [id,setId]=useState("");
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState("");
 const [error,setError]=useState("");
 if(!can(session,"tasks:manage"))return null;
 const options=rolloverOptions(tasks);
 const task=options.find(item=>item.id===id)??options[0];
 if(!task)return <p className="ui-empty">No open task is available for planning rollover.</p>;
 async function save(task:RollableTask,form:FormData){
  setBusy(true);
  setStatus("");
  setError("");
  try{
   await apiJson("work/tasks/"+task.id+"/edit",{method:"POST",body:rolloverBody(task.version,form)});
   await onSaved();
   setStatus("Planning week saved.");
  }catch(e){
   setError(e instanceof Error?e.message:"Could not save the planning week");
  }finally{
   setBusy(false);
  }
 }
 return <section className="alpha-card">
  <h3>Work rollover</h3>
  <label>Task <select value={task.id} onChange={event=>setId(event.target.value)}>
   {options.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
  </select></label>
  <p>The planning week keeps the original SLA deadline.</p>
  <Submit key={task.id+":"+task.version} busy={busy} button="Save planning week" onSubmit={form=>void save(task,form)}>
   <Field name="week" label="Week starting Monday in UTC" type="date" value={task.rollover?.week??""}/>
   <label><input type="checkbox" name="automatic" defaultChecked={task.rollover?.automatic??false}/> Carry open work forward each week</label>
   <Area name="reason" label="Planning reason"/>
  </Submit>
  {status&&<p role="status">{status}</p>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
