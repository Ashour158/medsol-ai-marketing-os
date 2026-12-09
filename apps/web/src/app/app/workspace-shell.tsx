"use client";
import {isBusy,withBusyRetry} from "../../lib/busy-retry";
import {Fragment,useCallback,useEffect,useMemo,useRef,useState} from "react";
import {defaultTabLayout,pilotMessage,visibleTabs,type TabLayout} from "@medsol/contracts";
import {STEP_UP_EVENT,workspaceReturnPath} from "../../lib/step-up";
import {buildSession,isMe,parseLayoutResponse,tabAccess,type ResolvedSession,firstTab} from "../../lib/workspace-shell";
import {
 JOURNEY_STAGES,
 journeyForTab,
 nextContextualStep,
 resolveThemeMode,
 searchWorkspaces,
 subGroupForTab,
 subGroupsForJourney,
 type ThemeMode,
} from "../../lib/workspace-journey";
import {PilotMessageProvider} from "../../lib/pilot-messages";
import TabContent from "./tab-content";
import SettingsHub from "./settings-hub";
import {automationLinks,isSettingsTab,navigationGroups,relatedWorkspaces,settingsSections,workspaceHref} from "../../lib/workspace-experience";
import {apiJson,can} from "../../lib/workspace-session";
import {CopilotSlideOver} from "../../features/copilot/CopilotPanel";
import {shellPreferences,SHELL_MESSAGES,type WorkspacePreferences} from "../../lib/workspace-language";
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

type Load={state:"loading"}|{state:"busy"}|{state:"signed-out";message?:string}|{state:"ready";session:ResolvedSession;layout:TabLayout;version:number};

