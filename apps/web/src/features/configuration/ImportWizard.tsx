"use client";
import RecordSummary from "../shared/RecordSummary";
import StructuredJson from "../shared/StructuredJson";
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Area,Select,Field} from '../work/X1Fields';
import {previewLabel} from "../../lib/structured-form";
import {batchCount,importPreviewPath,parseObject} from '../../lib/y2-admin';
import {loadErrorMessage} from "../../lib/access-denied";
type Import={id:string;kind:string;status:string;version:number;rowCount:number};
export default function ImportWizard({session}:{session:WorkspaceSession}){
 const view=can(session,'config:view'),manage=can(session,'config:manage');
 const x=useX1<{imports:Import[];fields:Record<string,string[]>}>('admin/imports',view);
 const [kind,setKind]=useState('PRODUCT'),[report,setReport]=useState<unknown>(null),[error,setError]=useState('');
 if(!view)return <p role="alert">You need configuration viewing permission.</p>;
 async function run(path:string,body:unknown){
  try{
   setReport(await apiJson(path,body===undefined?undefined:{method:'POST',body}));
   setError('');
   if(body!==undefined)await x.refresh();
  }
  catch(e){setError(loadErrorMessage(e));}
 }
 return <section className="alpha-card"><h3>Master-data import</h3><Feedback {...x}/>{error&&<p role="alert">{error}</p>}
 <p>Stage up to 10,000 rows and review them in batches of 100. Contact consent records are simulated.</p>
 <p>For explicit updates, map both targetId and expectedVersion. Use the latest consent sequence for a synthetic contact.</p>
 {manage&&<Submit busy={x.busy} button="Stage import" onSubmit={f=>{
  try{void run('admin/imports',{kind,csv:String(f.get('csv')),mapping:parseObject(String(f.get('mapping')))});}
  catch(e){setError(loadErrorMessage(e));}
 }}><label>Dataset<select value={kind} onChange={e=>setKind(e.target.value)}>
 {['PRODUCT','CONTACT','EVENT'].map(k=><option key={k}>{k}</option>)}</select></label>
 <p>Required mapped fields: {x.data?.fields[kind]?.join(', ')}</p>
 <StructuredJson key={kind} name="mapping" label="Column mapping" initial={{}} schema={{
  fields:Object.fromEntries([...(x.data?.fields[kind]??[]),"targetId","expectedVersion"].map(name=>[name,{label:previewLabel(name)+" CSV heading"}])),
 }}/><Area name="csv" label="CSV contents"/></Submit>}
 {!x.data?.imports.length&&<p className="ui-empty">No import sessions.</p>}
 {x.data?.imports.map(i=><div key={i.id}><strong>{i.kind} — {i.status} — {i.rowCount} rows</strong>
 {manage&&<Submit busy={x.busy} button="Preview batch" onSubmit={f=>void run(importPreviewPath(i.id,Number(f.get('batch'))),undefined)}>
 <Field name="batch" label="Batch index" type="number" min={0} max={batchCount(i.rowCount)-1} value={0}/>
 </Submit>}
 {manage&&<Submit busy={x.busy} button="Run reviewed import action" onSubmit={f=>void run('admin/imports/'+i.id+'/action',{
  expectedVersion:i.version,action:f.get('action'),decision:f.get('decision'),rationale:f.get('reason'),batch:Number(f.get('batch'))})}>
 <Select name="action" label="Action" options={['SUBMIT','DECIDE','COMMIT'].map(id=>({id,name:id.toLowerCase()}))}/>
 <Select name="decision" label="Review decision" options={['APPROVED','REJECTED'].map(id=>({id,name:id.toLowerCase()}))}/>
 <Field name="reason" label="Review rationale" required={false}/>
 <Field name="batch" label={'Batch index (0–'+(batchCount(i.rowCount)-1)+')'} type="number" min={0}/></Submit>}</div>)}
 {report!==null&&<RecordSummary value={report}/>}</section>;
}
