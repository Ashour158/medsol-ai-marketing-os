"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {handoverProblems,type CompileReport,type Draft,type TeamMember} from "../../lib/workflow-studio";
import {CompileReportView,Message,StudioLoading,useStudio} from "./StudioParts";

type Agent={id:string;name:string};
const blank:TeamMember={agentId:"MKT-STR-001",roleLabel:"Market analyst",input:"LaunchBrief.v1",output:"MarketResearchPack.v1"};

/** Close-out K9 / WF28: assemble a team of canonical agents with typed handovers; it compiles into a reviewed offline workflow. */
export default function TeamBuilder({session}:{session:WorkspaceSession}){
 const view=can(session,"workflow:view"),manage=can(session,"workflow:manage");
 const studio=useStudio(view);
 const [agents,setAgents]=useState<Agent[]>([]),[editing,setEditing]=useState<Draft|null>(null);
 const [form,setForm]=useState({blueprintId:"team-launch",definitionVersion:1,title:"Launch team",purpose:"",members:[blank]});
 const [report,setReport]=useState<CompileReport|null>(null),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{if(view)void apiJson<{agents:Agent[]}>("brain/wiring").then(w=>setAgents(w.agents)).catch(()=>setAgents([]));},[view]);
 if(!view)return <section className="alpha-card"><h2>Agent teams</h2><p role="alert">You need workflow:view to see agent teams.</p></section>;
 const teams=(studio.data?.drafts??[]).filter(d=>d.kind==="TEAM");
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMsg(null);try{await fn();}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}};
 const open=(d:Draft)=>{setEditing(d);setReport(d.compileReport);
  setForm({blueprintId:d.blueprintId,definitionVersion:d.definitionVersion,title:d.title,purpose:d.team?.purpose??"",members:d.team?.members??[blank]});};
 const setMember=(i:number,p:Partial<TeamMember>)=>setForm({...form,members:form.members.map((m,j)=>j===i?{...m,...p}:m)});
 const save=()=>run(async()=>{
  const d=await apiJson<Draft>("studio/drafts",{method:"POST",body:{...(editing?{id:editing.id}:{}),expectedVersion:editing?.version??0,kind:"TEAM",
   blueprintId:form.blueprintId,definitionVersion:form.definitionVersion,title:form.title,team:{purpose:form.purpose,members:form.members}}});
  await studio.reload();setEditing(d);setReport(null);setMsg({ok:true,text:"Team saved. Compile it to check each member's current release."});});
 const compile=()=>run(async()=>{if(!editing)return;
  const r=await apiJson<{draft:Draft;report:CompileReport}>("studio/drafts/"+encodeURIComponent(editing.id)+"/compile",{method:"POST",body:{expectedVersion:editing.version}});
  await studio.reload();setEditing(r.draft);setReport(r.report);});
 const problems=handoverProblems(form.members);
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Agent teams</h2>
  <p className="alpha-subtle">A team is a list of existing agents in order, each handing a named result to the next. It creates no new agents, and its
   result always goes to a human review step.</p>
  <Message msg={msg}/>
  {!studio.data?<StudioLoading loading={studio.loading} error={studio.error} retry={studio.reload}/>:<>
   {teams.length?<ul>{teams.map(t=><li key={t.id}><button type="button" className="alpha-link" onClick={()=>open(t)}>{t.title}</button> · {t.team?.members.length??0} members ·
    {t.status==="COMPILED"?" compiled":" draft"}</li>)}</ul>:<p className="ui-empty">No teams yet.</p>}
   {manage&&<div className="ws-form"><fieldset className="ui-fieldset" disabled={busy}>
    <label>Team id<input value={form.blueprintId} onChange={e=>setForm({...form,blueprintId:e.target.value.toLowerCase()})}/></label>
    <label>Version<input type="number" min={1} value={form.definitionVersion} onChange={e=>setForm({...form,definitionVersion:Number(e.target.value)})}/></label>
    <label>Title<input value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
    <label>Purpose<textarea rows={2} value={form.purpose} onChange={e=>setForm({...form,purpose:e.target.value})}/></label>
    <table className="alpha-table"><thead><tr><th>Agent</th><th>Role</th><th>Receives</th><th>Hands on</th><th></th></tr></thead><tbody>
     {form.members.map((m,i)=><tr key={i}>
      <td><select value={m.agentId} onChange={e=>setMember(i,{agentId:e.target.value})}>{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></td>
      <td><input value={m.roleLabel} onChange={e=>setMember(i,{roleLabel:e.target.value})}/></td>
      <td><input value={m.input} onChange={e=>setMember(i,{input:e.target.value})}/></td>
      <td><input value={m.output} onChange={e=>setMember(i,{output:e.target.value})}/></td>
      <td>{form.members.length>1&&<button type="button" onClick={()=>setForm({...form,members:form.members.filter((_,j)=>j!==i)})}>Remove</button>}</td></tr>)}
    </tbody></table>
    {form.members.length<8&&<button type="button" onClick={()=>setForm({...form,members:[...form.members,{...blank,agentId:"MKT-CONT-001",roleLabel:"Content lead",
     input:form.members[form.members.length-1]!.output,output:"ContentBrief.v1"}]})}>Add member</button>}
    {problems.length>0&&<ul role="alert">{problems.map(p=><li key={p}>{p}</li>)}</ul>}
    <button type="button" onClick={()=>void save()}>Save team</button>{" "}{editing&&<button type="button" onClick={()=>void compile()}>Compile</button>}
   </fieldset></div>}
   {report&&<CompileReportView report={report}/>}
  </>}
 </section>;
}
