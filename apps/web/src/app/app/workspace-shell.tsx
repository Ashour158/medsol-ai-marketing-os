"use client";
import {isBusy,withBusyRetry} from "../../lib/busy-retry";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {defaultTabLayout,pilotMessage,visibleTabs,type TabLayout} from "@medsol/contracts";
import {STEP_UP_EVENT,workspaceReturnPath} from "../../lib/step-up";
import {buildSession,groupTabs,isMe,parseLayoutResponse,tabAccess,type ResolvedSession,firstTab} from "../../lib/workspace-shell";
import {PilotMessageProvider} from "../../lib/pilot-messages";
import TabContent from "./tab-content";
import {apiJson} from "../../lib/workspace-session";
import {shellPreferences,SHELL_MESSAGES,type WorkspacePreferences} from "../../lib/workspace-language";
import {initials} from "../../lib/ui-format";

/** Small line icons per navigation group (inline SVG; no icon package). */
const GROUP_ICON:Record<string,string>={Home:"M3 10.5 10 4l7 6.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1z",Plan:"M4 5h12v12H4zM4 9h12M8 3v4m4-4v4",
 Create:"m4 16 1-4 8-8 3 3-8 8zM12 5l3 3",Publish:"M4 10 16 4l-3 13-3-5zm6 2 6-8",Measure:"M4 16V9m4 7V5m4 11v-5m4 5V7",
 Intelligence:"M10 3a5 5 0 0 0-3 9v2h6v-2a5 5 0 0 0-3-9zM8 17h4",Admin:"M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-4v2m0 10v2M3 10h2m10 0h2",Operate:"M4 10h3l2-5 3 10 2-5h2"};
/** Plain-language explanation of each maturity badge (shown as a tooltip and in the legend under the menu). */
const MATURITY_HELP={en:{BETA:"Beta: works with real data; still being refined.",SIMULATION:"Simulation: nothing is sent, posted or spent outside MedSol.",INTERNAL:"Internal data: figures come from MedSol records, not live platforms."},
 ar:{BETA:"تجريبي: يعمل ببيانات حقيقية وما زال قيد التحسين.",SIMULATION:"محاكاة: لا يُرسل أو يُنشر أو يُصرف أي شيء خارج ميدسول.",INTERNAL:"بيانات داخلية: الأرقام من سجلات ميدسول وليست من المنصات المباشرة."}} as const;
const SHELL_EXTRA={en:{skip:"Skip to content",language:"Language: English",languageHint:"Change the workspace language in Settings",navigation:"Workspaces"},
 ar:{skip:"تخطَّ إلى المحتوى",language:"اللغة: العربية",languageHint:"غيّر لغة مساحة العمل من الإعدادات",navigation:"مساحات العمل"}} as const;
