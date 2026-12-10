"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2} from "../../lib/x2-events-field";
import {Feedback} from "../events/X2Fields";
import {selectedLines,type SourceField} from "../../lib/y5-intelligence";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
type Preview={fields:SourceField[];rejected:{line:number;reason:string}[];sourceDigest:string};
type SectionReview={
 id:string;label:string;stale:boolean;lastReviewedAt:string|null;reviewHistory:{version:number;reviewedAt:string}[];
};
export default function ContextImportPanel({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const allowed=can(session,"company:view"),manage=can(session,"company:manage");
 const dates=useX2<{sections:SectionReview[];historyTruncated:boolean}>("company/context/review-dates",allowed);
 const [text,setText]=useState(""),[preview,setPreview]=useState<Preview|null>(null),[selected,setSelected]=useState<number[]>([]);
 const [format,setFormat]=useState<"TEXT"|"CSV">("TEXT");
 const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 if(!allowed)return <p role="alert">{tr("Company review permission required.")}</p>;
 async function run(save:boolean){
  setBusy(true);
  setError("");
  setMessage("");
  try{
   if(save&&preview){
    await apiJson("company/context/import/save",{method:"POST",body:{text,format,expectedVersion:version,
     selectedLines:selectedLines(preview.fields,selected),sourceDigest:preview.sourceDigest}});
    setMessage(tr("Draft saved. Open Company setup to send it for independent approval."));
    setPreview(null);
   }else{
    const p=await apiJson<Preview>("company/context/import/preview",{method:"POST",body:{text,format}});
    const state=await apiJson<{history:{version:number}[]}>("company/context");
    setVersion(Math.max(0,...state.history.map(h=>h.version)));
    setPreview(p);
    setSelected([]);
   }
  }catch(e){setError(e instanceof Error?e.message:tr("Import failed"));}
  finally{setBusy(false);}
 }
 const date=(value:string)=>locale==="ar"?new Date(value).toLocaleDateString("ar"):value;
 return <section className="alpha-card"><h3>{tr("Context import and review dates")}</h3><Feedback {...dates}/>
 {dates.data?.historyTruncated&&<p className="alpha-subtle">{tr("Review history covers the latest 100 approved revisions.")}</p>}
 {dates.data?.sections.map(s=><div key={s.id}>
  <p>{tr(s.label)} · {tr(s.stale?"Review due":"Reviewed")} · {s.lastReviewedAt?date(s.lastReviewedAt):tr("No review recorded")}</p>
  {s.reviewHistory?.length>1&&<details><summary>{tr("Earlier reviews")}</summary><ul>
   {s.reviewHistory.slice(1).map(review=><li key={review.version}>
    {tr("Revision")} {review.version} · <time dateTime={review.reviewedAt}>{date(review.reviewedAt)}</time>
   </li>)}
  </ul></details>}
 </div>)}
 {manage&&<>
 <label>{tr("Source format")} <select value={format} onChange={e=>{setFormat(e.target.value==="CSV"?"CSV":"TEXT");setPreview(null);}}>
  <option value="TEXT">{tr("Text or Markdown")}</option><option value="CSV">CSV</option>
 </select></label>
 <label>{tr(format==="CSV"?"CSV contents with field and value columns":"Authorized company text")}
  <textarea value={text} onChange={e=>{setText(e.target.value);setPreview(null);}}/>
 </label>
 <button disabled={busy||!text.trim()} onClick={()=>void run(false)}>{tr("Extract proposed fields")}</button>
 {preview&&<><p>{tr("Select the fields to save in the draft.")}</p>
 {preview.fields.map(f=><label key={f.line}><input type="checkbox" checked={selected.includes(f.line)}
 onChange={e=>setSelected(v=>e.target.checked?[...v,f.line]:v.filter(n=>n!==f.line))}/> {tr("Line")} {f.line}: {f.source}</label>)}
 {preview.rejected.map(f=><p key={f.line}>{tr("Line")} {f.line}: {f.reason}</p>)}
 {!preview.fields.length&&<p>{tr(format==="CSV"?"No valid fields in the CSV rows.":"No valid fields. Use headings or key: value lines.")}</p>}
 <button disabled={busy||!selected.length} onClick={()=>void run(true)}>{tr("Save selected fields as draft")}</button></>}</>}
 {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</section>;
}
