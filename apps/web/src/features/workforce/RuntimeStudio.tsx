"use client";
import {useState} from "react";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {label,useX2,val,num,dayStart} from "../../lib/x2-events-field";
import {rolloutActions,teachingRetentionLabel,type RuntimeStudioData} from "../../lib/z7b-runtime";
import {Feedback,Field,Form,Select} from "../events/X2Fields";

export default function RuntimeStudio({session}:{session:WorkspaceSession}){
 const view=can(session,"workforce:view"),manage=can(session,"agents:manage"),teach=can(session,"workforce:manage");
 const decides=manage&&can(session,"approvals:decide");
 const [agentId,setAgentId]=useState("");
 const state=useX2<RuntimeStudioData>("agents/runtime-studio"+(agentId?"?agentId="+encodeURIComponent(agentId):""),view);
 const data=state.data;
 if(!view)return null;
 const agent=data?.roster.find(row=>row.id===agentId)??data?.roster[0];
 const policy=data?.policies.find(row=>row.agentId===agent?.id);
 const rollouts=data?.rollouts.filter(row=>row.agentId===agent?.id)??[];
 const proposals=data?.skills?.filter(row=>row.agentId===agent?.id)??[];
 const evaluations=data?.evaluations.filter(row=>row.agentId===agent?.id)??[];
 const teaching=data?.teaching?.filter(row=>data.profiles?.some(profile=>profile.id===row.profileId&&profile.agentId===agent?.id))??[];
 const allowed=policy?.capabilities.map(label).join(", ")||"none";
 const base="agents/runtime-studio";
 return <section className="alpha-card">
  <h3>Agent Studio runtime</h3>
  <Feedback {...state}/>
  {agent&&data&&<>
   <label>Agent<select value={agent.id} onChange={event=>setAgentId(event.target.value)}>
    {data.roster.map(row=><option key={row.id} value={row.id}>{row.name} · {row.id}</option>)}
   </select></label>
   <h4>Dispatch policy</h4>
   <p>{policy?.active?"Local runtime only. Allowed capabilities: "+allowed:"Using the default governed runtime policy."}</p>
   {manage&&<Form key={agent.id+"-"+(policy?.version??0)} busy={state.busy} button="Save dispatch policy"
    onSubmit={form=>void state.post(base+"/"+agent.id+"/policy",{
    expectedVersion:policy?.version??0,active:form.has("active"),capabilities:form.getAll("capability"),reason:val(form,"reason"),
   })}>
    <label><input type="checkbox" name="active" defaultChecked={policy?.active??true}/> Enforce local runtime and capability allowlist</label>
    <fieldset className="ui-fieldset"><legend>Allowed capabilities</legend>{agent.capabilities.map(capability=><label key={capability}>
     <input type="checkbox" name="capability" value={capability} defaultChecked={policy?.capabilities.includes(capability)??true}/> {label(capability)}
    </label>)}</fieldset>
    <Field name="reason" title="Reason"/>
   </Form>}
   <h4>Skill canaries</h4>
   {manage&&(proposals.length?<Form key={agent.id} busy={state.busy} button="Request canary review" onSubmit={form=>{
    const source=proposals.find(row=>row.id===val(form,"proposal"));
    if(!source)return;
    void state.post(base+"/rollouts",{
     expectedVersion:rollouts.find(row=>row.skillKey===source.skillKey&&row.status==="ACTIVE")?.version??0,
     proposalId:source.id,proposalVersion:source.version,canaryPercent:num(form,"percent"),reason:val(form,"reason"),
    });
   }}>
    <Select name="proposal" title="Code-approved skill" options={proposals.map(row=>({id:row.id,name:label(row.skillKey)+" · v"+row.version}))}/>
    <Field name="percent" title="Canary traffic percentage" type="number" min={1} max={100} value={10}/>
    <Field name="reason" title="Reason"/>
   </Form>:<p className="ui-empty">No code-approved skills are available for this agent.</p>)}
   {rollouts.map(row=><article key={row.id}>
    <p>{label(row.skillKey)} · {label(row.status)} · {row.canaryPercent}% canary</p>
    {rolloutActions(row,session.userId,decides).map(action=><Form key={action+"-"+row.version} busy={state.busy}
     button={action==="DECIDE"?"Record canary decision":action==="PROMOTE"?"Promote canary":"Roll back"}
     onSubmit={form=>void state.post(base+"/rollouts/"+row.id,{
      action,expectedVersion:row.version,reason:val(form,"reason"),...(action==="DECIDE"?{decision:val(form,"decision")}:{ }),
     })}>
     {action==="DECIDE"&&<Select name="decision" title="Decision" options={["APPROVED","REJECTED"]}/>}
     <Field name="reason" title="Reason"/>
    </Form>)}
   </article>)}
   <h4>Recorded runtime evaluations</h4>
   {evaluations.length?<table className="alpha-table">
    <thead><tr><th>Execution</th><th>Score</th><th>Result</th>{teach&&<th>Held-out examples</th>}</tr></thead>
    <tbody>{evaluations.map(row=><tr key={row.id}>
     <td><code>{row.executionId}</code><div>{new Date(row.recordedAt).toLocaleString()}</div></td>
     <td>{row.score}/100</td><td>{label(row.status)}{row.rolloutId&&<div>Rollout <code>{row.rolloutId}</code></div>}</td>
     {teach&&<td>{row.evidence?.teaching.length
      ?row.evidence.teaching.filter(example=>example.passed).length+" of "+row.evidence.teaching.length+" passed"
      :"No matching examples"}</td>}
    </tr>)}</tbody>
   </table>:<p className="ui-empty">No runtime evaluations recorded for this agent.</p>}
   {teach&&<><h4>Teaching evidence retention</h4>
    {teaching.length===0&&<p className="ui-empty">No teaching examples for this agent.</p>}
    {teaching.map(row=><article key={row.id}>
     <p>{data.profiles?.find(profile=>profile.id===row.profileId)?.displayName} · {label(row.split)} · {label(row.label)} · {teachingRetentionLabel(row)}</p>
     {row.status!=="IN_REVIEW"&&row.retentionState!=="RETIRED"&&<Form key={row.version} busy={state.busy} button="Update evidence retention" onSubmit={form=>{
      const expiry=val(form,"expiry"),action=val(form,"action");
      void state.post(base+"/teaching/"+row.id,{
       expectedVersion:row.version,action,reason:val(form,"reason"),
       ...(action==="SET_EXPIRY"&&expiry?{retentionUntil:dayStart(expiry)}:{}),
      });
     }}>
      <Select name="action" title="Action" options={[{id:"SET_EXPIRY",name:"Set expiry"},{id:"RETIRE",name:"Retire example"}]}/>
      <Field name="expiry" type="date" title="Expiry date" required={false}/>
      <Field name="reason" title="Reason"/>
     </Form>}
    </article>)}
   </>}
  </>}
 </section>;
}
