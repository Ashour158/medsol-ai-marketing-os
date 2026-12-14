"use client";
import {useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson} from "../../lib/workspace-session";
import {brandRegistrationProblem,brandSlug} from "../../lib/brand-registration";

/** Shown by a studio whose brand list is empty: a new company has no brand until an administrator registers one. */
export default function BrandRegistrar({canRegister,onRegistered}:{canRegister:boolean;onRegistered:()=>void|Promise<void>}){
 const tr=usePilotMessages();
 const [name,setName]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 if(!canRegister)return <p role="status">{tr("No brand is registered yet. Ask an administrator to register one.")}</p>;
 const slug=brandSlug(name);
 async function register(){
  const problem=brandRegistrationProblem(name);
  if(problem){setError(tr(problem));return;}
  setBusy(true);setError("");
  try{
   await apiJson("tenancy/brands",{method:"POST",body:{name:name.trim(),slug}});
   setDone(true);setName("");
   await onRegistered();
  }catch(e){setError(e instanceof Error?e.message:tr("Could not register the brand."));}
  finally{setBusy(false);}
 }
 return <fieldset className="ui-fieldset">
  <legend>{tr("Register your first brand")}</legend>
  <p>{tr("Studios need a brand to work on. Registering a brand does not approve a Brand Master or allow anything to be published.")}</p>
  <label>{tr("Brand name")} <input value={name} maxLength={150} onChange={e=>{setName(e.target.value);setDone(false);}}/></label>
  {slug&&<p>{tr("Web ID")}: <code>{slug}</code></p>}
  <button type="button" className="ui-btn" disabled={busy||!name.trim()} onClick={()=>void register()}>{busy?tr("Registering…"):tr("Register brand")}</button>
  {error&&<p role="alert">{error}</p>}
  {done&&<p role="status">{tr("Brand registered. You can pick it now.")}</p>}
 </fieldset>;
}
