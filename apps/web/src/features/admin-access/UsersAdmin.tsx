"use client";
import {usePilotLanguage,usePilotMessages} from '../../lib/pilot-messages';
import {useEffect,useState,useCallback} from 'react';
import {ROLE_TEMPLATES,legacyRoleTemplate} from '@medsol/contracts';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useWorkspaceOptions} from '../../lib/workspace-options';
import {invitePayload,type UserRecord,type RoleRecord} from '../../lib/admin-access';
export default function UsersAdmin({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [users,setUsers]=useState<UserRecord[]>([]),[roles,setRoles]=useState<RoleRecord[]>([]),[email,setEmail]=useState(''),[roleKey,setRoleKey]=useState('viewer'),[brands,setBrands]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [editing,setEditing]=useState<{id:string;brandIds:string[]}|null>(null);
 const view=can(session,'users:view'),manage=can(session,'users:manage');
 const brandOptions=useWorkspaceOptions('tenancy/brands',manage);
 const refresh=useCallback(async()=>{if(!view)return;try{const [u,r]=await Promise.all([apiJson<UserRecord[]>('admin/users'),apiJson<{customRoles:RoleRecord[]}>('admin/roles')]);setUsers(u);setRoles(r.customRoles);}catch(e){setError(e instanceof Error?e.message:tr("The user change could not be saved."));}},[view,tr]);
 useEffect(()=>{void refresh();},[refresh]);
 const choices=[...ROLE_TEMPLATES.map(t=>({key:t.key,name:t.name})),...roles.filter(r=>r.status==='ACTIVE').map(r=>({key:r.key,name:r.name}))];
 async function mutate(path:string,body?:unknown){setBusy(true);setError('');try{await apiJson(path,{method:'POST',...(body!==undefined?{body}:{})});await refresh();return true;}catch(e){setError(e instanceof Error?e.message:tr("The user change could not be saved."));return false;}finally{setBusy(false);}}
 if(!view)return <p>{tr("User viewing permission required.")}</p>;
 return <section><h2>{tr("Users & roles")}</h2>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {manage&&<form onSubmit={e=>{e.preventDefault();try{const payload=invitePayload(email,roleKey,brands);void mutate('admin/users/invite',payload).then(ok=>{if(ok){setEmail('');setBrands('');}});}catch(e){setError(tr("The user change could not be saved."));}}}>
 <h3>{tr("Invite a user")}</h3><label>{tr("Email")}<input required type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>{tr("Role")}<select value={roleKey} onChange={e=>setRoleKey(e.target.value)}>{choices.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select></label>
 <label>{tr("Restrict to brands (optional)")}<select multiple value={brands.split(',').filter(Boolean)}
  onChange={event=>setBrands(Array.from(event.target.selectedOptions,option=>option.value).join(','))}>
  {brandOptions.data?.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
 </select></label>
 {brandOptions.error&&<p role="alert">{brandOptions.error}</p>}
 <p>{tr("Invitations create pending membership only and expire after the period set in Settings → Security. No email is sent: tell the person to sign in with this address. Brand-restricted members cannot use routes without brand enforcement.")}</p><button disabled={busy}>{tr("Create invitation")}</button></form>}
 <table><thead><tr><th>{tr("Email")}</th><th>{tr("Role")}</th><th>{tr("Brands")}</th><th>{tr("Status")}</th><th>{tr("Last session")}</th><th>{tr("Actions")}</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.email}</td><td>{tr(choices.find(role=>role.key===u.roleKey)?.name??legacyRoleTemplate(u.role).name)}</td><td>{u.brandScope==='ALL'?tr("All brands"):u.brandNames?.join(', ')||tr("No active listed brands")}
 {manage&&!u.disabled&&u.id!==session.userId&&(editing?.id===u.id?<form onSubmit={e=>{e.preventDefault();void mutate('admin/users/'+encodeURIComponent(u.id)+'/brands',{brandIds:editing.brandIds.length?editing.brandIds:null}).then(ok=>{if(ok)setEditing(null);});}}>
  <label>{tr("Select brands, or leave empty for all brands")}<select multiple disabled={busy} value={editing.brandIds} onChange={e=>setEditing({id:u.id,brandIds:Array.from(e.target.selectedOptions,o=>o.value)})}>{brandOptions.data?.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label>
  <button disabled={busy||!brandOptions.data}>{tr("Save brands")}</button><button type="button" disabled={busy} onClick={()=>setEditing(null)}>{tr("Cancel")}</button>
 </form>:<button type="button" className="ui-btn" disabled={busy} onClick={()=>setEditing({id:u.id,brandIds:Array.isArray(u.brandScope)?u.brandScope:[]})}>{tr("Edit brands")}</button>)}</td><td>{tr(u.disabled?(u.pending?'Invitation withdrawn':'Disabled'):u.pending?(u.invitationExpired?'Invitation expired':'Pending invitation'):'Active')}</td><td>{u.lastSeen?new Date(u.lastSeen).toLocaleString(locale):tr("Never")}</td><td>{manage&&<><select aria-label={'Assign role to '+u.email} value={u.roleKey??''} disabled={busy} onChange={e=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/role',{roleKey:e.target.value})}><option value="" disabled>{tr("Assign role")}</option>{choices.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select>{u.pending&&!u.disabled?<><button disabled={busy} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/invitation/resend').then(ok=>{if(ok)setNotice(tr("Invitation renewed. Email is not sent: ask {email} to sign in to the workspace.").replace("{email}",u.email));})}>{tr("Renew invitation")}</button>
 <button disabled={busy} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/invitation/revoke')}>{tr("Withdraw")}</button></>:
 <><button disabled={busy||u.id===session.userId} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/'+(u.disabled?'enable':'disable'))}>{tr(u.disabled?"Enable":"Disable")}</button>
 {!u.disabled&&!u.pending&&<button disabled={busy} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/sessions/revoke')}>{tr("End all sessions")}</button>}</>}</>}</td></tr>)}</tbody></table>{!users.length&&<p>{tr("No users loaded.")}</p>}</section>;
}
