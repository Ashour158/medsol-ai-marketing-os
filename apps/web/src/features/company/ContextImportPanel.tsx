"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2} from "../../lib/x2-events-field";
import {Feedback} from "../events/X2Fields";
import {selectedLines,type SourceField} from "../../lib/y5-intelligence";
type Preview={fields:SourceField[];rejected:{line:number;reason:string}[];sourceDigest:string};
type SectionReview={
 id:string;label:string;stale:boolean;lastReviewedAt:string|null;reviewHistory:{version:number;reviewedAt:string}[];
};
export default function ContextImportPanel({session}:{session:WorkspaceSession}){
 const allowed=can(session,"company:view"),manage=can(session,"company:manage");
 const dates=useX2<{sections:SectionReview[];historyTruncated:boolean}>("company/context/review-dates",allowed);
 const [text,setText]=useState(""),[preview,setPreview]=useState<Preview|null>(null),[selected,setSelected]=useState<number[]>([]);
 const [format,setFormat]=useState<"TEXT"|"CSV">("TEXT");
 const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 if(!allowed)return <p role="alert">Company review requires company:view.</p>;
 async function run(save:boolean){
  setBusy(true);
  setError("");
  setMessage("");
  try{
   if(save&&preview){
    await apiJson("company/context/import/save",{method:"POST",body:{text,format,expectedVersion:version,
     selectedLines:selectedLines(preview.fields,selected),sourceDigest:preview.sourceDigest}});
    setMessage("Native draft saved; use the company wizard to submit for independent approval.");
    setPreview(null);
   }else{
    const p=await apiJson<Preview>("company/context/import/preview",{method:"POST",body:{text,format}});
    const state=await apiJson<{history:{version:number}[]}>("company/context");
    setVersion(Math.max(0,...state.history.map(h=>h.version)));
    setPreview(p);
    setSelected([]);
   }
  }catch(e){setError(e instanceof Error?e.message:"Import failed");}
  finally{setBusy(false);}
 }
 return <section className="alpha-card"><h3>Context import and freshness</h3><Feedback {...dates}/>
 {dates.data?.historyTruncated&&<p className="alpha-subtle">Review history covers the latest 100 approved revisions.</p>}
 {dates.data?.sections.map(s=><div key={s.id}>
  <p>{s.label} · {s.stale?"Review due":"Reviewed"} · {s.lastReviewedAt??"No recorded review in this history"}</p>
  {s.reviewHistory?.length>1&&<details><summary>Earlier reviews</summary><ul>
   {s.reviewHistory.slice(1).map(review=><li key={review.version}>
    Revision {review.version} · <time dateTime={review.reviewedAt}>{review.reviewedAt}</time>
   </li>)}
  </ul></details>}
 </div>)}
 {manage&&<>
 <label>Source format <select value={format} onChange={e=>{setFormat(e.target.value==="CSV"?"CSV":"TEXT");setPreview(null);}}>
  <option value="TEXT">Text or Markdown</option><option value="CSV">CSV</option>
 </select></label>
 <label>{format==="CSV"?"CSV contents with field and value columns":"Authorized company text"}
  <textarea value={text} onChange={e=>{setText(e.target.value);setPreview(null);}}/>
 </label>
 <button disabled={busy||!text.trim()} onClick={()=>void run(false)}>Extract proposed fields</button>
 {preview&&<><p>Select each accepted field. Unselected fields are rejected; nothing is applied automatically.</p>
 {preview.fields.map(f=><label key={f.line}><input type="checkbox" checked={selected.includes(f.line)}
 onChange={e=>setSelected(v=>e.target.checked?[...v,f.line]:v.filter(n=>n!==f.line))}/> Line {f.line}: {f.source}</label>)}
 {preview.rejected.map(f=><p key={f.line}>Line {f.line}: {f.reason}</p>)}
 {!preview.fields.length&&<p>{format==="CSV"?"No valid fields in the CSV rows.":"No valid fields. Use headings or key: value lines."}</p>}
 <button disabled={busy||!selected.length} onClick={()=>void run(true)}>Save selected fields as draft</button></>}</>}
 {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</section>;
}
