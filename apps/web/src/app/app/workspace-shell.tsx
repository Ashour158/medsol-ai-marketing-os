"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {defaultTabLayout,visibleTabs,type TabLayout} from "@medsol/contracts";
import {buildSession,groupTabs,isMe,parseLayoutResponse,tabAccess,type ResolvedSession} from "../../lib/workspace-shell";
import TabContent from "./tab-content";
import {initials} from "../../lib/ui-format";

/** Small line icons per navigation group (inline SVG; no icon package). */
const GROUP_ICON:Record<string,string>={Home:"M3 10.5 10 4l7 6.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1z",Plan:"M4 5h12v12H4zM4 9h12M8 3v4m4-4v4",
 Create:"m4 16 1-4 8-8 3 3-8 8zM12 5l3 3",Publish:"M4 10 16 4l-3 13-3-5zm6 2 6-8",Measure:"M4 16V9m4 7V5m4 11v-5m4 5V7",
 Intelligence:"M10 3a5 5 0 0 0-3 9v2h6v-2a5 5 0 0 0-3-9zM8 17h4",Admin:"M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-4v2m0 10v2M3 10h2m10 0h2",Operate:"M4 10h3l2-5 3 10 2-5h2"};
function GroupIcon({group}:{group:string}){return <svg className="ui-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={GROUP_ICON[group]??GROUP_ICON.Home}/></svg>;}

/** K1 workspace shell: permission-aware, admin-managed tabs. Navigation is not authorization. */
type Load={state:"loading"}|{state:"signed-out";message?:string}|{state:"ready";session:ResolvedSession;layout:TabLayout;version:number};
const MATURITY_LABEL={LIVE:"",BETA:"Beta",SIMULATION:"Simulation",INTERNAL:"Internal data"} as const;

export default function WorkspaceShell({tabId}:{tabId:string}){
 const [load,setLoad]=useState<Load>({state:"loading"});
 const [navOpen,setNavOpen]=useState(false),[navFilter,setNavFilter]=useState("");
 const refresh=useCallback(async()=>{
  try{
   const meRes=await fetch("/api/marketing/me",{cache:"no-store",credentials:"same-origin"});
   if(meRes.status===401||meRes.status===403){setLoad({state:"signed-out"});return;}
   const me=await meRes.json() as unknown;
   if(!meRes.ok||!isMe(me)){setLoad({state:"signed-out",message:"Your session could not be verified."});return;}
   const [permRes,layoutRes]=await Promise.all([
    fetch("/api/marketing/me/permissions",{cache:"no-store",credentials:"same-origin"}).catch(()=>null),
    fetch("/api/marketing/workspace/layout",{cache:"no-store",credentials:"same-origin"}).catch(()=>null)]);
   const perms=permRes?.ok?await permRes.json().catch(()=>null):null;
   const session=buildSession(me,perms);
   const parsed=layoutRes?.ok?parseLayoutResponse(await layoutRes.json().catch(()=>null),me.organizationId):{layout:defaultTabLayout(),version:0};
   setLoad({state:"ready",session,layout:parsed.layout,version:parsed.version});
  }catch{setLoad({state:"signed-out",message:"The workspace service is unavailable."});}
 },[]);
 useEffect(()=>{void refresh();},[refresh]);
 const tabs=useMemo(()=>load.state==="ready"?visibleTabs(load.session.permissions,load.layout,load.session.roleKey):[],[load]);
 useEffect(()=>{setNavOpen(false);},[tabId]);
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

 if(load.state==="loading")return <main className="alpha-shell"><p role="status">Loading your workspace…</p></main>;
 if(load.state==="signed-out")return <main className="alpha-shell" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
  <section className="alpha-card" style={{maxWidth:520,margin:"10vh auto"}}>
   <div className="alpha-kicker">Marketing OS</div>
   <h1 style={{fontSize:"1.6rem"}}>Sign in to your workspace</h1>
   {load.message&&<p role="alert">{load.message}</p>}
   <p className="alpha-subtle">Use your organization's single sign-on. Your role decides which workspaces you see.</p>
   <a href="/api/auth/login" style={{display:"inline-block",padding:"11px 16px",background:"#124d83",color:"#fff",borderRadius:8,fontWeight:700,textDecoration:"none"}}>Sign in with organization SSO</a>
  </section>
 </main>;
 const {session,layout,version}=load;
 const access=tabAccess(tabId,session,layout,session.roleKey);
 const current=access.state==="OK"?access.tab:null;
 async function signOut(){
  await fetch("/api/auth/logout",{method:"POST",headers:{"content-type":"application/json"}}).catch(()=>null);
  window.location.href="/app";
 }
 return <main className="alpha-shell">
  <header className="alpha-header ws-no-print">
   <div style={{display:"flex",alignItems:"center",gap:12}}><span className="alpha-brand-mark" aria-hidden="true" style={{width:34,height:34}}>M</span>
    <div><div className="alpha-brand" style={{fontSize:".66rem"}}>MEDSOL MARKETING OS</div>
    <h1 style={{margin:"2px 0 0"}}>{current?.label??"Workspace"}</h1></div></div>
   <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
    <button type="button" className="ws-menu-button" aria-expanded={navOpen} aria-controls="ws-nav" onClick={()=>setNavOpen(o=>!o)}>Menu</button>
    <a href="/app/inbox" className="ui-btn" style={{textDecoration:"none"}} aria-label={"Open inbox"+(unread?", "+unread+" unread":"")}>Inbox{unread?<span className="ui-inbox-dot">{unread>99?"99+":unread}</span>:null}</a>
    <div className="ui-user"><span className="ui-avatar" aria-hidden="true">{initials(session.email)}</span>
     <span><strong>{session.email}</strong><small>{(session.roleKey??session.role).toLowerCase().replace(/_/g," ")}{session.permissionSource==="ROLE_TEMPLATE_FALLBACK"?" · default role":""}</small></span></div>
    <button type="button" className="ui-btn" onClick={()=>void signOut()}>Sign out</button>
   </div>
  </header>
  <nav id="ws-nav" aria-label="Workspaces" className={"alpha-sidebar ws-nav ws-no-print"+(navOpen?" ws-nav-open":"")}>
   <input className="ui-nav-filter ui-search" type="search" placeholder="Find a workspace" aria-label="Find a workspace" value={navFilter} onChange={e=>setNavFilter(e.target.value)}/>
   {groupTabs(tabs).map(g=>{const items=g.tabs.filter(t=>t.label.toLowerCase().includes(navFilter.trim().toLowerCase()));if(!items.length)return null;
    return <div key={g.group}>
    <div className="alpha-nav-group">{g.group}</div>
    {items.map(t=><a key={t.id} href={t.path} aria-current={t.id===tabId?"page":undefined}>
     <GroupIcon group={g.group}/><span>{t.label}</span>{MATURITY_LABEL[t.maturity]&&<span className={"ui-tag ui-tag-"+t.maturity.toLowerCase()}>{MATURITY_LABEL[t.maturity]}</span>}
    </a>)}
   </div>;})}
   <p className="alpha-subtle" style={{margin:"16px 8px 4px",fontSize:".74rem"}}>Menus follow your role. The server checks every action.</p>
  </nav>
  <div className="alpha-content">
   {access.state==="OK"&&<TabContent tab={access.tab} session={session} layout={layout} layoutVersion={version} onLayoutSaved={()=>void refresh()}/>}
   {access.state==="FORBIDDEN"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2>
    <p>You don't have access to this workspace. It needs the <code>{access.permission}</code> permission. Ask your organization administrator if you need it.</p></section>}
   {access.state==="DISABLED"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2><p>Your administrator has turned this workspace off for your organization.</p></section>}
   {access.state==="UNKNOWN"&&<section className="alpha-card" role="alert"><h2>Workspace not found</h2><p><a href="/app/home">Go to Home</a></p></section>}
  </div>
 </main>;
}
