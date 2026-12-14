"use client";
import {useState} from "react";
import {ApiError} from "../../lib/access-denied";
import {saveLanguage} from "../../lib/launch-preferences";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {WorkspaceSession} from "../../lib/workspace-session";
import type {ShellLanguage} from "../../lib/workspace-language";

export default function LanguagePicker({session,language}:{session:WorkspaceSession;language:ShellLanguage}){
 const tr=usePilotMessages();
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function change(next:string){
  if(busy||(next!=="ar"&&next!=="en"))return;
  setError("");setBusy(true);
  try{
   await saveLanguage(session,next);
   window.dispatchEvent(new Event("workspace-preferences-changed"));
  }catch(e){
   setError(e instanceof ApiError&&e.status===409?"Your preferences changed. Select your language again.":"Could not save your language. Please try again.");
  }finally{setBusy(false);}
 }
 return <div>
  <select className="ui-select" aria-label={tr("My language")} value={language} disabled={busy} aria-busy={busy} onChange={e=>void change(e.target.value)}>
   <option lang="en" value="en">English</option><option lang="ar" value="ar">العربية</option>
  </select>
  {error&&<p role="alert">{tr(error)}</p>}
 </div>;
}
