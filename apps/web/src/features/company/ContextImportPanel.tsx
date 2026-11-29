"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2} from "../../lib/x2-events-field";
import {Feedback} from "../events/X2Fields";
import {selectedLines,type SourceField} from "../../lib/y5-intelligence";
type Preview={fields:SourceField[];rejected:{line:number;reason:string}[];sourceDigest:string};
export default function ContextImportPanel({session}:{session:WorkspaceSession}){
 const allowed=can(session,"company:view"),manage=can(session,"company:manage");
 const dates=useX2<{sections:{id:string;label:string;stale:boolean;lastReviewedAt:string|null}[]}>("company/context/review-dates",allowed);
 const [text,setText]=useState(""),[preview,setPreview]=useState<Preview|null>(null),[selected,setSelected]=useState<number[]>([]);
 const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 if(!allowed)return <p role="alert">Company review requires company:view.</p>;
 async function run(save:boolean){
  setBusy(true);
  setError("");
  setMessage("");
  try{
   if(save&&preview){
    await apiJson("company/context/import/save",{method:"POST",body:{text,expectedVersion:version,
     selectedLines:selectedLines(preview.fields,selected),sourceDigest:preview.sourceDigest}});
    setMessage("Native draft saved; use the company wizard to submit for independent approval.");
    setPreview(null);
   }else{
    const p=await apiJson<Preview>("company/context/import/preview",{method:"POST",body:{text}});
    const state=await apiJson<{history:{version:number}[]}>("company/context");
    setVersion(Math.max(0,...state.history.map(h=>h.version)));
    setPreview(p);
    setSelected([]);
   }
  }catch(e){setError(e instanceof Error?e.message:"Import failed");}
  finally{setBusy(false);}
 }
 return <section className="alpha-card"><h3>Context import and freshness</h3><Feedback {...dates}/>
 {dates.data?.sections.map(s=><p key={s.id}>{s.label}: {s.stale?"Review due":"Reviewed"} · {s.lastReviewedAt??"Never reviewed"}</p>)}
 {manage&&<><label>Authorized company text<textarea value={text} onChange={e=>{setText(e.target.value);setPreview(null);}}/></label>
 <button disabled={busy||!text.trim()} onClick={()=>void run(false)}>Extract proposed fields</button>
 {preview&&<><p>Select each accepted field. Unselected fields are rejected; nothing is applied automatically.</p>
 {preview.fields.map(f=><label key={f.line}><input type="checkbox" checked={selected.includes(f.line)}
 onChange={e=>setSelected(v=>e.target.checked?[...v,f.line]:v.filter(n=>n!==f.line))}/> Line {f.line}: {f.source}</label>)}
 {preview.rejected.map(f=><p key={f.line}>Line {f.line}: {f.reason}</p>)}
 {!preview.fields.length&&<p>No valid fields. Use headings or key: value lines.</p>}
 <button disabled={busy||!selected.length} onClick={()=>void run(true)}>Save selected fields as draft</button></>}</>}
 {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</section>;
}
