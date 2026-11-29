"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Select} from '../work/X1Fields';
type Kit={id:string;name:string;version:number};
type Installation={id:string;kitId:string;state:string;version:number;manifest:unknown};
export default function KitLifecycle({session}:{session:WorkspaceSession}){
 const view=can(session,'config:view'),manage=can(session,'config:manage');
 const x=useX1<{catalog:Kit[];installations:Installation[]}>('admin/kits/installations',view);
 if(!view)return <p role="alert">You need configuration viewing permission.</p>;
 return <section className="alpha-card"><h3>Management kit lifecycle</h3><Feedback {...x}/>
 {!x.data?.installations.length&&<p>No installed or submitted kits.</p>}
 {manage&&x.data&&<Submit busy={x.busy} button="Request kit installation" onSubmit={f=>{
  const kitId=String(f.get('kitId')),existing=x.data?.installations.find(i=>i.kitId===kitId);
  void x.post('admin/kits/installations',{kitId,action:String(f.get('action')),defaultAssigneeRole:String(f.get('role')),
   expectedVersion:existing?.version??0});
 }}><Select name="kitId" label="Kit" options={x.data.catalog.map(k=>({id:k.id,name:k.name}))}/>
 <Select name="action" label="Action" options={['INSTALL','UPGRADE','UNINSTALL'].map(id=>({id,name:id.toLowerCase()}))}/>
 <Field name="role" label="Active assignee role"/></Submit>}
 {x.data?.installations.map(i=><div key={i.id}><strong>{i.kitId} — {i.state}</strong>
 <pre>{JSON.stringify(i.manifest,null,2)}</pre>
 {manage&&i.state==='IN_REVIEW'&&<Submit busy={x.busy} button="Decide independently" onSubmit={f=>void x.post(
 'admin/kits/installations/'+i.id+'/decide',{expectedVersion:i.version,decision:f.get('decision'),rationale:f.get('reason')})}>
 <Select name="decision" label="Decision" options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
 <Field name="reason" label="Rationale"/></Submit>}</div>)}</section>;
}
