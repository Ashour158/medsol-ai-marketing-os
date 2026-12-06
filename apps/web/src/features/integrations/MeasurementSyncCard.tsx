"use client";
import {useEffect,useState,type FormEvent} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {defaultSyncPeriod,MEASUREMENT_CONNECTOR_IDS,MEASUREMENT_CONNECTOR_LABEL,measurementAccountsFor,measurementSyncBody,syncSummary,type MeasurementSyncResult} from "../../lib/governed-actions-ui";

/** E16/E20/WF65: on-demand, read-only measurement sync. Off by default: the API returns block reasons and records nothing.
 * Accounts come only from the company setting integrations.measurementAccounts, which an operator registers in Settings → Safety. */
export default function MeasurementSyncCard({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),allowed=can(session,"campaign:edit");
 const [connectorId,setConnectorId]=useState<string>(MEASUREMENT_CONNECTOR_IDS[0]);
 const [registered,setRegistered]=useState<unknown>(undefined),[settingsError,setSettingsError]=useState("");
 const [result,setResult]=useState<{blocked:boolean;lines:string[]}|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const period=defaultSyncPeriod();
 useEffect(()=>{let live=true;if(!allowed)return;apiJson<{values:Record<string,unknown>}>("admin/settings?scope=ORGANIZATION&ref=")
  .then(d=>{if(live)setRegistered(d.values["integrations.measurementAccounts"]??[]);})
  .catch(()=>{if(live){setRegistered([]);setSettingsError(tr("Registered measurement accounts could not be read. You need permission to view company settings."));}});
  return()=>{live=false;};},[allowed]);
 if(!allowed)return null;
 const accounts=measurementAccountsFor(registered,connectorId);
 const submit=(ev:FormEvent<HTMLFormElement>)=>{ev.preventDefault();const f=new FormData(ev.currentTarget);
  const built=measurementSyncBody({connectorId,periodStart:String(f.get("start")??""),periodEnd:String(f.get("end")??""),account:String(f.get("account")??"")});
  if(!built.ok){setError(tr(built.error));return;}
  setBusy(true);setError("");setResult(null);
  apiJson<MeasurementSyncResult>("performance/connector-sync",{method:"POST",body:built.body}).then(r=>setResult(syncSummary(r)),e=>setError(e instanceof Error?e.message:tr("Unable to save"))).finally(()=>setBusy(false));};
 return <article className="ui-card"><h3>{tr("Measurement sync")}</h3>
  <p className="ui-hint">{tr("Reads campaign results from a measurement provider for a past period. Read-only: nothing is posted or spent. Results wait for an independent review before they count.")}</p>
  <form className="ui-form-stack" onSubmit={submit}>
   <label>{tr("Connector")}<select name="connector" value={connectorId} onChange={e=>{setConnectorId(e.target.value);setResult(null);}}>{MEASUREMENT_CONNECTOR_IDS.map(id=><option key={id} value={id}>{MEASUREMENT_CONNECTOR_LABEL[id]}</option>)}</select></label>
   <label>{tr("Registered account")}<select name="account" required disabled={!accounts.length} defaultValue="" key={connectorId}><option value="" disabled>{accounts.length?tr("Choose an account"):tr("No registered accounts")}</option>{accounts.map(a=><option key={a} value={a}>{a}</option>)}</select></label>
   {registered!==undefined&&!accounts.length&&<p className="ui-hint" role="note">{tr("No account is registered for this connector. An operator must register measurement accounts in Settings → Safety before you can sync.")}</p>}
   {settingsError&&<p className="ui-hint" role="note">{settingsError}</p>}
   <label>{tr("From")}<input name="start" type="date" required defaultValue={period.periodStart}/></label>
   <label>{tr("To")}<input name="end" type="date" required defaultValue={period.periodEnd}/></label>
   <div className="ui-actions"><button type="submit" className="ui-btn ui-btn-primary" disabled={busy||!accounts.length}>{busy?tr("Syncing…"):tr("Sync results")}</button></div>
  </form>
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}
  {result&&<div role="status" className={result.blocked?"ui-feedback ui-feedback-error":"ui-feedback"}><strong>{result.blocked?tr("Not synced: this connector is switched off."):tr("Sync recorded.")}</strong>
   <ul>{result.lines.map(line=><li key={line}>{tr(line)}</li>)}</ul></div>}
 </article>;
}
