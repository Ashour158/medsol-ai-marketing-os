"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {SEVERITY_STYLE,groupByDay,inAppEnabled,safeAppLink,toggleInApp,type InboxItem,type Prefs} from "../../lib/notifications-reports";

/** K2 Inbox: personal, tenant-scoped notifications derived from approvals, AI runs, incidents, moments and reports. */
type ListResponse={organizationId:string;userId:string;unreadCount:number;items:InboxItem[];nextCursor:string|null;authorizesActions:false};
type PrefResponse={version:number;briefHourUtc?:number|null;preferences:Prefs;events:{type:string;label:string;severity:string;mutable:boolean;defaultChannels:string[]}[]};
export default function NotificationsInbox({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [data,setData]=useState<ListResponse|null>(null);
 const [unreadOnly,setUnreadOnly]=useState(false);
 const [prefs,setPrefs]=useState<PrefResponse|null>(null),[draft,setDraft]=useState<Prefs>({});
 const [briefHour,setBriefHour]=useState("");
 const [showPrefs,setShowPrefs]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const load=useCallback(async(cursor?:string)=>{
  setError("");
  try{
   const q=new URLSearchParams({...(unreadOnly?{unread:"1"}:{}),...(cursor?{cursor}:{})});
   const v=await apiJson<ListResponse>("notifications"+(q.toString()?"?"+q:""));
   if(v.organizationId!==session.organizationId||v.userId!==session.userId||v.authorizesActions!==false)throw Error("Unexpected inbox scope");
   setData(prev=>cursor&&prev?{...v,items:[...prev.items,...v.items]}:v);
   window.dispatchEvent(new CustomEvent("marketing-unread",{detail:v.unreadCount}));
  }catch(e){setError(e instanceof Error?e.message:tr("Inbox unavailable"));}
 },[session.organizationId,session.userId,unreadOnly]);
 useEffect(()=>{void load();},[load]);
 async function markRead(ids:string[]|"all"){
  setBusy(true);
  try{await apiJson("notifications/read",{method:"POST",body:ids==="all"?{all:true}:{ids}});await load();}
  catch(e){setError(e instanceof Error?e.message:tr("Could not update"));}finally{setBusy(false);}
 }
 async function openPrefs(){
  setShowPrefs(s=>!s);
  if(prefs)return;
  try{
   const next=await apiJson<PrefResponse>("notifications/preferences");
   setPrefs(next);
   setDraft(next.preferences);
   setBriefHour(next.briefHourUtc==null?"":String(next.briefHourUtc));
  }
  catch(e){setError(e instanceof Error?e.message:tr("Preferences unavailable"));}
 }
 async function savePrefs(){
  if(!prefs)return;
  setBusy(true);setMessage("");
  try{
   const body={preferences:draft,expectedVersion:prefs.version,briefHourUtc:briefHour===""?null:Number(briefHour)};
   const saved=await apiJson<{version:number;preferences:Prefs;briefHourUtc:number|null}>("notifications/preferences",{method:"POST",body});
   setPrefs({...prefs,...saved});
   setMessage(tr("Preferences saved."));
  }
  catch(e){setError(e instanceof Error?e.message:tr("Could not save preferences"));}finally{setBusy(false);}
 }
 return <section className="alpha-card" aria-label={tr("Inbox and notifications")}>
  <div className="alpha-status-row">
   <div><h2 style={{margin:0}}>{tr("Inbox")}</h2><p className="alpha-subtle" style={{margin:"4px 0 0"}}>{data?data.unreadCount.toLocaleString(locale)+" "+tr("unread"):tr("Loading…")} {tr("· updates from approvals, AI runs, incidents, marketing moments and scheduled reports")}</p></div>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <label style={{fontSize:".85rem"}}><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)}/> {tr("Unread only")}</label>
    <button type="button" disabled={busy||!data?.unreadCount} onClick={()=>void markRead("all")}>{tr("Mark all read")}</button>
    <button type="button" aria-expanded={showPrefs} onClick={()=>void openPrefs()}>{tr("Preferences")}</button>
   </div>
  </div>
  <div aria-live="polite">{error&&<p role="alert" style={{color:"#b91c1c"}}>{error}</p>}{message&&<p>{message}</p>}</div>
  {showPrefs&&prefs&&<div style={{border:"1px solid var(--line)",borderRadius:10,padding:12,margin:"12px 0"}}>
   <h3 style={{marginTop:0,fontSize:"1rem"}}>{tr("What appears in my inbox")}</h3>
   <p className="alpha-subtle">{tr("Email and Slack/Teams delivery switch on once your organization connects a sender. Critical alerts can't be turned off.")}</p>
   {prefs.events.map(e=><label key={e.type} style={{display:"block",fontSize:".85rem",padding:"3px 0"}}>
    <input type="checkbox" checked={inAppEnabled(draft,e.type,e.defaultChannels)} disabled={!e.mutable}
     onChange={x=>setDraft(d=>toggleInApp(d,e.type,x.target.checked,e.mutable,e.defaultChannels))}/> {tr(e.label)}{!e.mutable&&<span className="alpha-subtle"> {tr("(critical, always on)")}</span>}</label>)}
   {prefs.events.some(event=>event.type==="brief.daily")&&<label>
    {tr("Daily brief time (UTC)")}
    <select value={briefHour} onChange={event=>setBriefHour(event.target.value)}>
     <option value="">{tr("Off")}</option>
     {Array.from({length:24},(_,hour)=><option key={hour} value={hour}>{String(hour).padStart(2,"0")}:00 UTC</option>)}
    </select>
   </label>}
   <button type="button" disabled={busy} onClick={()=>void savePrefs()} style={{marginTop:8}}>{tr("Save preferences")}</button>
  </div>}
  {data&&data.items.length===0&&<p className="alpha-subtle" style={{marginTop:16}}>{unreadOnly?tr("No unread notifications."):tr("Nothing here yet. You'll see approvals waiting for you, AI runs that need attention, incidents and scheduled reports.")}</p>}
  {data&&groupByDay(data.items).map(g=><div key={g.label}>
   <div className="alpha-nav-group">{tr(g.label)}</div>
   <ul className="alpha-status-list">{g.items.map(n=>{const s=SEVERITY_STYLE[n.severity]??SEVERITY_STYLE.INFO;const href=safeAppLink(n.link);return <li key={n.id} style={{alignItems:"flex-start",opacity:n.readAt?.7:1}}>
    <div style={{minWidth:0}}>
     <span style={{fontSize:".68rem",fontWeight:700,padding:"1px 7px",borderRadius:999,background:s.bg,color:s.fg}}>{tr(s.label)}</span>{" "}
     <strong>{tr(n.title)}</strong>{!n.readAt&&<span aria-label={tr("unread")} style={{display:"inline-block",width:8,height:8,borderRadius:4,background:"#2563eb",marginInlineStart:6}}/>}
     <div className="alpha-subtle">{n.body}</div>
     <div className="alpha-subtle" style={{fontSize:".72rem"}}>{new Date(n.createdAt).toLocaleString(locale==="ar"?"ar":undefined)}</div>
    </div>
    <div style={{display:"flex",gap:6,flexShrink:0}}>
     {href&&<a href={href} onClick={()=>{if(!n.readAt)void markRead([n.id]);}}>{tr("Open")}</a>}
     {!n.readAt&&<button type="button" disabled={busy} onClick={()=>void markRead([n.id])}>{tr("Mark read")}</button>}
    </div>
   </li>;})}</ul>
  </div>)}
  {data?.nextCursor&&<button type="button" onClick={()=>void load(data.nextCursor!)}>{tr("Load older")}</button>}
 </section>;
}
