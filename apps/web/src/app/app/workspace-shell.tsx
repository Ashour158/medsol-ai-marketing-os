"use client";
import {isBusy,withBusyRetry} from "../../lib/busy-retry";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {defaultTabLayout,visibleTabs,WORKSPACE_TABS,type TabLayout,type WorkspaceHub} from "@medsol/contracts";
import {STEP_UP_EVENT,workspaceReturnPath} from "../../lib/step-up";
import {buildSession,isMe,parseLayoutResponse,tabAccess,type ResolvedSession,firstTab} from "../../lib/workspace-shell";
import {
 journeyForTab,
 nextContextualStep,
 resolveThemeMode,
 searchWorkspaces,
 subGroupForTab,
 type ThemeMode,
} from "../../lib/workspace-journey";
import {pilotMessage} from "@medsol/contracts";
import {PilotMessageProvider} from "../../lib/pilot-messages";
import DailyLoop from "./daily-loop";
import {loopIndex} from "../../lib/daily-loop";
import TabContent from "./tab-content";
import SettingsHub from "./settings-hub";
import {automationLinks} from "../../lib/workspace-experience";
import {defaultHubSection,hubForSection,visibleWorkspaceHubs,workspaceHubHref,workspaceSectionHref} from "../../lib/workspace-hubs";
import HubSections,{HUB_PANEL_ID} from "./hub-sections";
import {apiJson,can} from "../../lib/workspace-session";
import {CopilotSlideOver} from "../../features/copilot/CopilotPanel";
import {shellPreferences,SHELL_MESSAGES,LANGUAGE_TAG,signInReason,type ShellKey,type WorkspacePreferences} from "../../lib/workspace-language";
import {initials} from "../../lib/ui-format";

const MATURITY_HINT={
 en:{BETA:"Beta",SIMULATION:"Simulated — no external send",INTERNAL:"Internal records only"},
 ar:{BETA:"تجريبي",SIMULATION:"محاكاة — دون إرسال خارجي",INTERNAL:"سجلات داخلية فقط"},
} as const;

