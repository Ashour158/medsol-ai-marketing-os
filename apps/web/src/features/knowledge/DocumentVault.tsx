"use client";
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback} from '../work/X1Fields';
import {fileToBase64,saveDownload} from '../../lib/y2-admin';
type FileRow={id:string;name:string;mime:string;size:number;status:string;version:number};
export default function DocumentVault({session}:{session:WorkspaceSession}){
 const view=can(session,'knowledge:view'),manage=can(session,'knowledge:manage');
 const x=useX1<{documents:FileRow[]}>('knowledge/documents/vault',view);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 if(!view)return <p role="alert">You need knowledge viewing permission.</p>;
 return <section className="alpha-card"><h3>Encrypted document vault</h3><Feedback {...x}/>
 <p>Local encrypted storage. Text extraction enters knowledge review; PDF and DOCX extraction is not enabled.</p>
 {error&&<p role="alert">{error}</p>}
 {manage&&<label>Upload document<input disabled={busy} type="file" onChange={async e=>{
  const file=e.target.files?.[0];if(!file)return;
  setBusy(true);try{await apiJson('knowledge/documents/vault',{method:'POST',body:{
   name:file.name,mime:file.type||'text/plain',base64:await fileToBase64(file)}});await x.refresh();setError('');}
  catch(e){setError(String(e));}finally{setBusy(false);}
 }}/></label>}
 {!x.data?.documents.length&&<p>No stored documents.</p>}
 {x.data?.documents.map(i=><div key={i.id}><strong>{i.name}</strong> — {i.status} — {i.size} bytes
 {manage&&<><button onClick={async()=>{try{
  const result=await apiJson<{name:string;mime:string;base64:string}>('knowledge/documents/vault/'+i.id+'/download');
  saveDownload(result.name,result.mime,result.base64);
 }catch(e){setError(String(e));}}}>Download</button>
 {i.status==='QUARANTINED'&&i.mime.startsWith('text/')&&<button onClick={()=>void x.post(
 'knowledge/documents/vault/'+i.id+'/ingest',{expectedVersion:i.version})}>Submit text for knowledge review</button>}</>}</div>)}</section>;
}
