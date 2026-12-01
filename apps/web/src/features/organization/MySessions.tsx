"use client";
import {useCallback,useEffect,useState} from 'react';
import {apiJson,type WorkspaceSession} from '../../lib/workspace-session';
type Row={id:string;createdAt:string;expiresAt:string;current:boolean};
/** R5b (WF22): your signed-in sessions; end one you no longer use. Sessions last at most an hour. */
export default function MySessions(_:{session:WorkspaceSession}){
 const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const refresh=useCallback(async()=>{try{setRows(await apiJson<Row[]>('me/sessions'));}catch(e){setError(e instanceof Error?e.message:String(e));}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 return <section style={{marginTop:16}}><h2>Your sessions</h2>{error&&<p role="alert">{error}</p>}
  <ul>{rows.map(r=><li key={r.id}>Signed in {new Date(r.createdAt).toLocaleString()}, ends {new Date(r.expiresAt).toLocaleTimeString()}{r.current?' (this browser)':''}
   {!r.current&&<> <button disabled={busy} onClick={()=>{setBusy(true);void apiJson('me/sessions/'+encodeURIComponent(r.id)+'/revoke',{method:'POST'}).then(refresh,e=>setError(e instanceof Error?e.message:String(e))).finally(()=>setBusy(false));}}>End session</button></>}</li>)}</ul>
  {!rows.length&&!error&&<p>No active sessions.</p>}
 </section>;
}
