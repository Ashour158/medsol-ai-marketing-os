"use client";
import {humanError} from "../../lib/approvals-ui";
import {usePilotLanguage,usePilotMessages} from '../../lib/pilot-messages';
import {useCallback,useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {unitTree,type DelegationView,type OrgPersonView,type OrgUnitView} from '../../lib/organization';
type Structure={units:OrgUnitView[];people:OrgPersonView[];delegations:DelegationView[];unitKinds:string[]};
const label=(kind:string)=>kind.charAt(0)+kind.slice(1).toLowerCase();
/** R5b (WF01, E25): departments, teams and branches, who heads them and who reports to whom. Approval steps can route to a person's line manager. */
export default function OrgStructure({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const view=can(session,'users:view'),manage=can(session,'users:manage');
 const [data,setData]=useState<Structure|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({id:'',name:'',kind:'TEAM',parentId:'',managerUserId:'',expectedVersion:0});
 const [archiving,setArchiving]=useState<{id:string;reason:string}|null>(null);
 const refresh=useCallback(async()=>{if(!view)return;try{setData(await apiJson<Structure>('admin/org-structure'));}catch(e){setError(tr(humanError(e)));}},[view]);
 useEffect(()=>{void refresh();},[refresh]);
 async function post(path:string,body:unknown){setBusy(true);setError('');try{await apiJson(path,{method:'POST',body});await refresh();return true;}catch(e){setError(tr(humanError(e)));return false;}finally{setBusy(false);}}
 if(!view)return null;
 const people=data?.people.filter(p=>!p.disabled)??[],name=(id:string|null)=>id?data?.people.find(p=>p.id===id)?.email??tr("Unknown"):'—';
 const units=data?unitTree(data.units):[];
 return <section style={{marginTop:16}}><h2>{tr("Organization structure")}</h2>
  <p>{tr("Departments, teams and branches, their heads, and each person's manager. An approval rule can send a step to the requester's line manager.")}</p>
  {error&&<p role="alert">{error}</p>}
  {manage&&<form onSubmit={e=>{e.preventDefault();const body={...(form.id?{id:form.id,expectedVersion:form.expectedVersion}:{}),name:form.name,kind:form.kind,parentId:form.parentId||null,managerUserId:form.managerUserId||null};
   void post('admin/org-units',body).then(ok=>{if(ok)setForm({id:'',name:'',kind:'TEAM',parentId:'',managerUserId:'',expectedVersion:0});});}}>
   <h3>{tr(form.id?"Edit unit":"Add a unit")}</h3>
   <label>{tr("Name")}<input required minLength={2} maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
   <label>{tr("Kind")}<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}>{(data?.unitKinds??['DEPARTMENT','TEAM','BRANCH','REGION']).map(k=><option key={k} value={k}>{tr(label(k))}</option>)}</select></label>
   <label>{tr("Part of")}<select value={form.parentId} onChange={e=>setForm({...form,parentId:e.target.value})}><option value="">{tr("Top level")}</option>{units.filter(r=>r.unit.id!==form.id).map(r=><option key={r.unit.id} value={r.unit.id}>{'— '.repeat(r.depth)+r.unit.name}</option>)}</select></label>
   <label>{tr("Head")}<select value={form.managerUserId} onChange={e=>setForm({...form,managerUserId:e.target.value})}><option value="">{tr("No head")}</option>{people.map(p=><option key={p.id} value={p.id}>{p.email}</option>)}</select></label>
   <button type="submit" disabled={busy}>{tr(form.id?"Save unit":"Add unit")}</button>{form.id&&<button type="button" onClick={()=>setForm({id:'',name:'',kind:'TEAM',parentId:'',managerUserId:'',expectedVersion:0})}>{tr("Cancel")}</button>}
  </form>}
  <div className="ui-table-wrap"><table><thead><tr><th>{tr("Unit")}</th><th>{tr("Kind")}</th><th>{tr("Head")}</th><th>{tr("Members")}</th>{manage&&<th>{tr("Actions")}</th>}</tr></thead><tbody>
   {units.map(({unit,depth})=><tr key={unit.id}><td style={{paddingInlineStart:8+depth*16}}>{unit.name}</td><td>{tr(label(unit.kind))}</td><td>{name(unit.managerUserId)}</td><td>{unit.members}</td>
    {manage&&<td><button type="button" disabled={busy} onClick={()=>setForm({id:unit.id,name:unit.name,kind:unit.kind,parentId:unit.parentId??'',managerUserId:unit.managerUserId??'',expectedVersion:unit.version})}>{tr("Edit")}</button>
     {archiving?.id===unit.id?<><input aria-label={'Reason for archiving '+unit.name} placeholder={tr("Reason")} value={archiving.reason} onChange={e=>setArchiving({...archiving,reason:e.target.value})}/>
      <button type="button" disabled={busy||archiving.reason.trim().length<5} onClick={()=>void post('admin/org-units/'+encodeURIComponent(unit.id)+'/archive',{reason:archiving.reason}).then(ok=>{if(ok)setArchiving(null);})}>{tr("Confirm archive")}</button>
      <button type="button" onClick={()=>setArchiving(null)}>{tr("Cancel")}</button></>:<button type="button" disabled={busy} onClick={()=>setArchiving({id:unit.id,reason:''})}>{tr("Archive")}</button>}</td>}</tr>)}
  </tbody></table></div>{data&&!units.length&&<p>{tr("No units yet.")}</p>}
  <h3>{tr("Reporting lines")}</h3>
  <div className="ui-table-wrap"><table><thead><tr><th>{tr("Person")}</th><th>{tr("Unit")}</th><th>{tr("Manager")}</th><th>{tr("Approvals go to")}</th></tr></thead><tbody>
   {people.map(p=><tr key={p.id}><td>{p.email}</td>
    <td>{manage?<select aria-label={'Unit for '+p.email} disabled={busy} value={p.orgUnitId??''} onChange={e=>void post('admin/users/'+encodeURIComponent(p.id)+'/reporting',{orgUnitId:e.target.value||null,managerUserId:p.managerUserId})}>
     <option value="">{tr("No unit")}</option>{units.map(r=><option key={r.unit.id} value={r.unit.id}>{r.unit.name}</option>)}</select>:(data?.units.find(u=>u.id===p.orgUnitId)?.name??'—')}</td>
    <td>{manage?<select aria-label={'Manager for '+p.email} disabled={busy} value={p.managerUserId??''} onChange={e=>void post('admin/users/'+encodeURIComponent(p.id)+'/reporting',{orgUnitId:p.orgUnitId,managerUserId:e.target.value||null})}>
     <option value="">{tr("Unit head")}</option>{people.filter(x=>x.id!==p.id).map(x=><option key={x.id} value={x.id}>{x.email}</option>)}</select>:name(p.managerUserId)}</td>
    <td>{name(p.lineManagerUserId)}</td></tr>)}
  </tbody></table></div>
  {!!data?.delegations.filter(d=>d.current).length&&<><h3>{tr("Approval cover in place")}</h3><ul>{data.delegations.filter(d=>d.current).map(d=><li key={d.id}>{name(d.delegateUserId)} {tr("covers")} {name(d.delegatorUserId)} {tr("until")} {new Date(d.endsAt).toLocaleDateString(locale)} ({d.reason})</li>)}</ul></>}
 </section>;
}
