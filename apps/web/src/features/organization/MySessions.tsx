"use client";
import EmailSettings from "./EmailSettings";
import {humanError} from "../../lib/approvals-ui";
import {usePilotLanguage,usePilotMessages} from '../../lib/pilot-messages';
import {useCallback,useEffect,useState} from 'react';
import {apiJson,type WorkspaceSession} from '../../lib/workspace-session';
type Row={id:string;createdAt:string;expiresAt:string;current:boolean};
/** R5b (WF22): your signed-in sessions; end one you no longer use. Sessions last at most an hour. */
export default function MySessions(_:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const refresh=useCallback(async()=>{try{setRows(await apiJson<Row[]>('me/sessions'));}catch(e){setError(tr(humanError(e)));}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 return <section style={{marginTop:16}}><h2>{tr("Your sessions")}</h2>{error&&<p role="alert">{error}</p>}
  <ul>{rows.map(r=><li key={r.id}>{tr("Signed in")} {new Date(r.createdAt).toLocaleString(locale)}, {tr("ends")} {new Date(r.expiresAt).toLocaleTimeString(locale)}{r.current?" "+tr("(this browser)"):""}
   {!r.current&&<> <button type="button" disabled={busy} onClick={()=>{setBusy(true);void apiJson('me/sessions/'+encodeURIComponent(r.id)+'/revoke',{method:'POST'}).then(refresh,e=>setError(tr(humanError(e)))).finally(()=>setBusy(false));}}>{tr("End session")}</button></>}</li>)}</ul>
  {!rows.length&&!error&&<p>{tr("No active sessions.")}</p>}
  <EmailSettings language={locale}/>
 </section>;
}
