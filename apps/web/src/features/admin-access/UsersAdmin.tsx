"use client";
import {useEffect,useState,useCallback} from 'react';
import {ROLE_TEMPLATES} from '@medsol/contracts';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useWorkspaceOptions} from '../../lib/workspace-options';
import {invitePayload,type UserRecord,type RoleRecord} from '../../lib/admin-access';
export default function UsersAdmin({session}:{session:WorkspaceSession}){
 const [users,setUsers]=useState<UserRecord[]>([]),[roles,setRoles]=useState<RoleRecord[]>([]),[email,setEmail]=useState(''),[roleKey,setRoleKey]=useState('viewer'),[brands,setBrands]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const view=can(session,'users:view'),manage=can(session,'users:manage');
 const brandOptions=useWorkspaceOptions('tenancy/brands',manage);
 const refresh=useCallback(async()=>{if(!view)return;try{const [u,r]=await Promise.all([apiJson<UserRecord[]>('admin/users'),apiJson<{customRoles:RoleRecord[]}>('admin/roles')]);setUsers(u);setRoles(r.customRoles);}catch(e){setError(e instanceof Error?e.message:String(e));}},[view]);
 useEffect(()=>{void refresh();},[refresh]);
 const choices=[...ROLE_TEMPLATES.map(t=>({key:t.key,name:t.name})),...roles.filter(r=>r.status==='ACTIVE').map(r=>({key:r.key,name:r.name}))];
 async function mutate(path:string,body?:unknown){setBusy(true);setError('');try{await apiJson(path,{method:'POST',...(body!==undefined?{body}:{})});await refresh();return true;}catch(e){setError(e instanceof Error?e.message:String(e));return false;}finally{setBusy(false);}}
 if(!view)return <p>User viewing permission required.</p>;
 return <section><h2>Users & roles</h2>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {manage&&<form onSubmit={e=>{e.preventDefault();try{const payload=invitePayload(email,roleKey,brands);void mutate('admin/users/invite',payload).then(ok=>{if(ok){setEmail('');setBrands('');}});}catch(e){setError(String(e));}}}>
 <h3>Invite a user</h3><label>Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>Role<select value={roleKey} onChange={e=>setRoleKey(e.target.value)}>{choices.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select></label>
 <label>Restrict to brands (optional)<select multiple value={brands.split(',').filter(Boolean)}
  onChange={event=>setBrands(Array.from(event.target.selectedOptions,option=>option.value).join(','))}>
  {brandOptions.data?.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
 </select></label>
 {brandOptions.error&&<p role="alert">{brandOptions.error}</p>}
 <p>Invitations create pending membership only and expire after the period set in Settings → Security. No email is sent: tell the person to sign in with this address. Brand-restricted members cannot use routes without brand enforcement.</p><button disabled={busy}>Create invitation</button></form>}
 <table><thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Last session</th><th>Actions</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.email}</td><td>{u.roleKey??u.role}</td><td>{u.disabled?(u.pending?'Invitation withdrawn':'Disabled'):u.pending?(u.invitationExpired?'Invitation expired':'Pending invitation'):'Active'}</td><td>{u.lastSeen?new Date(u.lastSeen).toLocaleString():'Never'}</td><td>{manage&&<><select aria-label={'Assign role to '+u.email} value={u.roleKey??''} disabled={busy} onChange={e=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/role',{roleKey:e.target.value})}><option value="" disabled>Assign role</option>{choices.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select>{u.pending&&!u.disabled?<><button disabled={busy} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/invitation/resend').then(ok=>{if(ok)setNotice('Invitation renewed. Email is not sent: ask '+u.email+' to sign in to the workspace.');})}>Renew invitation</button>
 <button disabled={busy} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/invitation/revoke')}>Withdraw</button></>:
 <><button disabled={busy||u.id===session.userId} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/'+(u.disabled?'enable':'disable'))}>{u.disabled?'Enable':'Disable'}</button>
 {!u.disabled&&!u.pending&&<button disabled={busy} onClick={()=>void mutate('admin/users/'+encodeURIComponent(u.id)+'/sessions/revoke')}>End all sessions</button>}</>}</>}</td></tr>)}</tbody></table>{!users.length&&<p>No users loaded.</p>}</section>;
}
