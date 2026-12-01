"use client";
import {usePilotMessages} from '../../lib/pilot-messages';
import {useCallback,useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
type Client={grantId:string;clientOrganizationId:string;clientName:string|null;brandId:string;actions:string[];expiresAt:string;expiresInDays:number;accepted:boolean};
/** WF01, agency side: clients that share brands with you. A grant is usable only after your administrator accepts it. */
export default function AgencyClients({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [rows,setRows]=useState<Client[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const allowed=can(session,'campaign:view'),manage=can(session,'users:manage');
 const refresh=useCallback(async()=>{if(allowed)try{setRows(await apiJson<Client[]>('tenancy/agency-clients'));}catch(e){setError(e instanceof Error?e.message:String(e));}},[allowed]);
 useEffect(()=>{void refresh();},[refresh]);
 if(!allowed||(rows&&!rows.length&&!error))return null;
 const accept=(id:string)=>{setBusy(true);setError('');void apiJson('tenancy/agency-clients/'+encodeURIComponent(id)+'/accept',{method:'POST'}).then(refresh,e=>setError(e instanceof Error?e.message:String(e))).finally(()=>setBusy(false));};
 return <section style={{marginTop:16}}><h2>{tr("Clients you work for")}</h2>{error&&<p role="alert">{error}</p>}
  <p>{tr("Clients grant your agency read access to specific brands, and can revoke it at any time. Access starts once your administrator accepts the grant.")}</p>
  <ul>{rows?.map(c=><li key={c.grantId}>{c.clientName??c.clientOrganizationId} — {tr("Brand")} {c.brandId} · {tr(c.expiresInDays===1?"Expires in {days} day":"Expires in {days} days").replace("{days}",String(c.expiresInDays))}
   {c.accepted?" · "+tr("Accepted"):manage?<> · <button disabled={busy} onClick={()=>accept(c.grantId)}>{tr("Accept")}</button></>:" · "+tr("Waiting for your administrator to accept")}</li>)}</ul>
 </section>;
}
