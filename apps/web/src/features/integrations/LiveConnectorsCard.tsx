"use client";
import {useEffect,useState} from 'react';
import {apiJson,type WorkspaceSession} from '../../lib/workspace-session';
import {usePilotMessages} from '../../lib/pilot-messages';
import {connectorState,enableSteps,STATE_LABEL,type LiveConnectorRow,type LiveConnectorsResponse} from '../../lib/live-connectors';
/** E16: read-only status of real provider connectors. Credentials are never shown; only whether one is configured. */
export default function LiveConnectorsCard({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),view=session.permissions.includes('integrations:view');
 const [rows,setRows]=useState<LiveConnectorRow[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 useEffect(()=>{let live=true;setRows([]);setError('');if(!view)return;setLoading(true);apiJson<LiveConnectorsResponse>('integrations/live-connectors').then(r=>{if(live)setRows(r.connectors);}).catch(()=>{if(live)setError(tr('Live connector status could not be loaded.'));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[session.organizationId,session.userId,view,tr]);
 if(!view)return null;
 return <article className="ui-card"><h3>{tr('Live connectors')}</h3>
 <p className="ui-hint">{tr('Real provider connections. Each one stays off until the deployment allows external effects, the operator enables it, its credential is configured on the server, your company global stop is off, and your company allows it.')}</p>
 {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{loading&&<p role="status" className="ui-hint">{tr('Loading…')}</p>}
 {rows.length>0&&<div className="ui-table-wrap"><table><thead><tr><th scope="col">{tr('Connector')}</th><th scope="col">{tr('Effect')}</th><th scope="col">{tr('State')}</th><th scope="col">{tr('Why it is blocked')}</th><th scope="col">{tr('How to enable')}</th></tr></thead><tbody>{rows.map(c=>{const s=connectorState(c);return <tr key={c.id}><td>{c.name}<br/><span className="ui-hint">{c.id}</span></td><td>{c.effect==='WRITE'?tr('Sends or posts'):tr('Reads only')}</td><td><span className={'ui-badge'+(s==='LIVE'?'':' ui-badge-sim')}>{tr(STATE_LABEL[s])}</span></td><td>{c.blocks.length?<ul>{c.blocks.map(b=><li key={b.code}>{tr(b.text)}</li>)}</ul>:tr('Nothing is blocking this connector.')}</td><td>{enableSteps(c).length?<ul>{enableSteps(c).map(x=><li key={x}>{tr(x)}</li>)}</ul>:'—'}</td></tr>;})}</tbody></table></div>}
 <p className="ui-hint">{tr('Company allow-list and global stop:')} <a href="/app/settings">{tr('Settings')}</a>. {tr('To switch everything off instantly, turn the company global stop back on.')}</p></article>;
}
