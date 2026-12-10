"use client";
import {type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area} from "../events/X2Fields";
type Snapshot={id:string;version:number;url:string;findings:{findings:string[]};taskId:string|null;createdAt:string};
export default function WebsiteMaintenance({session}:{session:WorkspaceSession}){
 const can=(p:string)=>session.permissions.some(x=>x===p),allowed=can("web:view"),manage=can("web:manage"),w=useX2<{snapshots:Snapshot[]}>("web",allowed);
 if(!allowed)return <p>Website access required.</p>;
 return <section className="ws-panel"><h2>Website maintenance</h2><p>Static checks on supplied HTML only. No crawling, link verification or publishing.</p><Feedback {...w}/>{manage&&<Form busy={w.busy} button="Check supplied snapshot" onSubmit={f=>void w.post("web/snapshots",{url:val(f,"url"),html:val(f,"html"),ownedAttestation:f.get("owned")==="on"})}><Field name="url" title="Owned HTTPS page URL" type="url"/><Area name="html" title="Authorized HTML source (never executed)"/><label><input type="checkbox" name="owned" required/> I own or am authorized to use this snapshot</label></Form>}
 {w.data?.snapshots.map(s=><article key={s.id}><h3>{s.url}</h3><p>{s.createdAt}</p><ul>{s.findings.findings.map(f=><li key={f}>{label(f)}</li>)}</ul>{s.taskId?<p>Human task: {s.taskId}</p>:manage&&can("tasks:manage")&&s.findings.findings.length>0&&<Form busy={w.busy} button="Accept findings as my task" onSubmit={f=>void w.post("web/snapshots/"+s.id+"/task",{expectedVersion:s.version,assignee:session.userId,estimateMinutes:num(f,"minutes")})}><Field name="minutes" title="Estimated minutes" type="number" min={15} max={24000} value={60}/></Form>}</article>)}</section>;
}
