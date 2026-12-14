"use client";
import {useEffect,useState} from "react";
import {apiJson} from "../../lib/workspace-session";
import {emailWords} from "../../lib/email-access";

export default function EmailSettings({language}:{language:"en"|"ar"}){
 const [url,setUrl]=useState(""),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 const w=emailWords[language];
 useEffect(()=>{
  void fetch("/api/auth/email").then(r=>r.json()).then(async config=>{
   if(!config.enabled)return;
   const {workspace}=await apiJson<{workspace:string}>("me/email-access");
   if(workspace)setUrl(location.origin+"/email#workspace="+workspace);
  }).catch(()=>setUrl(""));
 },[]);
 if(!url)return null;
 return <form className="email-access" onSubmit={async e=>{
  e.preventDefault();
  const password=new FormData(e.currentTarget).get("password");
  setBusy(true);
  try{
   await apiJson("me/email-access",{method:"POST",body:{password}});
   await fetch("/api/auth/logout",{method:"POST"});
   location.replace("/app/home");
  }catch{setError(true);}finally{setBusy(false);}
 }}>
  <label>{w.share}<input readOnly dir="ltr" value={url} onFocus={e=>e.target.select()}/></label>
  <label>{w.change}<input name="password" type="password" minLength={15} maxLength={256} autoComplete="new-password" required/></label>
  <button disabled={busy} className="ui-btn">{w.save}</button>
  {error&&<p role="alert">{w.fresh}</p>}
 </form>;
}
