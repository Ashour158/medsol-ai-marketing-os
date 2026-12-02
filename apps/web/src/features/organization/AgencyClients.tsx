"use client";
import {humanError} from "../../lib/approvals-ui";
import {usePilotMessages} from '../../lib/pilot-messages';
import {useCallback,useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
type Client={grantId:string;clientOrganizationId:string;clientName:string|null;brandId:string;brandName:string|null;actions:string[];expiresAt:string;expiresInDays:number;accepted:boolean};
/** WF01, agency side: clients that share brands with you. A grant is usable only after your administrator accepts it. */
export default function AgencyClients({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [rows,setRows]=useState<Client[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [opened,setOpened]=useState<string|null>(null),[records,setRecords]=useState<{id:string;name:string;status:string}[]|null>(null);
 const allowed=can(session,'campaign:view'),manage=can(session,'users:manage');
 const refresh=useCallback(async()=>{if(allowed)try{setRows(await apiJson<Client[]>('tenancy/agency-clients'));}catch(e){setError(tr(humanError(e)));}},[allowed]);
 useEffect(()=>{void refresh();},[refresh]);
 if(!allowed||(rows&&!rows.length&&!error))return null;
 const accept=(id:string)=>{setBusy(true);setError('');void apiJson('tenancy/agency-clients/'+encodeURIComponent(id)+'/accept',{method:'POST'}).then(refresh,e=>setError(tr(humanError(e)))).finally(()=>setBusy(false));};
 const open=async(client:Client)=>{
  setOpened(client.grantId);setRecords(null);setError('');setBusy(true);
  try{
   const path='tenancy/clients/'+encodeURIComponent(client.clientOrganizationId)+'/brands/'+encodeURIComponent(client.brandId)+'/campaigns';
   setRecords((await apiJson<{records:{id:string;name:string;status:string}[]}>(path)).records);
  }catch(e){setError(e instanceof Error?e.message:tr("Could not load client campaigns."));}
  finally{setBusy(false);}
 };
 return <section style={{marginTop:16}}><h2>{tr("Clients you work for")}</h2>{error&&<p role="alert">{error}</p>}
  <p>{tr("Clients grant your agency read access to specific brands, and can revoke it at any time. Access starts once your administrator accepts the grant.")}</p>
  <ul>{rows?.map(c=><li key={c.grantId}>{c.clientName??tr("Client name unavailable")} — {tr("Brand")} {c.brandName??tr("Brand name unavailable")} · {tr(c.expiresInDays===1?"Expires in {days} day":"Expires in {days} days").replace("{days}",String(c.expiresInDays))}
   {c.accepted?<>{" · "+tr("Accepted")} {c.actions.includes("CAMPAIGN_READ")&&c.brandName&&<button type="button" className="ui-btn" disabled={busy} onClick={()=>void open(c)}>{tr("Open client campaigns")}</button>}</>:manage?<> · <button type="button" disabled={busy} onClick={()=>accept(c.grantId)}>{tr("Accept")}</button></>:" · "+tr("Waiting for your administrator to accept")}
   {opened===c.grantId&&<div aria-live="polite">
    {busy&&<p role="status">{tr("Loading client campaigns…")}</p>}
    {records&&(records.length?<ul>{records.map(campaign=><li key={campaign.id}>{campaign.name} · {tr(campaign.status)}</li>)}</ul>:<p>{tr("No client campaigns for this brand.")}</p>)}
   </div>}</li>)}</ul>
 </section>;
}
