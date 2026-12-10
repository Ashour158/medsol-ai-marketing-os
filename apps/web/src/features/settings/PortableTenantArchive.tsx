"use client";
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {saveDownload} from '../../lib/y2-admin';
import {Feedback} from '../work/X1Fields';

const base='admin/subscription/portable-export';
type Archive={id:string;name:string;size:number;createdAt:string;digest:string;manifest:{datasets:unknown[];files:unknown[]}};

export default function PortableTenantArchive({session}:{session:WorkspaceSession}){
 const allowed=can(session,'settings:manage');
 const archives=useX1<{archives:Archive[]}>(base,allowed);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 if(!allowed)return null;
 async function download(id:string){
  setBusy(true);
  setError('');
  try{
   const file=await apiJson<{name:string;mime:string;base64:string}>(base+'/'+encodeURIComponent(id));
   saveDownload(file.name,file.mime,file.base64);
  }catch(e){
   setError(e instanceof Error?e.message:'Could not download the archive');
  }finally{
   setBusy(false);
  }
 }
 return <section className="alpha-card">
  <h3>Portable tenant archive</h3>
  <p>Generate an encrypted-at-rest snapshot of tenant records and portable files. The download is a gzip archive with a checksum manifest.</p>
  <button type="button" disabled={archives.busy} onClick={()=>void archives.post(base,{})}>Create archive</button>
  <Feedback {...archives}/>
  {error&&<p role="alert">{error}</p>}
  {archives.data?.archives.length===0&&<p className="ui-empty">No portable archives have been generated.</p>}
  {archives.data?.archives.map(archive=><div key={archive.id}>
   <p>{archive.name} · {archive.manifest.datasets.length} datasets · {archive.manifest.files.length} files</p>
   <button type="button" disabled={busy} onClick={()=>void download(archive.id)}>Download archive</button>
  </div>)}
 </section>;
}
