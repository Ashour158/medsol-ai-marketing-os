// Blueprint: WF93
"use client";
import {useCallback,useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {CHANNEL_LABEL,canDecideTemplate,canSubmitTemplate,filterThreads,inboxCounts,outcomeTone,replyBody,type InboxFilter,type InboxThread,type InboxView,type ReplyTemplate} from "../../lib/social-inbox";
import {EmptyState,ErrorBanner,InlineNotice,LoadingState,MetricStrip,PageHero,SanctuaryCard,StatusPill,SubTabPills} from "../../components/sanctuary";

const BASE="growth/inbox/";
/** WF93 unified social inbox: threads, advisory buyer tags, suggested replies, person-sent replies and governed reply templates. */
export default function SocialInbox({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const has=(p:string)=>session.permissions.some(x=>x===p),view=has("social:view"),manage=has("social:schedule");
 const [data,setData]=useState<InboxView|null>(null),[error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState<string|null>(null);
 const [filter,setFilter]=useState<InboxFilter>("ALL");
 const load=useCallback(async()=>{try{setData(await apiJson<InboxView>(BASE+"threads"));setError(null);}catch(e){setError((e as Error).message);}},[]);
 useEffect(()=>{if(view)void load();},[view,load]);
 const post=async(path:string,body:unknown,done?:string)=>{setBusy(true);try{const r=await apiJson<{simulated?:boolean}>(BASE+path,{method:"POST",body});
  setNotice(r?.simulated?tr("Recorded as a simulated send. Nothing was posted."):done??null);await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 if(!view)return <p>{tr("Social access required.")}</p>;
 const counts=data?inboxCounts(data.threads):null,threads=data?filterThreads(data.threads,filter):[];
 const anyLive=!!data?.connectors.some(c=>c.allowed);
 return <section className="ws-panel">
  <PageHero title={tr("Social inbox")} kicker={tr("Growth")} honestStatus={anyLive?"REVIEW_REQUIRED":"SIMULATION"}
   subtitle={tr("Comments and messages from Instagram, Facebook and TikTok in one place. Buyer tags and reply suggestions are advisory; a person sends replies.")}
   actions={manage?<span><button type="button" disabled={busy} onClick={()=>void post("sync",{source:"meta"},tr("Inbox refreshed."))}>{tr("Refresh Instagram and Facebook")}</button>{" "}
    <button type="button" disabled={busy} onClick={()=>void post("sync",{source:"tiktok"},tr("Inbox refreshed."))}>{tr("Refresh TikTok")}</button></span>:undefined}/>
  {!anyLive&&data&&<InlineNotice tone="info" message={tr("Live inbox connectors are off. The inbox shows a labelled simulation feed and replies are recorded, not sent.")}/>}
  {error&&<ErrorBanner message={error} onRetry={()=>void load()} retryLabel={tr("Retry")}/>}
  {notice&&<InlineNotice tone="ok" message={notice}/>}
  {!data&&!error&&<LoadingState label={tr("Loading inbox")}/>}
  {counts&&<MetricStrip ariaLabel={tr("Inbox summary")} items={[{id:"t",label:tr("Threads"),value:counts.total},{id:"b",label:tr("Buyer intent"),value:counts.buyers},
   {id:"l",label:tr("Lead candidates"),value:counts.leads},{id:"r",label:tr("Retention (days)"),value:data!.retentionDays}]}/>}
  {data&&<SubTabPills ariaLabel={tr("Filter threads")} activeId={filter} onChange={id=>setFilter(id as InboxFilter)} items={[
   {id:"ALL",label:tr("All"),count:counts!.total},{id:"BUYER",label:tr("Buyer intent"),count:counts!.buyers},
   {id:"INSTAGRAM",label:tr("Instagram")},{id:"FACEBOOK",label:tr("Facebook")},{id:"TIKTOK",label:tr("TikTok")}]}/>}
  {data&&!threads.length&&<EmptyState title={tr("No conversations yet")} hint={manage?tr("Refresh the inbox to read new comments and messages."):undefined}/>}
  {threads.map(t=><ThreadCard key={t.id} thread={t} templates={data!.templates} manage={manage} busy={busy} post={post}/>)}
  <TemplatesCard data={data} session={session} manage={manage} busy={busy} post={post}/>
 </section>;
}

function ThreadCard({thread:t,templates,manage,busy,post}:{thread:InboxThread;templates:ReplyTemplate[];manage:boolean;busy:boolean;post:(p:string,b:unknown,d?:string)=>Promise<void>}){
 const tr=usePilotMessages();
 const [text,setText]=useState(t.suggestedReply.templateId?"":t.suggestedReply.text),[templateId,setTemplateId]=useState<string>(t.suggestedReply.templateId??"");
 const approved=templates.filter(x=>x.status==="APPROVED"),body=replyBody(text,templateId||null);
 return <SanctuaryCard title={t.authorHandle} subtitle={tr(t.kind==="DM"?"Direct message":"Comment")+" · "+new Date(t.lastMessageAt).toLocaleString()}
  badge={<span><StatusPill label={CHANNEL_LABEL[t.channel]} tone="neutral"/>{" "}
   <StatusPill label={tr(t.buyerTag==="BUYER_INTENT"?"Buyer intent":"General")} tone={t.buyerTag==="BUYER_INTENT"?"ok":"neutral"} title={tr(t.buyerTagSource==="HUMAN"?"Set by a person":"Advisory tag")}/>
   {t.leadCandidate&&<>{" "}<StatusPill label={tr("Lead candidate")} tone="plum"/></>}
   {t.simulated&&<>{" "}<StatusPill label={tr("Simulation")} tone="sim"/></>}</span>}>
  <ul className="sanc-list">{t.messages.map(m=><li key={m.id}><strong>{m.direction==="INBOUND"?m.authorHandle:tr("You")}</strong>: <span dir="auto">{m.text}</span>
   {m.sendOutcome&&<>{" "}<StatusPill label={tr(m.sendOutcome==="SIMULATED"?"Simulated send":m.sendMode==="AUTO_TEMPLATE"?"Auto-sent from template":"Sent, delivery not verified")} tone={outcomeTone(m.sendOutcome)}/></>}</li>)}</ul>
  {manage&&<div>
   <button type="button" disabled={busy} onClick={()=>void post("threads/"+t.id+"/tag",{tag:t.buyerTag==="BUYER_INTENT"?"GENERAL":"BUYER_INTENT",expectedVersion:t.version})}>
    {tr(t.buyerTag==="BUYER_INTENT"?"Mark as general":"Mark as buyer intent")}</button>
   <label>{tr("Approved template")}<select value={templateId} onChange={e=>setTemplateId(e.target.value)}><option value="">{tr("None (write a reply)")}</option>
    {approved.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
   {!templateId&&<label>{tr("Suggested reply (edit before sending)")}<textarea dir="auto" value={text} maxLength={1000} onChange={e=>setText(e.target.value)}/></label>}
   {!templateId&&text&&!body&&<p role="alert">{tr("Links can only be sent from an approved reply template.")}</p>}
   <button type="button" disabled={busy||!body} onClick={()=>body&&void post("threads/"+t.id+"/reply",body,tr("Reply sent."))}>{tr("Send reply")}</button>
  </div>}
 </SanctuaryCard>;
}

function TemplatesCard({data,session,manage,busy,post}:{data:InboxView|null;session:WorkspaceSession;manage:boolean;busy:boolean;post:(p:string,b:unknown,d?:string)=>Promise<void>}){
 const tr=usePilotMessages();
 const [name,setName]=useState(""),[body,setBody]=useState(""),[intent,setIntent]=useState("BUYER_INTENT"),[autoSend,setAutoSend]=useState(false);
 if(!data)return null;
 return <SanctuaryCard title={tr("Reply templates")} subtitle={tr("Templates need independent approval. Auto-send also needs the company setting to be switched on.")}
  badge={<StatusPill label={tr(data.autoReplyTemplatesEnabled?"Auto-send on":"Auto-send off")} tone={data.autoReplyTemplatesEnabled?"warn":"neutral"}/>}>
  {data.templates.map(t=><div key={t.id}><strong>{t.name}</strong> <StatusPill label={tr(t.status==="APPROVED"?"Approved":t.status==="IN_REVIEW"?"In review":"Draft")} tone={t.status==="APPROVED"?"ok":"neutral"}/>
   {t.autoSend&&<>{" "}<StatusPill label={tr("Auto-send")} tone="warn"/></>}{t.includesLeadLink&&<>{" "}<StatusPill label={tr("Lead link")} tone="plum"/></>}
   <p dir="auto">{t.body}</p>
   {manage&&canSubmitTemplate(t,session.userId)&&<button type="button" disabled={busy} onClick={()=>void post("templates/"+t.id+"/submit",{expectedVersion:t.version},tr("Sent for review."))}>{tr("Submit for review")}</button>}
   {canDecideTemplate(t,session.userId,session.permissions)&&<span>
    <button type="button" disabled={busy} onClick={()=>void post("templates/"+t.id+"/decide",{expectedVersion:t.version,decision:"APPROVED"},tr("Template approved."))}>{tr("Approve template")}</button>{" "}
    <button type="button" disabled={busy} onClick={()=>void post("templates/"+t.id+"/decide",{expectedVersion:t.version,decision:"REJECTED",rationale:"Changes needed"},tr("Template returned to draft."))}>{tr("Reject")}</button></span>}
  </div>)}
  {manage&&<form onSubmit={e=>{e.preventDefault();void post("templates",{name,body,intent,autoSend},tr("Template saved as draft."));setName("");setBody("");}}>
   <label>{tr("Template name")}<input value={name} maxLength={80} onChange={e=>setName(e.target.value)} required/></label>
   <label>{tr("Template text (use {{leadLink}} for the lead link)")}<textarea dir="auto" value={body} maxLength={1000} onChange={e=>setBody(e.target.value)} required/></label>
   <label>{tr("Use for")}<select value={intent} onChange={e=>setIntent(e.target.value)}><option value="BUYER_INTENT">{tr("Buyer intent")}</option><option value="GENERAL">{tr("General")}</option></select></label>
   <label><input type="checkbox" checked={autoSend} onChange={e=>setAutoSend(e.target.checked)}/> {tr("Allow auto-send after approval")}</label>
   <button type="submit" disabled={busy}>{tr("Save template")}</button>
  </form>}
 </SanctuaryCard>;
}