export default function WorkspaceShell({tabId}:{tabId:string}){
 const [load,setLoad]=useState<Load>({state:"loading"});
 const [preferences,setPreferences]=useState(shellPreferences(null));
 const [stepUp,setStepUp]=useState(false);
 const [theme,setTheme]=useState<ThemeMode>("system");
 const [cmdOpen,setCmdOpen]=useState(false);
 const [cmdQuery,setCmdQuery]=useState("");
 const [cmdIndex,setCmdIndex]=useState(0);
 const [navOpen,setNavOpen]=useState(false);
 const [navFilter,setNavFilter]=useState("");
 const [collapsedIds,setCollapsedIds]=useState<ReadonlySet<string>>(()=>new Set(
  JOURNEY_STAGES.filter(stage=>stage.id!==journeyForTab(tabId).id).map(stage=>stage.id),
 ));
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
   if(!meRes.ok||!isMe(me)){setLoad({state:"signed-out",message:"Session could not be verified."});return;}
   const get=(path:string)=>withBusyRetry(()=>fetch("/api/marketing/"+path,{cache:"no-store",credentials:"same-origin"})).catch(()=>null);
   const [permRes,prefRes]=await Promise.all([get("me/permissions"),get("workspace/preferences")]);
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
  }catch{setLoad({state:"signed-out",message:"Workspace service unavailable."});}
 },[]);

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
 const journeyGroups=useMemo(()=>navigationGroups(tabs),[tabs]);
 const cmdMatches=useMemo(()=>searchWorkspaces(tabs,cmdQuery).slice(0,14),[tabs,cmdQuery]);
 useEffect(()=>{setNavOpen(false);},[tabId]);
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
  <h2>Workspace busy</h2><p className="alpha-subtle">Too many requests at once.</p>
  <button type="button" className="ui-btn ui-btn-primary" onClick={()=>{setLoad({state:"loading"});void refresh();}}>Try again</button></section></main>;
 if(load.state==="signed-out")return <main className="alpha-shell" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
  <section className="alpha-card" style={{maxWidth:460,margin:"10vh auto"}}>
   <div className="alpha-kicker">MedSol Marketing OS</div>
   <h1 className="sanc-display">Sign in</h1>
   {load.message&&<p role="alert">{load.message}</p>}
   <a href="/api/auth/login" className="ui-btn ui-btn-primary">Sign in with SSO</a>
  </section>
 </main>;

 const {session,layout,version}=load;
 const settingsTabs=settingsSections(tabs).flatMap(section=>section.tabs);
 const general=settingsTabs.find(tab=>tab.id==="settings")??settingsTabs[0];
 const automationAllowed=automationLinks(tabs,session).length>0;
 const settingsEntry=general?workspaceHref(general):automationAllowed?"/app/settings?panel=automation":null;
 const effectiveId=tabId==="settings"&&general?general.id:tabId;
 const access=tabAccess(effectiveId,session,layout,session.roleKey);
 const inAutomation=effectiveId==="automation"&&automationAllowed;
 const inSettings=inAutomation||isSettingsTab(effectiveId)&&access.state==="OK";
 const current=access.state==="OK"?access.tab:null;
 const ar=preferences.language==="ar";
 const title=(tab:{label:string;labelAr:string})=>ar?tab.labelAr:tab.label;
 const settingsLabel=ar?"الإعدادات":"Settings";
 const requestedPath=inAutomation?"/app/settings?panel=automation":current?workspaceHref(current):"/app/"+tabId;
 const content=access.state==="OK"?<TabContent tab={access.tab} session={session} layout={layout} layoutVersion={version} onLayoutSaved={()=>void refresh()}/>:null;
 const maturity={LIVE:"",BETA:words.beta,SIMULATION:words.simulation,INTERNAL:words.internal};
 const hint=MATURITY_HINT[preferences.language];
 const currentJourney=current?journeyForTab(current.id):null;
 const currentSubGroup=current?subGroupForTab(current.id):null;
 const nextStep=current?nextContextualStep(current.id,tabs):null;
 const related=current&&!inSettings&&current.id!=="home"?relatedWorkspaces(current.id,tabs):[];

 const filterQuery=navFilter.trim().toLowerCase();
 const filtering=filterQuery.length>0;
 const allCollapsed=journeyGroups.length>0&&journeyGroups.every(g=>collapsedIds.has(g.id));
 function toggleAllJourneys(){
  setCollapsedIds(allCollapsed?new Set():new Set(journeyGroups.map(g=>g.id)));
 }
 function toggleJourney(id:string){
  if(filtering)return;
  setCollapsedIds(prev=>{
   const next=new Set(prev);
   if(next.has(id))next.delete(id);
   else next.add(id);
   return next;
  });
 }

 const activeCmdIdx=cmdMatches.length?Math.min(cmdIndex,cmdMatches.length-1):-1;
 const activeCmdHit=activeCmdIdx>=0?cmdMatches[activeCmdIdx]:undefined;
 const journeyChips=journeyGroups.filter(g=>g.id!=="pinned");

 async function signOut(){
  await fetch("/api/auth/logout",{method:"POST",headers:{"content-type":"application/json"}}).catch(()=>null);
  window.location.href="/app";
 }

 return <main className="alpha-shell">
  <a className="ui-skip-link" href="#workspace-content">{ar?"تخطَّ إلى المحتوى":"Skip to content"}</a>

  <header className="alpha-header ws-no-print">
   <div style={{display:"flex",alignItems:"center",gap:12}}>
    <span className="alpha-brand-mark" aria-hidden="true" style={{width:36,height:36}}>M</span>
    <div>
     <div className="alpha-brand" style={{fontSize:".65rem"}}>MEDSOL MARKETING OS</div>
     <h1 style={{margin:"1px 0 0"}}>{inSettings?settingsLabel:current?title(current):words.workspace}</h1>
    </div>
   </div>

   <div className="ui-shell-tools">
    <button type="button" className="ws-menu-button" aria-expanded={navOpen} aria-controls="ws-nav" onClick={()=>setNavOpen(o=>!o)}>{words.menu}</button>
    <button type="button" className="sanc-cmd-trigger" onClick={()=>{setCmdOpen(true);setCmdQuery("");setCmdIndex(0);}} aria-label={words.find}>
     <IconSearch/><span>{ar?"بحث":"Jump"}</span><kbd className="sanc-kbd">⌘K</kbd>
    </button>
    {can(session,"agents:view")&&<PilotMessageProvider language={preferences.language}><CopilotSlideOver session={session}/></PilotMessageProvider>}
    {tabs.some(tab=>tab.id==="inbox")&&<a href="/app/inbox" className="sanc-icon-btn" aria-label={words.inbox} aria-describedby={unread?"workspace-inbox-unread":undefined}>
     {words.inbox}{unread?<span id="workspace-inbox-unread" className="ui-inbox-dot">{unread>99?"99+":new Intl.NumberFormat(ar?"ar":"en").format(unread)}</span>:null}
    </a>}
    <button type="button" className="sanc-icon-btn" onClick={toggleTheme} title={ar?"تبديل المظهر":"Toggle daylight / dark theme"} aria-label="Toggle theme">
     {theme==="dark"?<IconSun/>:<IconMoon/>}
    </button>
    {tabs.some(tab=>tab.id==="settings")&&<a className="sanc-icon-btn" href="/app/settings" title={ar?"تغيير اللغة في الإعدادات":"Change language in Settings"} lang={ar?"ar":"en"}>{ar?"AR":"EN"}</a>}
    <div className="ui-user">
     <span className="ui-avatar" aria-hidden="true">{initials(session.email)}</span>
     <span><strong>{session.email.split("@")[0]}</strong><small>{(session.roleKey??session.role).toLowerCase().replace(/_/g," ")}{session.brandScoped?" · scoped":""}</small></span>
    </div>
    <button type="button" className="ui-btn" onClick={()=>void signOut()}>{words.signOut}</button>
   </div>
  </header>

  <nav id="ws-nav" aria-label={ar?"مساحات العمل":"Workspaces"} className={"alpha-sidebar ws-nav ws-no-print"+(navOpen?" ws-nav-open":"")}>
   <div className="sanc-nav-tools">
    <input className="ui-nav-filter ui-search" type="search" placeholder={words.find} aria-label={words.find} value={navFilter} onChange={e=>setNavFilter(e.target.value)}/>
    {journeyGroups.length>1&&!filtering&&<button
     type="button"
     className="sanc-nav-toggle"
     aria-pressed={allCollapsed}
     onClick={toggleAllJourneys}
    >
     {allCollapsed?(ar?"توسيع الكل":"Expand all"):(ar?"طي الكل":"Collapse all")}
    </button>}
   </div>
   {tabs.some(t=>t.id==="home")&&!filtering&&<a className="ws-area-link" href="/app/home"
    aria-current={tabId==="home"?"page":undefined}>{ar?"الرئيسية":"Home"}</a>}
   {journeyGroups.map(group=>{
    const items=filtering
     ?group.tabs.filter(t=>{
      const sg=subGroupForTab(t.id);
      return [t.label,t.labelAr,t.id,sg?.label??"",sg?.labelAr??""].some(name=>name.toLowerCase().includes(filterQuery));
     })
     :group.tabs;
    if(!items.length)return null;
    const isOpen=filtering||!collapsedIds.has(group.id);
    const subGroups=subGroupsForJourney({...group,tabs:items});
    return <details key={group.id} open={isOpen} data-tone={group.tone} className="sanc-journey" role="group" aria-labelledby={"ws-nav-"+group.id}>
     <summary id={"ws-nav-"+group.id} onClick={e=>{e.preventDefault();toggleJourney(group.id);}}>
      <span className={"sanc-journey-dot sanc-tone-"+group.tone} aria-hidden="true"/>
      <span>{ar?group.labelAr:group.label}</span>
     </summary>
     <div className="sanc-journey-list">
      {subGroups.length>0
       ?subGroups.map(sg=><Fragment key={sg.id}>
        <div className="sanc-subgroup-label">{ar?sg.labelAr:sg.label}</div>
        {sg.tabs.map(t=><a key={t.id} href={t.path} aria-current={t.id===tabId?"page":undefined}>
         <span>{title(t)}</span>
         {t.maturity!=="LIVE"&&<span className={"ui-tag ui-tag-"+t.maturity.toLowerCase()} title={hint[t.maturity]}>{maturity[t.maturity]}</span>}
        </a>)}
       </Fragment>)
       :items.map(t=><a key={t.id} href={t.path} aria-current={t.id===tabId?"page":undefined}>
        <span>{title(t)}</span>
        {t.maturity!=="LIVE"&&<span className={"ui-tag ui-tag-"+t.maturity.toLowerCase()} title={hint[t.maturity]}>{maturity[t.maturity]}</span>}
       </a>)}
     </div>
    </details>;
   })}
   {settingsEntry&&<a className="ws-area-link ws-settings-entry" href={settingsEntry}
    aria-current={inSettings?"page":undefined}>{settingsLabel}</a>}
   {filtering&&tabs.filter(t=>(t.id==="home"||isSettingsTab(t.id)&&t.id!=="settings")&&[t.label,t.labelAr,t.id].some(label=>label.toLowerCase().includes(filterQuery)))
    .map(tab=><a key={tab.id} className="ws-area-link" href={workspaceHref(tab)}>{title(tab)}</a>)}
  </nav>

  <div className="alpha-content" id="workspace-content" tabIndex={-1}>
   {stepUp&&<div className="ui-feedback" role="alert"><a ref={signInAgain} className="ui-btn ui-btn-primary"
    href={"/api/auth/login?returnTo="+encodeURIComponent(workspaceReturnPath(requestedPath)??"/app")}>
    {pilotMessage(preferences.language,"Sign in again to continue")}</a></div>}

   {current&&currentJourney&&!inSettings&&current.id!=="home"&&<div className="sanc-journey-bar ws-no-print">
    <div className="sanc-crumb">
     <span className={"sanc-step-tag sanc-pill-"+currentJourney.tone}>{currentJourney.step} · {ar?currentJourney.labelAr:currentJourney.label}</span>
     {currentSubGroup&&<span className="sanc-subcrumb">{ar?currentSubGroup.labelAr:currentSubGroup.label}</span>}
     {current.maturity!=="LIVE"&&<span className={"ui-tag ui-tag-"+current.maturity.toLowerCase()} style={{margin:0}} title={hint[current.maturity]}>{maturity[current.maturity]}</span>}
    </div>
    <div style={{display:"flex",alignItems:"center",gap:8}}>
     {preferences.helpEnabled&&session.permissions.includes("support:view")&&<a className="ui-btn ui-btn-ghost" style={{minHeight:30,padding:"3px 9px"}} href={current.helpHref}>{words.help}</a>}
     {nextStep&&<a className="sanc-next-link" data-tone={nextStep.tone} href={workspaceHref(tabs.find(tab=>tab.id===nextStep.id)!)}>
      <span>{ar?"التالي":"Next"} · {ar?nextStep.labelAr:nextStep.label}</span>
      <IconArrow/>
     </a>}
    </div>
   </div>}

   {related.length>0&&<nav className="ws-related ws-no-print" aria-label={ar?"أدوات مرتبطة":"Related tools"}>
    {related.map(tab=><a className="ui-btn ui-btn-ghost" key={tab.id} href={workspaceHref(tab)}>{title(tab)}</a>)}
   </nav>}
   {(inSettings||content)&&<PilotMessageProvider language={preferences.language}>
    {inSettings?<SettingsHub tabs={tabs} session={session} active={effectiveId}>
     {current&&current.maturity!=="LIVE"&&<p className="ws-settings-status"><span className={"ui-tag ui-tag-"+current.maturity.toLowerCase()}
      title={hint[current.maturity]}>{maturity[current.maturity]}</span></p>}
     {content}
    </SettingsHub>:content}
   </PilotMessageProvider>}
   {access.state==="FORBIDDEN"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2>
    <p className="alpha-subtle">{ar?"ليست لديك صلاحية الوصول إلى مساحة العمل هذه.":"You don't have access to this workspace."} {ar?"يتطلب:":"Requires"} <code>{access.permission}</code>.</p></section>}
   {access.state==="DISABLED"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2><p className="alpha-subtle">{ar?"معطّل من قِبل المسؤول.":"Disabled by administrator."}</p></section>}
   {access.state==="UNKNOWN"&&!inAutomation&&<section className="alpha-card" role="alert"><h2>{ar?"غير موجود":"Not found"}</h2><p><a href="/app/home">{ar?"الرئيسية":"Home"}</a></p></section>}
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
      ref={cmdInput}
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
        window.location.assign(workspaceHref(activeCmdHit));
       }
      }}
      aria-activedescendant={activeCmdHit?"sanc-cmd-opt-"+activeCmdHit.id:undefined}
      placeholder={ar?"ابحث عن مساحة عمل أو رحلة…":"Search workspaces or journeys…"}
     />
     <button type="button" className="sanc-kbd" onClick={()=>setCmdOpen(false)}>Esc</button>
    </div>
    {!cmdQuery.trim()&&journeyChips.length>0&&<div className="sanc-cmd-chips" aria-label={ar?"الرحلات":"Journeys"}>
     {journeyChips.map(g=><button
      key={g.id}
      type="button"
      className="sanc-cmd-chip"
      onClick={()=>{setCmdQuery(ar?g.labelAr:g.label);setCmdIndex(0);cmdInput.current?.focus();}}
     >
      <span className={"sanc-journey-dot sanc-tone-"+g.tone} aria-hidden="true"/>
      <span>{ar?g.labelAr:g.label}</span>
     </button>)}
    </div>}
    <div className="sanc-cmd-list" role="listbox" aria-label={words.find}>
     {cmdMatches.map((t,idx)=>{
      const j=journeyForTab(t.id);
      const sg=subGroupForTab(t.id);
      const active=idx===activeCmdIdx;
      return <a
       key={t.id}
       id={"sanc-cmd-opt-"+t.id}
       href={workspaceHref(t)}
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
     {!cmdMatches.length&&<p className="alpha-subtle" style={{textAlign:"center",padding:16}}>{ar?"لا توجد نتائج":"No matching workspace"}</p>}
    </div>
   </div>
  </div>}
 </main>;
}
