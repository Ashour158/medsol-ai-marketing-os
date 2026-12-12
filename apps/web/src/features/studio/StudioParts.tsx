"use client";
import {useCallback,useEffect,useState} from "react";
import {LoadingList} from "../shared/WorkspaceFields";
import {AccessDeniedPanel} from "../shared/AccessDenied";
import {isAccessDenied} from "../../lib/access-denied";
import {userFacingError} from "../../components/sanctuary/screen-state";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson} from "../../lib/workspace-session";
import {STAGE_LABELS,STATUS_LABELS,profileLabel,type CompileReport,type Draft} from "../../lib/workflow-studio";

export type Release={id:string;blueprintId:string;revision:number;digest:string;status:string;stepCount:number;signatureTrusted:boolean;createdBy:string;approvedBy:string|null};
export type Overview={drafts:Draft[];releases:Release[];releasesVisible:boolean;runtime:{offlineDagExecutionEnabled:boolean;trustedSignerConfigured:boolean;signerKeyId:string|null}};

/** Loads GET /marketing/studio with loading and error state. The failure is kept as the thrown value, not as its
 * message: flattening it to a string destroys the ApiError type, and then no surface can tell a permission refusal
 * from a transport failure ("TypeError: fetch failed"). The surface decides what to show. */
export function useStudio(enabled:boolean){
 const [data,setData]=useState<Overview|null>(null),[error,setError]=useState<unknown>(null);
 const [loading,setLoading]=useState(enabled);
 const reload=useCallback(async()=>{
  setLoading(true);
  try{setData(await apiJson<Overview>("studio"));setError(null);}
  catch(e){setError(e);}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{if(enabled)void reload();},[enabled,reload]);
 return{data,error,reload,loading};
}

/** Compile pipeline result: one row per blueprint stage, then the package to sign offline. */
export function CompileReportView({report}:{report:CompileReport}){
 return <div className="ui-form-stack">
  <p><strong>{profileLabel(report.executableProfile)}</strong></p>
  {!report.stages.length?<p className="ui-empty">No compile stages to show.</p>:<table className="alpha-table"><thead><tr><th>Stage</th><th>Result</th><th>Findings</th></tr></thead><tbody>
   {report.stages.map(s=><tr key={s.stage}><td>{STAGE_LABELS[s.stage]??s.stage}</td><td><span className={"ui-badge ui-stage-"+s.status.toLowerCase()}>{STATUS_LABELS[s.status]}</span></td>
    <td>{s.issues.length?s.issues.map((i,n)=><div key={n}>{i.nodeId?<code>{i.nodeId}</code>:null} {i.detail}</div>):"—"}</td></tr>)}
  </tbody></table>}
  <p className="alpha-subtle">{report.estimate.steps} steps · {report.estimate.agentTasks} agent tasks · {report.estimate.humanReviews} human reviews ·
   up to {report.estimate.maxAgentSeconds}s of agent time · no model calls (deterministic offline profile)</p>
  {report.digest&&<details className="ui-fieldset"><summary>Advanced: view the offline signing package</summary>
   <p>Give the signature payload below to your trusted key holder. The studio never signs or releases anything.</p>
   <label>Digest<input readOnly value={report.digest}/></label>
   <label>Signature payload<textarea readOnly rows={2} value={report.signaturePayload??""}/></label>
   <label>Manifest (JSON)<textarea readOnly rows={6} value={JSON.stringify(report.manifest,null,1)}/></label>
   <ol>{report.releaseSteps.map(s=><li key={s}>{s}</li>)}</ol>
  </details>}
 </div>;
}

export function Message({msg}:{msg:{ok:boolean;text:string}|null}){
 return msg?<p className={"ui-feedback"+(msg.ok?"":" ui-feedback-error")} role={msg.ok?"status":"alert"}>{msg.text}</p>:null;
}

export function StudioLoading({loading,error,retry}:{loading:boolean;error:unknown;retry:()=>Promise<void>}){
 const tr=usePilotMessages();
 if(isAccessDenied(error))return <AccessDeniedPanel title="Studio"/>;
 if(error)return <div role="alert" className="ui-feedback ui-feedback-error">
  {tr(userFacingError(error,"Something went wrong"))} <button type="button" className="ui-btn" onClick={()=>void retry()}>{tr("Reload")}</button>
 </div>;
 if(loading)return <LoadingList label="Loading Studio"/>;
 return <p className="ui-empty">There is no workspace data to show.</p>;
}
