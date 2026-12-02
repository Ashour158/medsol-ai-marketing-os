"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useState,useEffect,useCallback} from 'react';
import {ROLE_TEMPLATES,isPermissionId,validateRolePermissions} from '@medsol/contracts';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {permissionGroups,rolePayload,type RoleRecord} from '../../lib/admin-access';
import {ROLE_EDIT_SIGN_OUT_WARNING} from '../../lib/admin-journeys';
import {humanize} from '../../lib/ui-format';
import {useConfirmDialog} from '../shared/ConfirmDialog';
const RISK_WORD:Record<string,string>={LOW:'Low risk',MEDIUM:'Medium risk',HIGH:'High risk',CRITICAL:'Critical risk'};
export default function RolesAdmin({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),{confirm}=useConfirmDialog();
 const [roles,setRoles]=useState<RoleRecord[]>([]),[editing,setEditing]=useState<RoleRecord|null>(null),[key,setKey]=useState(''),[name,setName]=useState(''),[permissions,setPermissions]=useState<string[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const view=can(session,'users:view'),manage=can(session,'roles:manage');
 const refresh=useCallback(async()=>{if(!view)return;try{setRoles((await apiJson<{customRoles:RoleRecord[]}>('admin/roles')).customRoles);}catch{setError(tr("Roles could not be loaded. Try again in a moment."));}},[view,tr]);useEffect(()=>{void refresh();},[refresh]);
 const reset=()=>{setEditing(null);setKey('');setName('');setPermissions([]);};
 async function save(){setError('');setNotice('');if(editing&&!await confirm(tr("Save changes to {role}?").replace('{role}',editing.name)+' '+tr(ROLE_EDIT_SIGN_OUT_WARNING)))return;setBusy(true);try{const p=rolePayload(key,name,permissions);await apiJson(editing?'admin/roles/'+encodeURIComponent(editing.id)+'/update':'admin/roles',{method:'POST',body:editing?{name:p.name,permissions:p.permissions,expectedVersion:editing.version}:p});reset();await refresh();setNotice(tr("Role saved."));}catch(e){setError(e instanceof Error&&e.message?e.message:tr("The role could not be saved."));}finally{setBusy(false);}}
 async function disable(r:RoleRecord){setError('');setNotice('');if(!await confirm(tr("Disable the role {role}?").replace('{role}',r.name)+' '+tr(ROLE_EDIT_SIGN_OUT_WARNING)))return;setBusy(true);try{await apiJson('admin/roles/'+encodeURIComponent(r.id)+'/disable',{method:'POST'});await refresh();setNotice(tr("Role disabled."));}catch(e){setError(e instanceof Error&&e.message?e.message:tr("The role could not be disabled."));}finally{setBusy(false);}}
 if(!view)return <p className="ui-empty">{tr("User viewing permission required.")}</p>;
 return <section className="ui-page"><header className="ui-page-head"><h2>{tr("Role definitions")}</h2><p className="ui-hint">{tr("Start from a named role, or build a custom role that can only narrow access.")}</p></header>
 {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{notice&&<p role="status" className="ui-feedback">{notice}</p>}
 <h3>{tr("Templates")}</h3><ul className="ui-card">{ROLE_TEMPLATES.map(t=><li key={t.key}><strong>{tr(t.name)}</strong> — {tr(t.description)}</li>)}</ul>
 <h3>{tr("Custom roles")}</h3>{!roles.length&&<p className="ui-empty">{manage?tr("No custom roles yet. Templates cover most teams; create one below only if you need narrower access."):tr("No custom roles yet.")}</p>}
 {roles.map(r=><div key={r.id} className="ui-card ui-actions"><strong>{r.name}</strong><span className="ui-badge">{tr(humanize(r.status))}</span><span className="ui-hint">{tr("{n} permissions").replace('{n}',String(r.permissions.length))}</span>{manage&&r.status==='ACTIVE'&&<><button type="button" className="ui-btn" disabled={busy} onClick={()=>{setEditing(r);setKey(r.key);setName(r.name);setPermissions(r.permissions.filter(isPermissionId));}}>{tr("Edit")}</button><button type="button" className="ui-btn ui-btn-danger" disabled={busy} onClick={()=>void disable(r)}>{tr("Disable")}</button></>}</div>)}
 {manage&&<form className="ui-card ui-form-stack" onSubmit={e=>{e.preventDefault();void save();}}><h3>{editing?tr("Edit role"):tr("Create custom role")}</h3><div className="ui-form-grid"><label>{tr("Role key")}<input value={key} disabled={!!editing} aria-describedby="role-key-help" onChange={e=>setKey(e.target.value)} required/></label><label>{tr("Name")}<input value={name} onChange={e=>setName(e.target.value)} required/></label></div>
 <p id="role-key-help" className="ui-hint">{tr("Short id, lowercase letters, numbers and dashes (for example field-marketer). It cannot change later.")}</p>
 {permissionGroups().map(([module,items])=><fieldset key={module} className="ui-fieldset"><legend>{tr(humanize(module))}</legend>{items.map(p=><label key={p.id}><input type="checkbox" checked={permissions.includes(p.id)} onChange={e=>setPermissions(old=>e.target.checked?[...old,p.id]:old.filter(x=>x!==p.id))}/> {tr(p.label)} <span className="ui-badge">{tr(RISK_WORD[p.risk]??humanize(p.risk))}</span></label>)}</fieldset>)}
 {validateRolePermissions(permissions).requiresReauth&&<p className="ui-hint" role="status">{tr("This role includes high-risk permissions. You may be asked to sign in again before saving.")}</p>}
 {editing&&<p className="ui-hint">{tr(ROLE_EDIT_SIGN_OUT_WARNING)}</p>}
 <div className="ui-actions"><button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>{busy?tr("Saving…"):tr("Save role")}</button><button type="button" className="ui-btn" disabled={busy} onClick={reset}>{tr("Reset")}</button></div></form>}</section>;
}
