"use client";
import {useCallback,useEffect,useState} from "react";
import {apiJson} from "../../lib/workspace-session";
import {STAGE_LABELS,STATUS_LABELS,profileLabel,type CompileReport,type Draft} from "../../lib/workflow-studio";

export type Release={id:string;blueprintId:string;revision:number;digest:string;status:string;stepCount:number;signatureTrusted:boolean;createdBy:string;approvedBy:string|null};
export type Overview={drafts:Draft[];releases:Release[];releasesVisible:boolean;runtime:{offlineDagExecutionEnabled:boolean;trustedSignerConfigured:boolean;signerKeyId:string|null}};

/** Loads GET /marketing/studio with loading and error state. */
export function useStudio(enabled:boolean){
 const [data,setData]=useState<Overview|null>(null),[error,setError]=useState<string|null>(null);
 const reload=useCallback(async()=>{try{setData(await apiJson<Overview>("studio"));setError(null);}catch(e){setError((e as Error).message);}},[]);
 useEffect(()=>{if(enabled)void reload();},[enabled,reload]);
 return{data,error,reload};
}

/** Compile pipeline result: one row per blueprint stage, then the package to sign offline. */
export function CompileReportView({report}:{report:CompileReport}){
 return <div style={{marginTop:12}}>
  <p><strong>{profileLabel(report.executableProfile)}</strong></p>
  <table className="alpha-table"><thead><tr><th>Stage</th><th>Result</th><th>Findings</th></tr></thead><tbody>
   {report.stages.map(s=><tr key={s.stage}><td>{STAGE_LABELS[s.stage]??s.stage}</td><td>{STATUS_LABELS[s.status]}</td>
    <td>{s.issues.length?s.issues.map((i,n)=><div key={n}>{i.nodeId?<code>{i.nodeId}</code>:null} {i.detail}</div>):"—"}</td></tr>)}
  </tbody></table>
  <p className="alpha-subtle">{report.estimate.steps} steps · {report.estimate.agentTasks} agent tasks · {report.estimate.humanReviews} human reviews ·
   up to {report.estimate.maxAgentSeconds}s of agent time · no model calls (deterministic offline profile)</p>
  {report.digest&&<details><summary>Package for offline signing</summary>
   <p>Give the signature payload below to your trusted key holder. The studio never signs or releases anything.</p>
   <label>Digest<input readOnly value={report.digest}/></label>
   <label>Signature payload<textarea readOnly rows={2} value={report.signaturePayload??""}/></label>
   <label>Manifest (JSON)<textarea readOnly rows={6} value={JSON.stringify(report.manifest,null,1)}/></label>
   <ol>{report.releaseSteps.map(s=><li key={s}>{s}</li>)}</ol>
  </details>}
 </div>;
}

export function Message({msg}:{msg:{ok:boolean;text:string}|null}){
 return msg?<p role={msg.ok?"status":"alert"}>{msg.text}</p>:null;
}
