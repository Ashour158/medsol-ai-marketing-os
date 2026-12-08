"use client";
import {useState} from "react";
import {apiJson} from "../../lib/workspace-session";
import {label} from "../../lib/x1-work-planning";

/**
 * Close-out round 2 (E32): attach a brief as files (PDF, Word, text, images) and typed notes. The server reads labelled
 * lines ("Objective: …") to pre-fill this service's fields and shows where each value came from; images contribute their
 * size and colours. No OCR or AI reads the files. You review every field before raising the request.
 */
type Proposal={value:string;source:string;line:number;label:string};
type Intake={proposals:Record<string,Proposal>;missing:string[];attachments:{id:string;name:string;kind:string;size:number;textChars:number;
 imageMeta:{width:number|null;height:number|null;format:string|null;palette:string[]}|null}[]};
const toBase64=(f:File)=>new Promise<string>((ok,fail)=>{const r=new FileReader();r.onerror=()=>fail(r.error);r.onload=()=>ok(String(r.result).split(",")[1]??"");r.readAsDataURL(f);});
export default function BriefIntake({service,onRaised}:{service:{id:string;requiredFields:string[]};onRaised:()=>void}){
 const [files,setFiles]=useState<File[]>([]),[note,setNote]=useState(""),[intake,setIntake]=useState<Intake|null>(null);
 const [values,setValues]=useState<Record<string,string>>({}),[title,setTitle]=useState(""),[busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 async function read(){
  setBusy(true);setMsg(null);
  try{
   const payload=await Promise.all(files.slice(0,5).map(async f=>({name:f.name,mime:f.type||"text/plain",dataBase64:await toBase64(f)})));
   const r=await apiJson<Intake>("work/requests/intake",{method:"POST",body:{serviceId:service.id,files:payload,...(note.trim()?{text:note}:{})}});
   setIntake(r);setValues(Object.fromEntries(service.requiredFields.map(k=>[k,r.proposals[k]?.value??""])));
   setMsg({ok:true,text:r.missing.length?"Read. Fill in: "+r.missing.map(label).join(", "):"Read. Check each field, then raise the request."});
  }catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}
 }
 async function raise(){
  if(!intake)return;setBusy(true);setMsg(null);
  try{await apiJson("work/requests",{method:"POST",body:{serviceId:service.id,title,details:values,attachmentIds:intake.attachments.map(a=>a.id)}});
   setIntake(null);setFiles([]);setNote("");setTitle("");setMsg({ok:true,text:"Request raised with "+intake.attachments.length+" attached file(s)."});onRaised();}
  catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}
 }
 return <details style={{marginTop:8}}><summary>Start from brief files instead</summary>
  <p className="alpha-subtle">Up to five files (PDF, Word .docx, text, PNG, JPEG, WebP), 5 MB each. Lines such as “Objective: …” fill the matching fields. Images are kept as references; their text is not read.</p>
  <input type="file" multiple accept=".pdf,.docx,.txt,.md,image/png,image/jpeg,image/webp" onChange={e=>setFiles([...(e.target.files??[])])}/>
  <label>Notes (optional)<textarea value={note} onChange={e=>setNote(e.target.value)}/></label>
  <button type="button" disabled={busy||(!files.length)} onClick={()=>void read()}>Read brief files</button>
  {msg&&<p role={msg.ok?"status":"alert"} style={msg.ok?{}:{color:"var(--danger)"}}>{msg.text}</p>}
  {intake&&<div className="ws-form">
   <ul>{intake.attachments.map(a=><li key={a.id}>{a.name} · {a.kind.toLowerCase()} · {Math.ceil(a.size/1024)} KB
    {a.textChars?" · "+a.textChars+" characters read":""}
    {a.imageMeta&&<> · {a.imageMeta.width}×{a.imageMeta.height} {a.imageMeta.palette.map(c=><span key={c} title={c} style={{display:"inline-block",width:14,height:14,background:c,border:"1px solid var(--line-2)",marginLeft:4,verticalAlign:"middle"}}/>)}</>}</li>)}</ul>
   <label>Request title<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
   {service.requiredFields.map(k=><label key={k}>{label(k)}{intake.proposals[k]&&<span className="alpha-subtle"> — from {intake.proposals[k]!.source}, line {intake.proposals[k]!.line}</span>}
    <textarea value={values[k]??""} onChange={e=>setValues({...values,[k]:e.target.value})}/></label>)}
   <button type="button" disabled={busy||title.trim().length<1||service.requiredFields.some(k=>!(values[k]??"").trim())} onClick={()=>void raise()}>Raise request with these files</button>
  </div>}
 </details>;
}
