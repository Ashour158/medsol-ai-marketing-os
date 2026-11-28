"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {defaultTabLayout,visibleTabs,type TabLayout} from "@medsol/contracts";
import {buildSession,groupTabs,isMe,parseLayoutResponse,tabAccess,type ResolvedSession} from "../../lib/workspace-shell";
import TabContent from "./tab-content";

/** K1 workspace shell: permission-aware, admin-managed tabs. Navigation is not authorization. */
type Load={state:"loading"}|{state:"signed-out";message?:string}|{state:"ready";session:ResolvedSession;layout:TabLayout;version:number};
const MATURITY_LABEL={LIVE:"",BETA:"Beta",SIMULATION:"Simulation"} as const;

export default function WorkspaceShell({tabId}:{tabId:string}){
 const [load,setLoad]=useState<Load>({state:"loading"});
 const [navOpen,setNavOpen]=useState(false);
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
  <header className="alpha-header ws-no-print" style={{padding:"16px 22px"}}>
   <div><div className="alpha-brand"><span className="alpha-brand-mark" aria-hidden="true">M</span>AI MARKETING OS</div>
    <h1 style={{fontSize:"1.4rem",margin:"6px 0 0"}}>{current?.label??"Workspace"}</h1></div>
   <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
    <button type="button" className="ws-menu-button" aria-expanded={navOpen} aria-controls="ws-nav" onClick={()=>setNavOpen(o=>!o)}>Menu</button>
    <a href="/app/inbox" className="alpha-environment" style={{color:"#fff",textDecoration:"none"}} aria-label={"Open inbox"+(unread?", "+unread+" unread":"")}>Inbox{unread?<span style={{marginLeft:6,background:"#f59e0b",color:"#1f2937",borderRadius:999,padding:"0 7px",fontWeight:800,fontSize:".75rem"}}>{unread>99?"99+":unread}</span>:null}</a>
    <div className="alpha-environment"><strong>{session.email}</strong><br/>{session.roleKey??session.role}{session.permissionSource==="ROLE_TEMPLATE_FALLBACK"?" · default role":""}</div>
    <button type="button" onClick={()=>void signOut()} style={{background:"transparent",color:"#fff",border:"1px solid #92bacb",borderRadius:8,padding:"8px 12px",cursor:"pointer"}}>Sign out</button>
   </div>
  </header>
  <nav id="ws-nav" aria-label="Workspaces" className={"alpha-sidebar ws-nav ws-no-print"+(navOpen?" ws-nav-open":"")}>
   {groupTabs(tabs).map(g=><div key={g.group}>
    <div className="alpha-nav-group">{g.group}</div>
    {g.tabs.map(t=><a key={t.id} href={t.path} aria-current={t.id===tabId?"page":undefined}
     style={t.id===tabId?{background:"#e7f2f5",color:"#075d65",fontWeight:650}:undefined}>
     {t.label}{MATURITY_LABEL[t.maturity]&&<span className="alpha-pill" style={{marginLeft:6,fontSize:".62rem",padding:"1px 6px"}}>{MATURITY_LABEL[t.maturity]}</span>}
    </a>)}
   </div>)}
   <p className="alpha-subtle" style={{marginTop:16}}>Menus follow your role. The server checks every action.</p>
   <a href="/" style={{fontSize:".72rem"}}>Classic Command Center</a>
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