const THEME_KEY="medsol-theme";
function IconSearch(){return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>;}
function IconSun(){return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2"/></svg>;}
function IconMoon(){return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>;}
function IconArrow(){return <svg className="sanc-dir-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>;}

const HUB_ICONS:Record<WorkspaceHub["icon"],string>={
 home:"M3 11 12 3l9 8v9H3z M9 20v-6h6v6",calendar:"M4 6h16v14H4z M4 10h16 M8 4v4m8-4v4",
 edit:"m15 5 4 4m-15 7L16 4l4 4-12 12H4z",check:"M5 12l4 4L19 6",
 send:"m3 10 18-7-7 18-3-8-8-3Zm8 3 10-10",chart:"M4 4v16h16M8 16v-4m5 4V8m5 8V5",
 book:"M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14",
 settings:"M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4",
};

type Load={state:"loading"}|{state:"busy"}|{state:"unverified";reason:"NO_ANSWER"|"WRONG_SUBJECT"}|{state:"signed-out";message?:ShellKey}|{state:"ready";session:ResolvedSession;layout:TabLayout;version:number};

/** `authError` is the reason code the OIDC callback appended (`/?auth_error=…`), already validated by the page. */
export default function WorkspaceShell({hub,section,authError}:{hub:WorkspaceHub;section?:string|undefined;authError?:string|null}){
 const [load,setLoad]=useState<Load>({state:"loading"});
 const [preferences,setPreferences]=useState(shellPreferences(null));
 const [stepUp,setStepUp]=useState(false);
 const [theme,setTheme]=useState<ThemeMode>("system");
 const [cmdOpen,setCmdOpen]=useState(false);
 const [cmdQuery,setCmdQuery]=useState("");
 const [cmdIndex,setCmdIndex]=useState(0);
 const [navOpen,setNavOpen]=useState(false);
 const signInAgain=useRef<HTMLAnchorElement>(null);
 const cmdInput=useRef<HTMLInputElement>(null);
 const opened=useRef("");

 useEffect(()=>{
  try{
   const saved=resolveThemeMode(window.localStorage.getItem(THEME_KEY));
   setTheme(saved);
   if(saved==="light"||saved==="dark")document.documentElement.dataset.theme=saved;
  }catch{/* storage unavailable */}
 },[]);
 useEffect(()=>{if(stepUp)signInAgain.current?.focus();},[stepUp]);
 useEffect(()=>{
  if(!cmdOpen)return;
  const prior=document.activeElement;
  cmdInput.current?.focus();
  return ()=>{if(prior instanceof HTMLElement&&prior.isConnected)prior.focus();};
 },[cmdOpen]);
 useEffect(()=>{
  const request=()=>setStepUp(true);
  const onKey=(e:KeyboardEvent)=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setCmdOpen(o=>!o);setCmdQuery("");setCmdIndex(0);}
   else if(e.key==="Escape")setCmdOpen(false);
  };
  window.addEventListener(STEP_UP_EVENT,request);
  window.addEventListener("keydown",onKey);
  return()=>{window.removeEventListener(STEP_UP_EVENT,request);window.removeEventListener("keydown",onKey);};
 },[]);

 const words=SHELL_MESSAGES[preferences.language];
 const setLocale=(language:"en"|"ar")=>{
  document.documentElement.lang=language;
  document.documentElement.dir=language==="ar"?"rtl":"ltr";
 };
 // G1-010b: people without the Settings tab (for example a marketing manager) still choose their own language.
 async function switchLanguage(){
  const next=preferences.language==="ar"?"en":"ar";
  try{
   const doc=await apiJson<{version:number}>("admin/settings?scope=USER&ref="+encodeURIComponent(session.userId));
   await apiJson("admin/settings/update",{method:"POST",body:{scope:"USER",ref:session.userId,patch:{"user.locale":next},expectedVersion:doc.version}});
   window.dispatchEvent(new Event("workspace-preferences-changed"));
  }catch{/* keep the current language; the badge stays as it was */}
 }
 function toggleTheme(){
  const systemDark=typeof window!=="undefined"&&window.matchMedia("(prefers-color-scheme: dark)").matches;
  const currentlyDark=theme==="dark"||(theme==="system"&&systemDark);
  const next:ThemeMode=currentlyDark?"light":"dark";
  setTheme(next);
  document.documentElement.dataset.theme=next;
  try{window.localStorage.setItem(THEME_KEY,next);}catch{/* ignore */}
 }

 const refresh=useCallback(async()=>{
  try{
   const meRes=await withBusyRetry(()=>fetch("/api/marketing/me",{cache:"no-store",credentials:"same-origin"}));
   if(meRes.status===401||meRes.status===403){setLoad({state:"signed-out"});return;}
   if(isBusy(meRes.status)){setLoad({state:"busy"});return;}
   const me=await meRes.json() as unknown;
   if(!meRes.ok||!isMe(me)){setLoad({state:"signed-out",message:"sessionUnverified"});return;}
   const get=(path:string)=>withBusyRetry(()=>fetch("/api/marketing/"+path,{cache:"no-store",credentials:"same-origin"})).catch(()=>null);
   const [permRes,prefRes]=await Promise.all([get("me/permissions"),get("workspace/preferences")]);
   if([permRes,prefRes].some(r=>r&&isBusy(r.status))){setLoad({state:"busy"});return;}
   const workspacePreferences=prefRes?.ok?await prefRes.json().catch(()=>null) as WorkspacePreferences|null:null;
   const perms=permRes?.ok?await permRes.json().catch(()=>null):null;
   const session=buildSession(me,perms);
   // No permission answer means no permissions. The shell does not substitute a role template,
   // because that renders screens the API refuses and reads as broken rather than restricted.
   if(session.permissionSource!=="SERVER"){setLoad({state:"unverified",reason:session.permissionSource});return;}
   const layoutRes=session.brandScoped?null:await get("workspace/layout");
   if(layoutRes&&isBusy(layoutRes.status)){setLoad({state:"busy"});return;}
   const parsed=layoutRes?.ok?parseLayoutResponse(await layoutRes.json().catch(()=>null),me.organizationId):{layout:defaultTabLayout(),version:0};
   const prefs=shellPreferences(workspacePreferences);
   setLocale(prefs.language);
   setPreferences(prefs);
   setLoad({state:"ready",session,layout:parsed.layout,version:parsed.version});
  }catch{setLoad({state:"signed-out",message:"serviceUnavailable"});}
 },[]);

 useEffect(()=>()=>{document.documentElement.lang="en";document.documentElement.dir="ltr";},[]);
 useEffect(()=>{
  void refresh();
  const recheck=()=>void refresh();
  window.addEventListener("workspace-preferences-changed",recheck);
  return()=>window.removeEventListener("workspace-preferences-changed",recheck);
 },[refresh]);
 const tabs=useMemo(()=>load.state==="ready"?visibleTabs(load.session.permissions,load.layout,load.session.roleKey,load.session.brandScoped===true):[],[load]);
 const automationAllowed=load.state==="ready"&&automationLinks(tabs,load.session).length>0;
 const hubs=useMemo(()=>visibleWorkspaceHubs(tabs,automationAllowed),[tabs,automationAllowed]);
 const sections=hubs.find(item=>item.hub.id===hub.id)?.sections??[];
 const effectiveId=section??defaultHubSection(hub,sections)??hub.id;
 const cmdMatches=useMemo(()=>{
  const query=cmdQuery.trim().toLowerCase();
  const matchingHubs=new Set(hubs.filter(({hub:item})=>[item.id,item.label.toLowerCase(),item.labelAr].includes(query)).map(({hub:item})=>item.id));
  return (matchingHubs.size?tabs.filter(tab=>matchingHubs.has(hubForSection(tab.id)!.id)):searchWorkspaces(tabs,cmdQuery)).slice(0,14);
 },[tabs,cmdQuery,hubs]);
 useEffect(()=>{
  if(load.state!=="ready"||!preferences.usageEnabled||tabAccess(effectiveId,load.session,load.layout,load.session.roleKey).state!=="OK")return;
  const key=load.session.organizationId+"/"+load.session.userId+"/"+effectiveId;
  if(opened.current===key)return;
  opened.current=key;
  void apiJson("workspace/usage",{method:"POST",body:{tabId:effectiveId}}).catch(()=>undefined);
 },[load,preferences.usageEnabled,effectiveId]);
 useEffect(()=>{setNavOpen(false);},[hub.id]);
 useEffect(()=>{
  if(load.state!=="ready"||load.session.brandScoped!==true)return;
  if(tabs.length&&!tabs.some(tab=>tab.id===effectiveId)){
   window.location.replace(workspaceSectionHref(firstTab(load.session,load.layout,load.session.roleKey)));
  }
 },[load,effectiveId,tabs]);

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
  <h2>{words.busyTitle}</h2><p className="alpha-subtle">{words.busyBody}</p>
  <button type="button" className="ui-btn ui-btn-primary" onClick={()=>{setLoad({state:"loading"});void refresh();}}>{words.retry}</button></section></main>;
 if(load.state==="unverified"){
  const wrong=load.reason==="WRONG_SUBJECT";
  const titleKey=wrong?"unverifiedWrongSubjectTitle":"unverifiedNoAnswerTitle";
  const bodyKey=wrong?"unverifiedWrongSubjectBody":"unverifiedNoAnswerBody";
  return <main className="alpha-shell" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
   <section className="alpha-card" role="alert" style={{maxWidth:560,margin:"8vh auto"}}>
    <h2>{words[titleKey]}</h2>
    <p className="alpha-subtle">{words[bodyKey]}</p>
    <button type="button" className="ui-btn ui-btn-primary" onClick={()=>{setLoad({state:"loading"});void refresh();}}>{words.retry}</button>
   </section></main>;
 }
 if(load.state==="signed-out"){
  // One explanation, never two: the callback's reason wins over the generic session message.
  const reason=signInReason(authError,preferences.language)??(load.message?words[load.message]:null);
  return <main className="alpha-shell" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
   <section className="alpha-card" style={{maxWidth:460,margin:"10vh auto"}}>
    <div className="alpha-kicker">MedSol Marketing OS</div>
    <h1 className="sanc-display">{words.signIn}</h1>
    {reason&&<p role="alert">{reason}</p>}
    <a href="/api/auth/login" className="ui-btn ui-btn-primary">{words.signInSso}</a>
   </section>
  </main>;
 }

 const {session,layout,version}=load;
 const access=tabAccess(effectiveId,session,layout,session.roleKey);
 const inAutomation=effectiveId==="automation"&&automationAllowed;
 const current=access.state==="OK"?access.tab:null;
 const ar=preferences.language==="ar";
 const title=(item:{label:string;labelAr:string})=>ar?item.labelAr:item.label;
 const localizedTabLabel=(id:string)=>WORKSPACE_TABS.find(tab=>tab.id===id)?.labelAr;
 const requestedPath=workspaceSectionHref(effectiveId);
 const content=current?<TabContent key={current.id} tab={current} session={session} layout={layout}
  layoutVersion={version} onLayoutSaved={()=>void refresh()}/>:null;
 const maturity={LIVE:"",BETA:words.beta,SIMULATION:words.simulation,INTERNAL:words.internal};
 const hint=MATURITY_HINT[preferences.language];
 const currentJourney=current?journeyForTab(current.id):null;
 const currentSubGroup=current?subGroupForTab(current.id):null;
 const nextStep=current?nextContextualStep(current.id,tabs):null;
 const activeCmdIdx=cmdMatches.length?Math.min(cmdIndex,cmdMatches.length-1):-1;
 const activeCmdHit=activeCmdIdx>=0?cmdMatches[activeCmdIdx]:undefined;

 async function signOut(){
  await fetch("/api/auth/logout",{method:"POST",headers:{"content-type":"application/json"}}).catch(()=>null);
  window.location.href="/app";
 }

 return <main className="alpha-shell">
  <a className="ui-skip-link" href="#workspace-content">{words.skipToContent}</a>

  <header className="alpha-header ws-no-print">
   <div style={{display:"flex",alignItems:"center",gap:12}}>
    <span className="alpha-brand-mark" aria-hidden="true" style={{width:36,height:36}}>M</span>
    <div>
     <div className="alpha-brand" style={{fontSize:".65rem"}}>MEDSOL MARKETING OS</div>
     <h1 style={{margin:"1px 0 0"}}>{current&&hub.id!=="settings"?title(current):title(hub)}</h1>
    </div>
   </div>

   <div className="ui-shell-tools">
    <button type="button" className="ws-menu-button" aria-expanded={navOpen} aria-controls="ws-nav" onClick={()=>setNavOpen(o=>!o)}>{words.menu}</button>
    <button type="button" className="sanc-cmd-trigger" onClick={()=>{setCmdOpen(true);setCmdQuery("");setCmdIndex(0);}} aria-label={words.jump+" · "+words.find}>
     <IconSearch/><span>{words.jump}</span><kbd aria-hidden="true" className="sanc-kbd">⌘K</kbd>
    </button>
    {can(session,"agents:view")&&<PilotMessageProvider language={preferences.language}><CopilotSlideOver session={session}/></PilotMessageProvider>}
    {tabs.some(tab=>tab.id==="inbox")&&<a href={workspaceSectionHref("inbox")} className="sanc-icon-btn" >
     {words.inbox}{unread?<span id="workspace-inbox-unread" className="ui-inbox-dot">{unread>99?"99+":new Intl.NumberFormat(LANGUAGE_TAG[preferences.language]).format(unread)}</span>:null}
    </a>}
    <button type="button" className="sanc-icon-btn" onClick={toggleTheme} title={words.toggleTheme} aria-label={words.toggleTheme}>
     {theme==="dark"?<IconSun/>:<IconMoon/>}
    </button>
    {tabs.some(tab=>tab.id==="settings")&&<a className="sanc-icon-btn" href={workspaceSectionHref("settings")} title={words.changeLanguage} lang={LANGUAGE_TAG[preferences.language]}>{words.languageBadge}</a>}
    {!tabs.some(tab=>tab.id==="settings")&&can(session,"notifications:view")&&<button type="button" className="sanc-icon-btn" onClick={()=>void switchLanguage()} title={words.switchLanguage} aria-label={words.switchLanguage} lang={LANGUAGE_TAG[preferences.language]}>{words.languageBadge}</button>}
    <div className="ui-user">
     <span className="ui-avatar" aria-hidden="true">{initials(session.email)}</span>
     <span><strong>{session.email.split("@")[0]}</strong><small>{(session.roleKey??session.role).toLowerCase().replace(/_/g," ")}{session.brandScoped?" · scoped":""}</small></span>
    </div>
    <button type="button" className="ui-btn" onClick={()=>void signOut()}>{words.signOut}</button>
   </div>
  </header>

  <nav id="ws-nav" aria-label={words.workspaces} className={"alpha-sidebar ws-nav ws-no-print"+(navOpen?" ws-nav-open":"")}>
   {hubs.map(({hub:item})=><a key={item.id} className="ws-area-link ws-hub-link" href={workspaceHubHref(item.id)}
    aria-current={item.id===hub.id?"page":undefined}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
     strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={HUB_ICONS[item.icon]}/></svg>
    {title(item)}
   </a>)}
  </nav>

  <div className="alpha-content" id="workspace-content" tabIndex={-1}>
   {stepUp&&<div className="ui-feedback" role="alert"><a ref={signInAgain} className="ui-btn ui-btn-primary"
    href={"/api/auth/login?returnTo="+encodeURIComponent(workspaceReturnPath(requestedPath)??"/app")}>
    {words.signInAgain}</a></div>}

   <HubSections hub={hub} sections={sections} active={effectiveId} ar={ar}/>
   {current&&loopIndex(current.id)<0&&currentJourney&&hub.id!=="settings"&&current.id!=="home"&&<div className="sanc-journey-bar ws-no-print">
    <div className="sanc-crumb">
     <span className={"sanc-step-tag sanc-pill-"+currentJourney.tone}>{currentJourney.step} · {ar?currentJourney.labelAr:currentJourney.label}</span>
     {currentSubGroup&&<span className="sanc-subcrumb">{ar?currentSubGroup.labelAr:currentSubGroup.label}</span>}
     {current.maturity!=="LIVE"&&<span className={"ui-tag ui-tag-"+current.maturity.toLowerCase()} style={{margin:0}} title={hint[current.maturity]}>{maturity[current.maturity]}</span>}
    </div>
    <div style={{display:"flex",alignItems:"center",gap:8}}>
     {preferences.helpEnabled&&session.permissions.includes("support:view")&&<a className="ui-btn ui-btn-ghost" style={{minHeight:30,padding:"3px 9px"}} href={current.helpHref}>{words.help}</a>}
     {nextStep&&<a className="sanc-next-link" data-tone={nextStep.tone} href={workspaceSectionHref(nextStep.id)}>
      <span>{words.next} · {ar?nextStep.labelAr:nextStep.label}</span>
      <IconArrow/>
     </a>}
    </div>
   </div>}

   {(inAutomation||content)&&<PilotMessageProvider language={preferences.language}>
    <div role="tabpanel" id={HUB_PANEL_ID} aria-labelledby={HUB_PANEL_ID+"-tab-"+effectiveId} tabIndex={-1}>
     {current&&loopIndex(current.id)>=0&&<DailyLoop key={session.organizationId+":"+session.userId+":"+current.id} id={current.id} permissions={session.permissions} visible={new Set(tabs.map(t=>t.id))}/>}
     {current&&(hub.id==="settings"||loopIndex(current.id)>=0)&&current.maturity!=="LIVE"&&<p className="ws-settings-status">
      <span className={"ui-tag ui-tag-"+current.maturity.toLowerCase()} title={hint[current.maturity]}>{maturity[current.maturity]}</span>
     </p>}
     {inAutomation?<SettingsHub tabs={tabs} session={session}/>:content}
    </div>
   </PilotMessageProvider>}
   {access.state==="FORBIDDEN"&&<section className="alpha-card" role="alert"><h2>{ar?localizedTabLabel(effectiveId)??access.label:access.label}</h2>
    <p className="alpha-subtle">{words.forbiddenBody}</p>
    <p>{pilotMessage(preferences.language,tabs.length?"Ask your administrator for access. You can still open these workspaces.":"Ask your administrator to assign a workspace to your account.")}</p>
    <div className="ui-actions">{tabs.slice(0,3).map(tab=><a className="ui-btn" key={tab.id} href={workspaceSectionHref(tab.id)}>{title(tab)}</a>)}</div>
    <details><summary>{pilotMessage(preferences.language,"Access details for your administrator")}</summary>
     {words.requires} <code dir="ltr">{access.permission}</code>
    </details></section>}
   {access.state==="DISABLED"&&<section className="alpha-card" role="alert"><h2>{ar?localizedTabLabel(effectiveId)??access.label:access.label}</h2><p className="alpha-subtle">{words.disabledBody}</p></section>}
   {access.state==="UNKNOWN"&&!inAutomation&&<section className="alpha-card" role="alert"><h2>{words.notFound}</h2><p><a href="/app/home">{words.backHome}</a></p></section>}
  </div>

  {cmdOpen&&<div className="sanc-cmd-backdrop" role="dialog" aria-modal="true" aria-label={words.find} onClick={e=>{if(e.target===e.currentTarget)setCmdOpen(false);}}>
   <div className="sanc-cmd-dialog" onKeyDown={e=>{
    if(e.key!=="Tab")return;
    const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input,button:not([disabled]),a[href]'));
    const first=items[0],last=items.at(-1);
    if(e.shiftKey&&document.activeElement===first&&last){e.preventDefault();last.focus();}
    if(!e.shiftKey&&document.activeElement===last&&first){e.preventDefault();first.focus();}
   }}>
    <div className="sanc-cmd-head">
     <IconSearch/>
     <input
      ref={cmdInput} aria-label={words.find} role="combobox" aria-controls="workspace-search-results" aria-expanded="true" aria-autocomplete="list"
      type="search"
      value={cmdQuery}
      onChange={e=>{setCmdQuery(e.target.value);setCmdIndex(0);}}
      onKeyDown={e=>{
       if(e.key==="ArrowDown"){
        e.preventDefault();
        if(cmdMatches.length)setCmdIndex(i=>(i+1)%cmdMatches.length);
       }else if(e.key==="ArrowUp"){
        e.preventDefault();
        if(cmdMatches.length)setCmdIndex(i=>(i-1+cmdMatches.length)%cmdMatches.length);
       }else if(e.key==="Enter"&&activeCmdHit){
        e.preventDefault();
        setCmdOpen(false);
        window.location.assign(workspaceSectionHref(activeCmdHit.id));
       }
      }}
      aria-activedescendant={activeCmdHit?"sanc-cmd-opt-"+activeCmdHit.id:undefined}
      placeholder={words.searchPlaceholder}
     />
     <button type="button" className="sanc-kbd" onClick={()=>setCmdOpen(false)}>Esc</button>
    </div>
    {!cmdQuery.trim()&&hubs.length>0&&<div className="sanc-cmd-chips" aria-label={words.workspaces}>
     {hubs.map(({hub:item})=><button
      key={item.id}
      type="button"
      className="sanc-cmd-chip"
      onClick={()=>{setCmdQuery(title(item));setCmdIndex(0);cmdInput.current?.focus();}}
     >
      <span>{title(item)}</span>
     </button>)}
    </div>}
    <div id="workspace-search-results" className="sanc-cmd-list" role="listbox" aria-label={words.jump+" · "+words.find}>
     {cmdMatches.map((t,idx)=>{
      const j=journeyForTab(t.id);
      const sg=subGroupForTab(t.id);
      const active=idx===activeCmdIdx;
      return <a
       key={t.id}
       id={"sanc-cmd-opt-"+t.id}
       href={workspaceSectionHref(t.id)}
       role="option"
       aria-selected={active}
       data-active={active?"true":undefined}
       className={"sanc-cmd-item"+(active?" sanc-cmd-item-active":"")}
       onMouseEnter={()=>setCmdIndex(idx)}
       onClick={()=>setCmdOpen(false)}
      >
       <span>
        <strong>{title(t)}</strong>{" "}
        <span className="alpha-subtle">· {ar?j.labelAr:j.label}{sg?` / ${ar?sg.labelAr:sg.label}`:""}</span>
       </span>
       <span className={"sanc-journey-dot sanc-tone-"+j.tone} aria-hidden="true"/>
      </a>;
     })}
     {!cmdMatches.length&&<p className="alpha-subtle" style={{textAlign:"center",padding:16}}>{words.noMatches}</p>}
    </div>
   </div>
  </div>}
 </main>;
}
