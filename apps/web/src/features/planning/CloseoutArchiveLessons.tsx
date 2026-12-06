"use client";
import {useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {archiveSummary,canSendLessons,type CloseoutArchive} from "../../lib/governed-actions-ui";

/** Y3 close-out: build the audited archive bundle, and send accepted lessons to the knowledge base (reviewers only). */
export default function CloseoutArchiveLessons({session,closeout,onChanged}:{session:WorkspaceSession;closeout:{id:string;status:string;version:number};onChanged?:()=>void}){
 const tr=usePilotMessages();
 const [archive,setArchive]=useState<string[]|null>(null),[notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 if(!can(session,"budget:manage"))return null;
 const base="plans/closeouts/"+encodeURIComponent(closeout.id)+"/";
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(e instanceof Error?e.message:tr("Unable to save"));}finally{setBusy(false);}};
 return <div className="ui-form-stack">
  <div className="ui-actions">
   <button type="button" className="ui-btn" disabled={busy} onClick={()=>void run(async()=>{setArchive(archiveSummary(await apiJson<CloseoutArchive>(base+"archive",{method:"POST",body:{}})));setNotice(tr("Archive record created."));})}>{tr("Archive closeout")}</button>
   {canSendLessons(closeout.status,session.permissions)&&<button type="button" className="ui-btn" disabled={busy} onClick={()=>void run(async()=>{
    const r=await apiJson<{replayed:boolean}>(base+"lessons",{method:"POST",body:{expectedVersion:closeout.version}});
    setNotice(r.replayed?tr("These lessons are already in the knowledge base."):tr("Lessons added to the knowledge base for reviewers."));onChanged?.();})}>{tr("Add lessons to knowledge base")}</button>}
  </div>
  {closeout.status!=="REVIEW_ACCEPTED"&&<p className="ui-hint">{tr("Lessons can be added to the knowledge base after the closeout is accepted in review.")}</p>}
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{notice&&!error&&<p role="status" className="ui-feedback">{notice}</p>}
  {archive&&<ul>{archive.map(line=><li key={line}>{tr(line)}</li>)}</ul>}
 </div>;
}
