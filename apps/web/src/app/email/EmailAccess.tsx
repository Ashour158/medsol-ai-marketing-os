"use client";
import {apiJson} from "../../lib/workspace-session";
import {useEffect,useState,type FormEvent} from "react";
import {emailFragment,emailWords} from "../../lib/email-access";
import {workspaceReturnPath} from "../../lib/step-up";

export default function EmailAccess({language,standalone=false,onLanguage}:{language:"ar"|"en";standalone?:boolean;onLanguage?:(lang:"en"|"ar")=>void}){
 const [config,setConfig]=useState<{enabled:boolean;registration:boolean}|null>(null);
 const [fragment,setFragment]=useState<ReturnType<typeof emailFragment>>(null);
 const [password,setPassword]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [lang,setLang]=useState(language),w=emailWords[lang];
 useEffect(()=>{
  const parsed=emailFragment(location.hash);
  if(standalone){
   setFragment(parsed);
   if(parsed&&parsed.kind!=="workspace")history.replaceState(null,"",location.pathname);
  }
  void fetch("/api/auth/email",{cache:"no-store"}).then(async r=>setConfig(await r.json())).catch(()=>setConfig({enabled:false,registration:false}));
 },[standalone]);
 if(!config?.enabled)return standalone&&config?<><p>{w.offline}</p><a href="/app/home">{w.home}</a></>:null;
 if(standalone&&!fragment)return <><p role="alert">{w.invalid}</p><a href="/app/home">{w.home}</a></>;
 const create=fragment?.kind==="register",verify=create||fragment?.kind==="verify";
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const values=new FormData(event.currentTarget);
  const secret=values.get("password")||undefined;
  const body=verify?{action:"verify",ticket:fragment?.value,companyName:values.get("companyName")||undefined,password:secret}:
   {action:password?"login":"request",workspace:fragment?.value,email:values.get("email"),...(password?{password:secret}:{language:lang})};
  setBusy(true);setMessage("");
  try{
   const res=await fetch("/api/auth/email",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
   if(!res.ok){setMessage(res.status===429?w.busy:res.status>=500?w.offline:w.error);return;}
   const outcome=await res.json();
   if(outcome.sent){setMessage(w.sent);return;}
   location.replace(outcome.created?"/app/settings?section=company":workspaceReturnPath(location.pathname+location.search)??"/app/home");
  }catch{setMessage(w.offline);}finally{setBusy(false);}
 }
 return <form onSubmit={submit} lang={lang} dir={lang==="ar"?"rtl":"ltr"} className="email-access">
  <button type="button" className="ui-btn" onClick={()=>{const next=lang==="ar"?"en":"ar";setLang(next);setMessage("");onLanguage?.(next);}}>{lang==="ar"?"English":"العربية"}</button>
  <h2>{verify?(create?w.create:w.confirm):config.registration&&!fragment?w.register:w.use}</h2>
  <p>{verify?w.note:config.registration&&!fragment&&!password?w.signup:w.help}</p>
  {create&&<label>{w.name}<input name="companyName" autoComplete="organization" minLength={2} maxLength={120} required/></label>}
  {!verify&&<label>{w.email}<input type="email" dir="ltr" name="email" autoComplete="username" maxLength={254} required/></label>}
  {(verify||password)&&<label>{verify?w.change:w.password}<input type="password" name="password" autoComplete={verify?"new-password":"current-password"} minLength={15} maxLength={256} required={!verify}/></label>}
  <button className="ui-btn ui-btn-primary" disabled={busy}>{busy?w.wait:create?w.create:verify?w.confirm:password?w.login:w.link}</button>
  {!verify&&<button type="button" disabled={busy} className="ui-btn" onClick={()=>{setPassword(!password);setMessage("");}}>{password?w.back:w.login}</button>}
  {message&&<p role="status">{message}</p>}
  {standalone&&<a href="/app/home">{w.home}</a>}
 </form>;
}

export function EmailStepUp({language}:{language:"en"|"ar"}){
 const [workspace,setWorkspace]=useState("");
 useEffect(()=>{
  void apiJson<{workspace:string}>("me/email-access").then(result=>setWorkspace(result.workspace)).catch(()=>setWorkspace(""));
 },[]);
 return workspace?<a className="ui-btn" href={"/email#workspace="+workspace}>{emailWords[language].use}</a>:null;
}
