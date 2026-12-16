// Blueprint: WF94
"use client";
import {useState} from "react";
import {pilotMessage,type PilotLanguage} from "@medsol/contracts";
import {leadFormPayload} from "../../lib/tracking-links";

/** v2.7 Part XIII WF94 hosted lead form (public). Consent is purpose-bound and unticked by default. */
export default function LeadForm({code,consentText,consentDigest,language}:{code:string;consentText:string;consentDigest:string;language:PilotLanguage}){
 const tr=(s:string)=>pilotMessage(language,s);
 const [state,setState]=useState<{busy:boolean;done:boolean;error:string|null}>({busy:false,done:false,error:null});
 if(state.done)return <p role="status">{tr("Thank you. We will contact you about your request.")}</p>;
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)??"");
  setState({busy:true,done:false,error:null});
  try{
   const res=await fetch("/api/lead/"+encodeURIComponent(code),{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify(leadFormPayload({name:v("name"),phone:v("phone"),email:v("email"),consent:f.get("consent")==="on",website:v("website"),consentDigest}))});
   if(res.ok)return setState({busy:false,done:true,error:null});
   const m=(await res.json().catch(()=>null) as {message?:string}|null)?.message;
   setState({busy:false,done:false,error:res.status===429?tr("Too many submissions. Try again shortly."):m??tr("Something went wrong. Try again.")});
  }catch{setState({busy:false,done:false,error:tr("Something went wrong. Try again.")});}
 }
 return <form onSubmit={e=>void submit(e)} className="sanc-compact-form" style={{display:"grid",gap:14,maxWidth:420}}>
  <label style={{display:"grid",gap:6}}>{tr("Full name")}<input style={{padding:"10px 12px",font:"inherit"}} name="name" required minLength={2} maxLength={120} autoComplete="name"/></label>
  <label style={{display:"grid",gap:6}}>{tr("Phone number")}<input style={{padding:"10px 12px",font:"inherit"}} name="phone" required type="tel" inputMode="tel" maxLength={24} autoComplete="tel"/></label>
  <label style={{display:"grid",gap:6}}>{tr("Email (optional)")}<input style={{padding:"10px 12px",font:"inherit"}} name="email" type="email" maxLength={254} autoComplete="email"/></label>
  <div aria-hidden="true" style={{position:"absolute",left:"-10000px",width:1,height:1,overflow:"hidden"}}><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
  <label style={{display:"flex",gap:8,alignItems:"flex-start"}}><input name="consent" type="checkbox" required/><span>{consentText}</span></label>
  {state.error&&<p role="alert">{state.error}</p>}
  <button type="submit" disabled={state.busy} style={{padding:"10px 14px",font:"inherit"}}>{tr("Send request")}</button>
 </form>;
}