function GroupIcon({group}:{group:string}){return <svg className="ui-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={GROUP_ICON[group]??GROUP_ICON.Home}/></svg>;}

/** K1 workspace shell: permission-aware, admin-managed tabs. Navigation is not authorization. */
type Load={state:"loading"}|{state:"busy"}|{state:"signed-out";message?:string}|{state:"ready";session:ResolvedSession;layout:TabLayout;version:number};


export default function WorkspaceShell({tabId}:{tabId:string}){
 const [load,setLoad]=useState<Load>({state:"loading"});
 const [preferences,setPreferences]=useState(shellPreferences(null));
 const [stepUp,setStepUp]=useState(false);
 const signInAgain=useRef<HTMLAnchorElement>(null);
 useEffect(()=>{if(stepUp)signInAgain.current?.focus();},[stepUp]);
 useEffect(()=>{
  const request=()=>setStepUp(true);
  window.addEventListener(STEP_UP_EVENT,request);
  return()=>window.removeEventListener(STEP_UP_EVENT,request);
 },[]);
 const opened=useRef("");
 const words=SHELL_MESSAGES[preferences.language];
 const setLocale=(language:"en"|"ar")=>{
  document.documentElement.lang=language;
  document.documentElement.dir=language==="ar"?"rtl":"ltr";
 };
 const [navOpen,setNavOpen]=useState(false),[navFilter,setNavFilter]=useState("");
 const refresh=useCallback(async()=>{
  try{
   const meRes=await withBusyRetry(()=>fetch("/api/marketing/me",{cache:"no-store",credentials:"same-origin"}));
   if(meRes.status===401||meRes.status===403){setLoad({state:"signed-out"});return;}
   // Too many requests or a briefly unavailable API is not a sign-out: say so and offer a retry.
   if(isBusy(meRes.status)){setLoad({state:"busy"});return;}
   const me=await meRes.json() as unknown;
   if(!meRes.ok||!isMe(me)){setLoad({state:"signed-out",message:"Your session could not be verified."});return;}
   const get=(path:string)=>withBusyRetry(()=>fetch("/api/marketing/"+path,{cache:"no-store",credentials:"same-origin"})).catch(()=>null);
   const [permRes,prefRes]=await Promise.all([get("me/permissions"),get("workspace/preferences")]);
   // A busy answer must not silently fall back to defaults (layout version 0, English): show the busy state instead.
   if([permRes,prefRes].some(r=>r&&isBusy(r.status))){setLoad({state:"busy"});return;}
   const workspacePreferences=prefRes?.ok?await prefRes.json().catch(()=>null) as WorkspacePreferences|null:null;
   const perms=permRes?.ok?await permRes.json().catch(()=>null):null;
   const session=buildSession(me,perms);
   const layoutRes=session.brandScoped?null:await get("workspace/layout");
   if(layoutRes&&isBusy(layoutRes.status)){setLoad({state:"busy"});return;}
   const parsed=layoutRes?.ok?parseLayoutResponse(await layoutRes.json().catch(()=>null),me.organizationId):{layout:defaultTabLayout(),version:0};
   const prefs=shellPreferences(workspacePreferences);
   setLocale(prefs.language);
   setPreferences(prefs);
   setLoad({state:"ready",session,layout:parsed.layout,version:parsed.version});
  }catch{setLoad({state:"signed-out",message:"The workspace service is unavailable."});}
 },[]);
 // Restore the document language and direction when the workspace shell closes.
 useEffect(()=>()=>{document.documentElement.lang="en";document.documentElement.dir="ltr";},[]);
 useEffect(()=>{
  void refresh();
  const recheck=()=>void refresh();
  window.addEventListener("workspace-preferences-changed",recheck);
  return()=>window.removeEventListener("workspace-preferences-changed",recheck);
 },[refresh]);
 useEffect(()=>{
  if(load.state!=="ready"||!preferences.usageEnabled||tabAccess(tabId,load.session,load.layout,load.session.roleKey).state!=="OK")return;
  const key=load.session.organizationId+"/"+load.session.userId+"/"+tabId;
  if(opened.current===key)return;
  opened.current=key;
  void apiJson("workspace/usage",{method:"POST",body:{tabId}}).catch(()=>undefined);
 },[load,preferences.usageEnabled,tabId]);
 const tabs=useMemo(()=>load.state==="ready"?visibleTabs(load.session.permissions,load.layout,load.session.roleKey,load.session.brandScoped===true):[],[load]);
 useEffect(()=>{setNavOpen(false);},[tabId]);
 // Brand-restricted users land on a workspace that works for them instead of a refused one (for example Home).
 useEffect(()=>{
  if(load.state!=="ready"||load.session.brandScoped!==true)return;
  if(tabAccess(tabId,load.session,load.layout,load.session.roleKey).state!=="OK")window.location.replace("/app/"+firstTab(load.session,load.layout,load.session.roleKey));
 },[load,tabId]);
 const [unread,setUnread]=useState<number|null>(null);
 useEffect(()=>{
  if(load.state!=="ready")return;
  const refreshUnread=()=>fetch("/api/marketing/notifications/unread-count",{cache:"no-store",credentials:"same-origin"})
   .then(r=>r.ok?r.json():null).then(v=>{if(v&&v.organizationId===load.session.organizationId&&Number.isInteger(v.unreadCount))setUnread(v.unreadCount);}).catch(()=>undefined);
  void refreshUnread();
  const timer=setInterval(refreshUnread,120_000);
  const onEvent=(e:Event)=>{const n=(e as CustomEvent<number>).detail;if(Number.isInteger(n))setUnread(n);};
  window.addEventListener("marketing-unread",onEvent);
  return()=>{clearInterval(timer);window.removeEventListener("marketing-unread",onEvent);};
 },[load]);

 if(load.state==="loading")return <main className="alpha-shell"><p role="status">{words.loading}</p></main>;
 if(load.state==="busy")return <main className="alpha-shell" style={{gridTemplateColumns:"minmax(0,1fr)"}}><section className="alpha-card" role="alert">
  <h2>The workspace is busy</h2><p>Too many requests arrived at once. You are still signed in.</p>
  <button type="button" className="ui-btn ui-btn-primary" onClick={()=>{setLoad({state:"loading"});void refresh();}}>Try again</button></section></main>;
 if(load.state==="signed-out")return <main className="alpha-shell" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
  <section className="alpha-card" style={{maxWidth:520,margin:"10vh auto"}}>
   <div className="alpha-kicker">Marketing OS</div>
   <h1 style={{fontSize:"1.6rem"}}>Sign in to your workspace</h1>
   {load.message&&<p role="alert">{load.message}</p>}
   <p className="alpha-subtle">Use your organization's single sign-on. Your role decides which workspaces you see.</p>
   <a href="/api/auth/login" className="ui-btn ui-btn-primary">Sign in with organization SSO</a>
  </section>
 </main>;
 const {session,layout,version}=load;
 const access=tabAccess(tabId,session,layout,session.roleKey);
 const current=access.state==="OK"?access.tab:null;
 const title=(tab:{label:string;labelAr:string})=>preferences.language==="ar"?tab.labelAr:tab.label;
 const maturity={LIVE:"",BETA:words.beta,SIMULATION:words.simulation,INTERNAL:words.internal};
 const help=MATURITY_HELP[preferences.language],extra=SHELL_EXTRA[preferences.language];
 const shownMaturities=(["SIMULATION","BETA","INTERNAL"] as const).filter(m=>tabs.some(t=>t.maturity===m));
 async function signOut(){
  await fetch("/api/auth/logout",{method:"POST",headers:{"content-type":"application/json"}}).catch(()=>null);
  window.location.href="/app";
 }
 return <main className="alpha-shell">
  <a className="ui-skip-link" href="#workspace-content">{extra.skip}</a>
  <header className="alpha-header ws-no-print">
   <div style={{display:"flex",alignItems:"center",gap:12}}><span className="alpha-brand-mark" aria-hidden="true" style={{width:34,height:34}}>M</span>
    <div><div className="alpha-brand" style={{fontSize:".66rem"}}>MEDSOL MARKETING OS</div>
    <h1 style={{margin:"2px 0 0"}}>{current?title(current):words.workspace}</h1></div></div>
   <div className="ui-shell-tools">
    <button type="button" className="ws-menu-button" aria-expanded={navOpen} aria-controls="ws-nav" onClick={()=>setNavOpen(o=>!o)}>{words.menu}</button>
    <a href="/app/inbox" className="ui-btn" style={{textDecoration:"none"}} aria-label={words.inbox} aria-describedby={unread?"workspace-inbox-unread":undefined}>{words.inbox}{unread?<span id="workspace-inbox-unread" className="ui-inbox-dot">{unread>99?"99+":new Intl.NumberFormat(preferences.language).format(unread)}</span>:null}</a>
    <div className="ui-user"><span className="ui-avatar" aria-hidden="true">{initials(session.email)}</span>
     <span><strong>{session.email}</strong><small>{(session.roleKey??session.role).toLowerCase().replace(/_/g," ")}{session.permissionSource==="ROLE_TEMPLATE_FALLBACK"?" · default role":""}</small></span></div>
    <a className="ui-lang" href="/app/settings" title={extra.languageHint} lang={preferences.language==="ar"?"ar":"en"}>{extra.language}</a>
    <button type="button" className="ui-btn" onClick={()=>void signOut()}>{words.signOut}</button>
   </div>
  </header>
  <nav id="ws-nav" aria-label={extra.navigation} className={"alpha-sidebar ws-nav ws-no-print"+(navOpen?" ws-nav-open":"")}>
   <input className="ui-nav-filter ui-search" type="search" placeholder={words.find} aria-label={words.find} value={navFilter} onChange={e=>setNavFilter(e.target.value)}/>
   {groupTabs(tabs).map(g=>{const items=g.tabs.filter(t=>[t.label,t.labelAr].some(name=>name.toLowerCase().includes(navFilter.trim().toLowerCase())));if(!items.length)return null;
    return <div key={g.group} role="group" aria-labelledby={"ws-nav-"+g.group}>
    <div className="alpha-nav-group" id={"ws-nav-"+g.group}><GroupIcon group={g.group}/>{words[g.group]}</div>
    {items.map(t=><a key={t.id} href={t.path} aria-current={t.id===tabId?"page":undefined}>
     <span>{title(t)}</span>{t.maturity!=="LIVE"&&<span className={"ui-tag ui-tag-"+t.maturity.toLowerCase()} title={help[t.maturity]}>{maturity[t.maturity]}</span>}
    </a>)}
   </div>;})}
   {shownMaturities.length>0&&<ul className="ui-maturity-legend">{shownMaturities.map(m=><li key={m}><span className={"ui-tag ui-tag-"+m.toLowerCase()}>{maturity[m]}</span><span>{help[m].split(": ")[1]??help[m]}</span></li>)}</ul>}
   <p className="alpha-subtle" style={{margin:"16px 8px 4px",fontSize:".74rem"}}>Menus follow your role. The server checks every action.</p>
  </nav>
  <div className="alpha-content" id="workspace-content" tabIndex={-1}>
   {stepUp&&<div className="ui-feedback" role="alert"><a ref={signInAgain} className="ui-btn ui-btn-primary"
    href={"/api/auth/login?returnTo="+encodeURIComponent(workspaceReturnPath("/app/"+tabId)??"/app")}>
    {pilotMessage(preferences.language,"Sign in again to continue")}</a></div>}
   {current&&preferences.helpEnabled&&session.permissions.includes("support:view")&&
    <a className="ui-btn ui-btn-ghost" href={current.helpHref}>{words.help}</a>}
   {access.state==="OK"&&<PilotMessageProvider language={preferences.language}><TabContent tab={access.tab} session={session} layout={layout} layoutVersion={version} onLayoutSaved={()=>void refresh()}/></PilotMessageProvider>}
   {access.state==="FORBIDDEN"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2>
    <p>You don't have access to this workspace. It needs the <code>{access.permission}</code> permission. Ask your organization administrator if you need it.</p></section>}
   {access.state==="DISABLED"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2><p>Your administrator has turned this workspace off for your organization.</p></section>}
   {access.state==="UNKNOWN"&&<section className="alpha-card" role="alert"><h2>Workspace not found</h2><p><a href="/app/home">Go to Home</a></p></section>}
  </div>
 </main>;
}
