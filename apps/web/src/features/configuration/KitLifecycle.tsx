"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Select} from '../work/X1Fields';
type Kit={id:string;name:string;version:number};
type Installation={id:string;kitId:string;state:string;version:number;kitVersion:number;manifest:{services:{name:string}[];preserved:string[]}};
export default function KitLifecycle({session}:{session:WorkspaceSession}){
 const view=can(session,'config:view'),manage=can(session,'config:manage');
 const x=useX1<{catalog:Kit[];installations:Installation[]}>('admin/kits/installations',view);
 if(!view)return <p role="alert">You need configuration viewing permission.</p>;
 return <section className="alpha-card"><h3>Management kit lifecycle</h3><Feedback {...x}/>
 {!x.data?.installations.length&&<p className="ui-empty">No installed or submitted kits.</p>}
 {manage&&x.data&&<Submit busy={x.busy} button="Submit kit change for review" onSubmit={f=>{
  const kitId=String(f.get('kitId')),existing=x.data?.installations.find(i=>i.kitId===kitId);
  void x.post('admin/kits/installations',{kitId,action:String(f.get('action')),defaultAssigneeRole:String(f.get('role')),
   expectedVersion:existing?.version??0});
 }}><Select name="kitId" label="Kit" options={x.data.catalog.map(k=>({id:k.id,name:k.name+' · catalog version '+k.version}))}/>
 <Select name="action" label="Action" options={['INSTALL','UPGRADE','UNINSTALL'].map(id=>({id,name:id.toLowerCase()}))}/>
 <Field name="role" label="Active assignee role"/></Submit>}
 {x.data?.installations.map(i=><div key={i.id}><strong>{x.data?.catalog.find(kit=>kit.id===i.kitId)?.name??i.kitId} · {i.state.replaceAll('_',' ').toLowerCase()}</strong>
 {i.kitVersion>0&&<p>Installed version {i.kitVersion}</p>}
 {!!i.manifest.services.length&&<ul>{i.manifest.services.map(service=><li key={service.name}>{service.name}</li>)}</ul>}
 {!!i.manifest.preserved.length&&<p>Preserved {i.manifest.preserved.length} tenant changes and safety settings.</p>}
 {manage&&i.state==='IN_REVIEW'&&<Submit busy={x.busy} button="Decide independently" onSubmit={f=>void x.post(
 'admin/kits/installations/'+i.id+'/decide',{expectedVersion:i.version,decision:f.get('decision'),rationale:f.get('reason')})}>
 <Select name="decision" label="Decision" options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
 <Field name="reason" label="Rationale"/></Submit>}</div>)}</section>;
}
