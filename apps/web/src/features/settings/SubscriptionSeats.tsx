"use client";
// Close-out Z6b
import PortableTenantArchive from './PortableTenantArchive';
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Area,Select} from '../work/X1Fields';
import {parseObject} from '../../lib/y2-admin';
type Entitlement={plan:string;seatLimit:number;version:number;features:object};
type Deletion={id:string;version:number;status:string;notBefore:string};
export default function SubscriptionSeats({session}:{session:WorkspaceSession}){
 const view=can(session,'settings:view'),manage=can(session,'settings:manage');
 const x=useX1<{entitlement:Entitlement|null;occupied:number}>('admin/subscription',view);
 const d=useX1<{requests:Deletion[]}>('admin/subscription/deletion',manage);
 const [error,setError]=useState('');
 if(!view)return <p role="alert">You need settings viewing permission.</p>;
 return <><section className="alpha-card"><h3>Internal subscription and offboarding</h3><Feedback {...x}/>
 <p>Occupied seats: {x.data?.occupied??'—'} / {x.data?.entitlement?.seatLimit??'not configured'}</p>
 <p>No billing or actual deletion is performed.</p>{error&&<p role="alert">{error}</p>}
 {manage&&x.data&&<Submit busy={x.busy} button="Save internal entitlement" onSubmit={f=>{
  try{void x.post('admin/subscription',{plan:f.get('plan'),seatLimit:Number(f.get('limit')),
   features:parseObject(String(f.get('features'))),expectedVersion:x.data?.entitlement?.version??0});}
  catch(e){setError(String(e));}
 }}><Field name="plan" label="Plan name"/><Field name="limit" label="Seat limit" type="number" min={1}/>
 <Area name="features" label="Internal feature flags (JSON object)"/></Submit>}
 {manage&&<><button onClick={async()=>{try{
  const data=await apiJson('admin/subscription/export',{method:'POST',body:{}});
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='tenant-export.json';a.click();URL.revokeObjectURL(url);
 }catch(e){setError(String(e));}}}>Download bounded tenant export</button>
 <Feedback {...d}/><Submit busy={d.busy} button="Request scheduled deletion" onSubmit={f=>void d.post(
 'admin/subscription/deletion',{reason:f.get('reason')})}><Area name="reason" label="Deletion rationale"/></Submit>
 {d.data?.requests.map(i=><div key={i.id}>{i.status} — not before {i.notBefore}
 {i.status==='IN_REVIEW'&&<Submit busy={d.busy} button="Decide independently" onSubmit={f=>void d.post(
 'admin/subscription/deletion/'+i.id+'/decide',{expectedVersion:i.version,decision:f.get('decision'),rationale:f.get('reason')})}>
 <Select name="decision" label="Decision" options={['APPROVED','REJECTED'].map(id=>({id,name:id.toLowerCase()}))}/>
 <Field name="reason" label="Rationale"/></Submit>}</div>)}</>}</section><PortableTenantArchive session={session}/></>;
}
