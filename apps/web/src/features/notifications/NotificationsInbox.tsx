"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useRef,useState} from "react";
import {formatDateTime,humanError} from "../../lib/approvals-ui";
import {localizeDigits} from "../../lib/ui-format";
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
 const errorRef=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 const load=useCallback(async(cursor?:string)=>{
  setError("");
  try{
   const q=new URLSearchParams({...(unreadOnly?{unread:"1"}:{}),...(cursor?{cursor}:{})});
   const v=await apiJson<ListResponse>("notifications"+(q.toString()?"?"+q:""));
   if(v.organizationId!==session.organizationId||v.userId!==session.userId||v.authorizesActions!==false)throw Error("Unexpected inbox scope");
   setData(prev=>cursor&&prev?{...v,items:[...prev.items,...v.items]}:v);
   window.dispatchEvent(new CustomEvent("marketing-unread",{detail:v.unreadCount}));
  }catch(e){setError(tr(humanError(e)));}
 },[session.organizationId,session.userId,unreadOnly]);
 useEffect(()=>{void load();},[load]);
 async function markRead(ids:string[]|"all"){
  setBusy(true);
  try{await apiJson("notifications/read",{method:"POST",body:ids==="all"?{all:true}:{ids}});await load();}
  catch(e){setError(tr(humanError(e)));}finally{setBusy(false);}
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
  catch(e){setError(tr(humanError(e)));}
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
  catch(e){setError(tr(humanError(e)));}finally{setBusy(false);}
 }
 return <section className="ui-page" aria-label={tr("Inbox and notifications")}>
  <header className="ui-page-head">
   <div><h2>{tr("Inbox")}</h2><p className="ui-lead">{data?localizeDigits(data.unreadCount.toLocaleString(locale==="ar"?"ar":"en-GB"))+" "+tr("unread"):tr("Loading…")} {tr("· updates from approvals, AI runs, incidents, marketing moments and scheduled reports")}</p></div>
   <div className="ui-actions">
    <label><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)}/> {tr("Unread only")}</label>
    <button type="button" className="ui-btn" disabled={busy||!data?.unreadCount} onClick={()=>void markRead("all")}>{tr("Mark all read")}</button>
    <button type="button" className="ui-btn" aria-expanded={showPrefs} onClick={()=>void openPrefs()}>{tr("Preferences")}</button>
   </div>
  </header>
  {error&&<p role="alert" ref={errorRef} tabIndex={-1} className="ui-feedback ui-feedback-error">{error}</p>}
  {message&&<p role="status" className="ui-feedback">{message}</p>}
  {showPrefs&&prefs&&<fieldset className="ui-fieldset ui-form-stack" disabled={busy}>
   <legend>{tr("What appears in my inbox")}</legend>
   <p className="ui-hint">{tr("Email and Slack/Teams delivery switch on once your organization connects a sender. Critical alerts can't be turned off.")}</p>
   {prefs.events.map(e=><label key={e.type}>
    <input type="checkbox" checked={inAppEnabled(draft,e.type,e.defaultChannels)} disabled={!e.mutable}
     onChange={x=>setDraft(d=>toggleInApp(d,e.type,x.target.checked,e.mutable,e.defaultChannels))}/> {tr(e.label)}{!e.mutable&&<span className="ui-muted"> {tr("(critical, always on)")}</span>}</label>)}
   {prefs.events.some(event=>event.type==="brief.daily")&&<label>
    {tr("Daily brief time (UTC)")}
    <select value={briefHour} onChange={event=>setBriefHour(event.target.value)}>
     <option value="">{tr("Off")}</option>
     {Array.from({length:24},(_,hour)=><option key={hour} value={hour}>{String(hour).padStart(2,"0")}:00 UTC</option>)}
    </select>
   </label>}
   <div className="ui-actions"><button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void savePrefs()}>{tr("Save preferences")}</button></div>
  </fieldset>}
  {!data&&!error&&<div className="ui-skeleton-list" aria-busy="true"><div/><div/><div/></div>}
  {data&&data.items.length===0&&<div className="ui-empty"><h3>{unreadOnly?tr("No unread notifications."):tr("Your inbox is empty")}</h3>
   {!unreadOnly&&<p>{tr("Nothing here yet. You'll see approvals waiting for you, AI runs that need attention, incidents and scheduled reports.")}</p>}
   <p><a href="/app/approvals">{tr("Check approvals waiting for me")}</a></p></div>}
  {data&&groupByDay(data.items).map(g=><section key={g.label} aria-label={tr(g.label)}>
   <h3>{tr(g.label)}</h3>
   <ul className="ui-list">{g.items.map(n=>{const s=SEVERITY_STYLE[n.severity]??SEVERITY_STYLE.INFO;const href=safeAppLink(n.link);return <li key={n.id} className="ui-list-item">
    <div className="ui-list-main">
     <div className="ui-tile-top"><span className="ui-badge">{tr(s.label)}</span>{!n.readAt&&<span className="ui-badge">{tr("Unread")}</span>}</div>
     <h4>{tr(n.title)}</h4>
     <p>{n.body}</p>
     <p className="ui-muted"><time dateTime={n.createdAt}>{formatDateTime(n.createdAt,locale)}</time></p>
    </div>
    <div className="ui-list-side">
     {href&&<a className="ui-btn" href={href} onClick={()=>{if(!n.readAt)void markRead([n.id]);}}>{tr("Open")}</a>}
     {!n.readAt&&<button type="button" className="ui-btn ui-btn-ghost" disabled={busy} onClick={()=>void markRead([n.id])}>{tr("Mark read")}</button>}
    </div>
   </li>;})}</ul>
  </section>)}
  {data?.nextCursor&&<button type="button" className="ui-btn" disabled={busy} onClick={()=>void load(data.nextCursor!)}>{tr("Load older")}</button>}
 </section>;
}
