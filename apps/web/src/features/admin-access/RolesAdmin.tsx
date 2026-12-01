"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useState,useEffect,useCallback} from 'react';
import {ROLE_TEMPLATES,isPermissionId,validateRolePermissions} from '@medsol/contracts';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {permissionGroups,rolePayload,type RoleRecord} from '../../lib/admin-access';
export default function RolesAdmin({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [roles,setRoles]=useState<RoleRecord[]>([]),[editing,setEditing]=useState<RoleRecord|null>(null),[key,setKey]=useState(''),[name,setName]=useState(''),[permissions,setPermissions]=useState<string[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const view=can(session,'users:view'),manage=can(session,'roles:manage');
 const refresh=useCallback(async()=>{if(!view)return;try{setRoles((await apiJson<{customRoles:RoleRecord[]}>('admin/roles')).customRoles);}catch(e){setError(String(e));}},[view]);useEffect(()=>{void refresh();},[refresh]);
 const reset=()=>{setEditing(null);setKey('');setName('');setPermissions([]);};
 async function save(){setError('');setBusy(true);try{const p=rolePayload(key,name,permissions);await apiJson(editing?'admin/roles/'+encodeURIComponent(editing.id)+'/update':'admin/roles',{method:'POST',body:editing?{name:p.name,permissions:p.permissions,expectedVersion:editing.version}:p});reset();await refresh();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function disable(r:RoleRecord){setError('');setBusy(true);try{await apiJson('admin/roles/'+encodeURIComponent(r.id)+'/disable',{method:'POST'});await refresh();}catch(e){setError(String(e));}finally{setBusy(false);}}
 if(!view)return <p>User viewing permission required.</p>;
 return <section><h2>{tr("Role definitions")}</h2>{error&&<p role="alert">{error}</p>}<h3>{tr("Templates")}</h3><ul>{ROLE_TEMPLATES.map(t=><li key={t.key}><strong>{t.name}</strong> — {t.description} ({t.permissions.length} permissions before legacy ceiling)</li>)}</ul>
 <h3>{tr("Custom roles")}</h3>{roles.map(r=><div key={r.id}><strong>{r.name}</strong> · {r.key} · {r.status} · v{r.version}{manage&&r.status==='ACTIVE'&&<><button disabled={busy} onClick={()=>{setEditing(r);setKey(r.key);setName(r.name);setPermissions(r.permissions.filter(isPermissionId));}}>{tr("Edit")}</button><button disabled={busy} onClick={()=>void disable(r)}>Disable</button></>}</div>)}
 {manage&&<form onSubmit={e=>{e.preventDefault();void save();}}><h3>{editing?tr("Edit role"):tr("Create custom role")}</h3><label>{tr("Role key")}<input value={key} disabled={!!editing} onChange={e=>setKey(e.target.value)} required/></label><label>{tr("Name")}<input value={name} onChange={e=>setName(e.target.value)} required/></label>
 {permissionGroups().map(([module,items])=><fieldset key={module}><legend>{module}</legend>{items.map(p=><label key={p.id} style={{display:'block'}}><input type="checkbox" checked={permissions.includes(p.id)} onChange={e=>setPermissions(old=>e.target.checked?[...old,p.id]:old.filter(x=>x!==p.id))}/>{p.label} <small aria-label={'Risk '+p.risk}>[{p.risk}]</small></label>)}</fieldset>)}
 {validateRolePermissions(permissions).requiresReauth&&<p>High-risk grants require a server session younger than 15 minutes.</p>}<button disabled={busy}>{tr("Save role")}</button><button type="button" disabled={busy} onClick={reset}>{tr("Reset")}</button></form>}</section>;
}
