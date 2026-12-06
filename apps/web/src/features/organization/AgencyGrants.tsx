"use client";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {localIsoDate} from "../../lib/local-date";
import {agencyGrantBody,DELEGABLE_ACTIONS,grantState,type AgencyGrantRow} from "../../lib/governed-actions-ui";

/** WF01, client side (owner administrators): which agencies may work on which of your brands. Non-publishing actions only. */
export default function AgencyGrants({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),{askReason}=useConfirmDialog();
 const manage=can(session,"users:manage")&&!session.brandScoped;
 const [rows,setRows]=useState<AgencyGrantRow[]|null>(null),[brands,setBrands]=useState<{id:string;name:string}[]>([]);
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{if(!manage)return;try{const [g,b]=await Promise.all([apiJson<AgencyGrantRow[]>("tenancy/agency-grants"),apiJson<{id:string;name:string}[]>("tenancy/brands")]);setRows(g);setBrands(b);}
  catch(e){setError(e instanceof Error?e.message:tr("Could not load agency access."));}},[manage]);
 useEffect(()=>{void load();},[load]);
 if(!manage)return null;
 const brandName=(id:string)=>brands.find(b=>b.id===id)?.name??id;
 const run=async(fn:()=>Promise<unknown>,done:string)=>{setBusy(true);setError("");setNotice("");try{await fn();setNotice(done);await load();}catch(e){setError(e instanceof Error?e.message:tr("Unable to save"));}finally{setBusy(false);}};
 const create=(ev:FormEvent<HTMLFormElement>)=>{ev.preventDefault();const f=new FormData(ev.currentTarget);
  const built=agencyGrantBody({agencyOrganizationId:String(f.get("agency")??""),brandId:String(f.get("brand")??""),actions:f.getAll("actions").map(String),expiresOn:String(f.get("expires")??"")});
  if(!built.ok){setError(tr(built.error));return;}
  void run(()=>apiJson("tenancy/agency-grants",{method:"POST",body:built.body}),tr("Agency access granted. It starts once the agency's administrator accepts it."));};
 const revoke=async(g:AgencyGrantRow)=>{const reason=await askReason(tr("Revoke this agency's access to")+" "+brandName(g.brandId)+"? "+tr("Explain why (at least 12 characters)."),12);
  if(reason)void run(()=>apiJson("tenancy/agency-grants/"+encodeURIComponent(g.id)+"/revoke",{method:"POST",body:{reason}}),tr("Agency access revoked."));};
 return <section className="ui-card" style={{marginTop:16}}><h2>{tr("Agency access to your brands")}</h2>
  <p className="ui-hint">{tr("Agencies can read or draft for the brands you choose, never publish. Access ends on the expiry date or when you revoke it.")}</p>
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{notice&&!error&&<p role="status" className="ui-feedback">{notice}</p>}
  {rows===null?<p role="status" className="ui-hint">{tr("Loading…")}</p>:!rows.length?<p className="ui-empty">{tr("No agency has access to your brands.")}</p>:
  <div className="ui-table-wrap"><table><thead><tr><th scope="col">{tr("Agency organization")}</th><th scope="col">{tr("Brand")}</th><th scope="col">{tr("Allowed actions")}</th><th scope="col">{tr("Expires")}</th><th scope="col">{tr("Status")}</th><th scope="col">{tr("Actions")}</th></tr></thead>
  <tbody>{rows.map(g=>{const state=grantState(g);return <tr key={g.id}><td>{g.agencyOrganizationId}</td><td>{brandName(g.brandId)}</td>
   <td>{g.actions.map(a=>tr(DELEGABLE_ACTIONS.find(d=>d.id===a)?.name??a)).join(", ")}</td><td>{new Date(g.expiresAt).toLocaleDateString()}</td><td>{tr(state)}</td>
   <td>{g.status==="ACTIVE"&&<button type="button" className="ui-btn" disabled={busy} onClick={()=>void revoke(g)}>{tr("Revoke")}</button>}</td></tr>;})}</tbody></table></div>}
  <form className="ui-form-stack" onSubmit={create}><h3>{tr("Grant an agency access")}</h3>
   <label>{tr("Agency organization ID")}<input name="agency" required maxLength={128}/></label>
   <label>{tr("Brand")}<select name="brand" required defaultValue=""><option value="" disabled>{tr("Choose a brand")}</option>{brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
   <fieldset><legend>{tr("Allowed actions")}</legend>{DELEGABLE_ACTIONS.map(a=><label key={a.id}><input type="checkbox" name="actions" value={a.id} defaultChecked={a.id==="CAMPAIGN_READ"}/> {tr(a.name)}</label>)}</fieldset>
   <label>{tr("Expires on (within 90 days)")}<input name="expires" type="date" required min={localIsoDate()}/></label>
   <div className="ui-actions"><button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>{tr("Grant access")}</button></div>
  </form></section>;
}
