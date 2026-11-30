"use client";
import {useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
type Item={id:string;provider:string;status:string;lastHealth:string|null;simulated:boolean};
export default function IntegrationsOverview({session}:{session:WorkspaceSession}){
 const [items,setItems]=useState<Item[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[revision,setRevision]=useState(0);const view=can(session,'integrations:view');
 useEffect(()=>{let live=true;setItems([]);setError('');if(!view)return;setLoading(true);apiJson<{destinations:Item[];tools:Item[]}>('admin/integrations-overview').then(r=>{if(live)setItems([...r.destinations,...r.tools]);}).catch(e=>{if(live)setError(String(e));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[session.organizationId,session.userId,view,revision]);
 if(!view)return <p>Integration viewing permission required.</p>;return <section><h2>Integration inventory</h2><p>Read-only registrations. No credentials, connection changes or external calls.</p><button onClick={()=>setRevision(x=>x+1)}>Refresh</button>{error&&<p role="alert">{error}</p>}{loading&&<p role="status">Loading…</p>}<table><thead><tr><th>Provider</th><th>Status</th><th>Last health evidence</th><th>Mode</th></tr></thead><tbody>{items.map(i=><tr key={i.id}><td>{i.provider}</td><td>{i.status}</td><td>{i.lastHealth??'Not available'}</td><td>{i.simulated?'Simulated / unverified':'Observed'}</td></tr>)}</tbody></table>{!items.length&&!loading&&<p>No integration registrations.</p>}</section>;
}
