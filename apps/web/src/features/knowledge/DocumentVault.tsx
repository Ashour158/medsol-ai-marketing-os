"use client";
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field} from '../work/X1Fields';
import {fileToBase64,saveDownload} from '../../lib/y2-admin';
// Close-out Z5b
import {useWorkspaceOptions} from '../../lib/workspace-options';
import {vaultCanExtract,vaultIngestBody,vaultReviewLabel} from '../../lib/knowledge-studio';
import KnowledgeStudio from './KnowledgeStudio';
import {loadErrorMessage} from '../../lib/access-denied';
type FileRow={id:string;name:string;mime:string;size:number;status:string;version:number;review:{status:string;expiresAt:string|null}|null};
export default function DocumentVault({session}:{session:WorkspaceSession}){
 const view=can(session,'knowledge:view'),manage=can(session,'knowledge:manage');
 const x=useX1<{documents:FileRow[]}>('knowledge/documents/vault',view);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const agents=useWorkspaceOptions("agents",view);
 if(!view)return <p role="alert">You need knowledge viewing permission.</p>;
 return <><section className="alpha-card"><h3>Encrypted document vault</h3><Feedback {...x}/>
 <p>Documents are encrypted in local storage. Extracted text from supported files enters independent knowledge review.</p>
 {error&&<p role="alert">{error}</p>}
 {manage&&<label>Upload document<input disabled={busy} type="file" onChange={async e=>{
  const file=e.target.files?.[0];if(!file)return;
  setBusy(true);try{await apiJson('knowledge/documents/vault',{method:'POST',body:{
   name:file.name,mime:file.type||'text/plain',base64:await fileToBase64(file)}});await x.refresh();setError('');}
  catch(e){setError(loadErrorMessage(e));}finally{setBusy(false);}
 }}/></label>}
 {!x.data?.documents.length&&<p className="ui-empty">No stored documents.</p>}
 {x.data?.documents.map(i=><div key={i.id}><strong>{i.name}</strong> — {vaultReviewLabel(i.review?.status??i.status)} · {i.size} bytes
 {manage&&<><button onClick={async()=>{try{
  const result=await apiJson<{name:string;mime:string;base64:string}>('knowledge/documents/vault/'+i.id+'/download');
  saveDownload(result.name,result.mime,result.base64);
 }catch(e){setError(loadErrorMessage(e));}}}>Download</button>
 {i.status==='QUARANTINED'&&vaultCanExtract(i.mime)&&<details>
  <summary>Prepare document for independent review</summary>
  <Submit busy={x.busy} button="Submit for knowledge review" onSubmit={form=>void x.post(
   'knowledge/documents/vault/'+i.id+'/ingest',vaultIngestBody(i.version,form),
  )}>
   <label>Eligible agents after approval
    <select name="agent" multiple>{agents.data?.map(agent=><option key={agent.id} value={agent.id}>{agent.name}</option>)}</select>
   </label>
   <p>Leave agents blank to restrict access to reviewers. Agent-scoped documents require an expiry.</p>
   <Field name="expires" label="Expires (local time)" type="datetime-local" required={false}/>
  </Submit>
 </details>}</>}</div>)}</section><KnowledgeStudio session={session}/></>;
}
