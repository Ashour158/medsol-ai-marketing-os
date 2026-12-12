// Blueprint: WF32
"use client";
import {useState} from "react";
import {pilotMessage,type PilotLanguage} from "@medsol/contracts";
import {intakePayload,refusalFor,type IntakeRefusal} from "../../lib/hosted-intake";

/** WF32 hosted conversion form (public). The consent text is the tenant's published text, shown verbatim and
 * unticked by default; the exact form revision the page rendered travels with the submission. */
export default function HostedIntakeForm({code,cta,formDigest,consentText,consentDigest,language}:
 {code:string;cta:string;formDigest:string;consentText:string;consentDigest:string;language:PilotLanguage}){
 const tr=(s:string)=>pilotMessage(language,s);
 const [state,setState]=useState<{busy:boolean;done:boolean;refusal:IntakeRefusal|null}>({busy:false,done:false,refusal:null});
 if(state.done)return <p role="status">{tr("Thank you. We will contact you about your request.")}</p>;
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)??"");
  setState({busy:true,done:false,refusal:null});
  try{
   const res=await fetch("/api/intake/"+encodeURIComponent(code),{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify(intakePayload({name:v("name"),phone:v("phone"),email:v("email"),consent:f.get("consent")==="on",
     website:v("website"),consentDigest,formDigest}))});
   if(res.ok)return setState({busy:false,done:true,refusal:null});
   const message=(await res.json().catch(()=>null) as {message?:string|string[]}|null)?.message;
   setState({busy:false,done:false,refusal:refusalFor(res.status,Array.isArray(message)?message[0]:message,language)});
  }catch{setState({busy:false,done:false,refusal:refusalFor(0,undefined,language)});}
 }
 return <form onSubmit={e=>void submit(e)} className="sanc-compact-form" style={{display:"grid",gap:12}} noValidate={false}>
  <label>{tr("Full name")}<input name="name" required minLength={2} maxLength={120} autoComplete="name"/></label>
  <label>{tr("Phone number")}<input name="phone" required type="tel" inputMode="tel" maxLength={24} autoComplete="tel"/></label>
  <label>{tr("Email (optional)")}<input name="email" type="email" maxLength={254} autoComplete="email"/></label>
  <div aria-hidden="true" style={{position:"absolute",left:"-10000px",width:1,height:1,overflow:"hidden"}}>
   <label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
  </div>
  <label style={{display:"flex",gap:8,alignItems:"flex-start"}}><input name="consent" type="checkbox" required/><span>{consentText}</span></label>
  <p className="alpha-subtle">{tr("Consent is required to submit this form.")}</p>
  {state.refusal&&<div role="alert">
   <p>{state.refusal.message}</p>
   {state.refusal.reload&&<a href={"/l/"+encodeURIComponent(code)+"/register"}>{tr("Reload the page")}</a>}
  </div>}
  <button type="submit" disabled={state.busy}>{state.busy?tr("Sending"):(cta||tr("Send request"))}</button>
 </form>;
}
