"use client";
import RecordSummary from "../shared/RecordSummary";
import {useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Connection={id:string;version:number;providerKey:string;destinationLabel:string;actualStatus:string;simulationStatus:string;approvalId:string|null;requestedBy:string|null;health:unknown};
type Data={catalog:{key:string;capability:string;verified:boolean}[];connections:Connection[]};
export default function ConnectionsCenter({session}:{session:WorkspaceSession}){
 const can=(p:string)=>session.permissions.some(x=>x===p),allowed=can("integrations:view"),manage=can("integrations:manage");
 const w=useX2<Data>("connections",allowed),p=useX2<{mode:string;budget:unknown}>("ai-providers",allowed);
 const [result,setResult]=useState<unknown>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 if(!allowed)return <p>Integration access required.</p>;
 async function benchmark(f:FormData){setBusy(true);setError("");try{setResult(await apiJson("ai-providers/benchmark",{method:"POST",body:{provider:"SIMULATION",model:val(f,"model"),allowFallback:false}}));}catch(e){setError(e instanceof Error?e.message:"Benchmark failed");}finally{setBusy(false);}}
 return <section className="ws-panel"><h2>Connections center</h2><p>Simulated capability catalog only. No credentials, provider verification, external network calls or live connections are created here. Register destinations through the existing integration workspace.</p><Feedback {...w}/>
 {w.data?.connections.map(c=><article key={c.id}><h3>{c.destinationLabel} — {c.providerKey}</h3><p>Actual: {label(c.actualStatus)} · Simulation: {label(c.simulationStatus)}</p>
 {manage&&c.actualStatus==="PENDING_VERIFICATION"&&c.simulationStatus==="NOT_CONNECTED"&&<button disabled={w.busy} onClick={()=>void w.post("connections/"+c.id+"/submit",{expectedVersion:c.version})}>Request simulation review</button>}
 {manage&&c.simulationStatus==="REQUESTED"&&c.approvalId&&c.requestedBy!==session.userId&&<Form busy={w.busy} button="Record independent simulation decision" onSubmit={f=>void w.post("connections/"+c.id+"/decide",{expectedVersion:c.version,approvalId:c.approvalId,decision:val(f,"decision"),rationale:val(f,"reason")})}><Select name="decision" title="Decision" options={["APPROVED","REJECTED"]}/><Area name="reason" title="Rationale"/></Form>}
 {c.health!=null&&<RecordSummary value={c.health}/>}{manage&&c.actualStatus!=="REVOKED"&&<Form busy={w.busy} button="Revoke registered destination" onSubmit={f=>void w.post("connections/"+c.id+"/revoke",{expectedVersion:c.version,reason:val(f,"reason")})}><Area name="reason" title="Revocation rationale"/></Form>}</article>)}
 <h3>Capability catalog</h3><ul>{w.data?.catalog.map(c=><li key={c.key}>{c.key} — {c.capability} (unverified)</li>)}</ul>
 <h3>AI provider simulation</h3><Feedback {...p}/><RecordSummary value={p.data?.budget}/>{manage&&<Form busy={busy} button="Run deterministic benchmark" onSubmit={f=>void benchmark(f)}><Field name="model" title="Sample model label"/></Form>}{error&&<p role="alert">{error}</p>}{result!=null&&<pre>{JSON.stringify(result,null,2)}</pre>}</section>;
}
