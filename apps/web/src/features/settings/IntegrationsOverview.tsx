"use client";
import {useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {usePilotMessages} from '../../lib/pilot-messages';
import {humanize} from '../../lib/ui-format';
import LiveConnectorsCard from '../integrations/LiveConnectorsCard';
type Item={id:string;provider:string;status:string;lastHealth:string|null;simulated:boolean};
export default function IntegrationsOverview({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [items,setItems]=useState<Item[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[revision,setRevision]=useState(0);const view=can(session,'integrations:view');
 useEffect(()=>{let live=true;setItems([]);setError('');if(!view)return;setLoading(true);apiJson<{destinations:Item[];tools:Item[]}>('admin/integrations-overview').then(r=>{if(live)setItems([...r.destinations,...r.tools]);}).catch(()=>{if(live)setError(tr("Integrations could not be loaded. Select Refresh to try again."));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[session.organizationId,session.userId,view,revision,tr]);
 if(!view)return <p className="ui-empty">{tr("Integration viewing permission required.")}</p>;
 return <section className="ui-page"><header className="ui-page-head"><h2>{tr("Integration inventory")}</h2><p className="ui-hint">{tr("Read-only registrations. No credentials, connection changes or external calls.")}</p></header>
 <p className="ui-feedback" role="note"><span className="ui-badge ui-badge-sim">{tr("SIMULATION")}</span> {tr("Nothing here is connected to a live account. Posting, sending and ad spend stay off (externalEffectsAuthorized: false).")}</p>
 <div className="ui-actions"><button type="button" className="ui-btn" disabled={loading} onClick={()=>setRevision(x=>x+1)}>{tr("Refresh")}</button></div>
 {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{loading&&<p role="status" className="ui-hint">{tr("Loading…")}</p>}
 {items.length>0&&<div className="ui-table-wrap"><table><thead><tr><th scope="col">{tr("Provider")}</th><th scope="col">{tr("Status")}</th><th scope="col">{tr("Last health evidence")}</th><th scope="col">{tr("Mode")}</th></tr></thead><tbody>{items.map(i=><tr key={i.id}><td>{i.provider}</td><td>{tr(humanize(i.status))}</td><td>{i.lastHealth??tr('Not available')}</td><td><span className={'ui-badge'+(i.simulated?' ui-badge-sim':'')}>{i.simulated?tr('Simulated / unverified'):tr('Observed')}</span></td></tr>)}</tbody></table></div>}
 {!items.length&&!loading&&!error&&<p className="ui-empty">{tr("No integration registrations. Nothing is connected yet, which is expected during the pilot.")}</p>}<LiveConnectorsCard session={session}/></section>;
}
