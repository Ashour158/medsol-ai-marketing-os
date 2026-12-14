// Blueprint: WF96
"use client";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import {createPortal} from "react-dom";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {SanctuaryCard,HonestStatusBadge,StatusPill,EmptyState,ErrorBanner,InlineNotice,LoadingState} from "../../components/sanctuary";
import {OBJECT_TYPE_OPTIONS,SKILL_OPTIONS,commentCounts,draftRows,fieldAnchor,ownerLabel,saveRequirement,severityTone,sortComments,splitModePrefix,
 type CopilotConversation,type CopilotMessage,type CopilotSkill,type CopilotStatus,type ReviewComment} from "../../lib/copilot";

type Detail={conversation:CopilotConversation;messages:CopilotMessage[]};

/** WF96 marketing co-pilot: chat that prepares drafts and reviews work. It cannot approve, publish, send or spend. */
export default function CopilotPanel({session,compact=false}:{session:WorkspaceSession;compact?:boolean}){
 const tr=usePilotMessages();
 const view=can(session,"agents:view"),run=can(session,"agents:run");
 const [status,setStatus]=useState<CopilotStatus|null>(null);
 const [list,setList]=useState<CopilotConversation[]>([]);
 const [current,setCurrent]=useState<Detail|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const call=useCallback(async<T,>(f:()=>Promise<T>)=>{setBusy(true);setError(null);try{return await f();}catch(e){setError(e instanceof Error?e.message:tr("Something went wrong"));return null;}finally{setBusy(false);}},[tr]);
 const loadList=useCallback(()=>call(async()=>{
  const [s,l]=await Promise.all([apiJson<CopilotStatus>("copilot/status"),apiJson<{items:CopilotConversation[]}>("copilot/conversations")]);
  setStatus(s);setList(l.items);
 }),[call]);
 const open=useCallback((id:string)=>call(async()=>setCurrent(await apiJson<Detail>("copilot/conversations/"+encodeURIComponent(id)))),[call]);
 useEffect(()=>{if(view)void loadList();},[view,loadList]);
 if(!view)return null;

 const start=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);
  const v=(k:string)=>String(f.get(k)??"").trim();
  const body:Record<string,string>={title:v("title")||tr("Co-pilot conversation")};
  if(v("skill"))body.skill=v("skill");if(v("campaignId"))body.campaignId=v("campaignId");
  if(v("objectType")&&v("objectId")){body.objectType=v("objectType");body.objectId=v("objectId");}
  void call(async()=>{const r=await apiJson<Detail>("copilot/conversations",{method:"POST",body});setCurrent(r);await loadList();});};
 const send=(text:string,skill?:CopilotSkill)=>{if(!current||!text.trim())return;
  void call(async()=>{await apiJson("copilot/conversations/"+current.conversation.id+"/messages",{method:"POST",body:{text,...(skill?{skill}:{})}});await open(current.conversation.id);});};
 const save=(m:CopilotMessage,extra:Record<string,string>)=>{if(!current)return;
  void call(async()=>{const r=await apiJson<{saved:{owner:string;id:string}}>("copilot/conversations/"+current.conversation.id+"/save-draft",{method:"POST",body:{messageId:m.id,...extra}});
   setNotice(tr("Saved as draft")+": "+r.saved.owner+" "+r.saved.id);await open(current.conversation.id);});};

 const modeBadge=status&&(status.mode==="AI_MODEL"?<StatusPill label={tr("AI co-pilot (drafts need human review)")} tone="ok"/>:
  <HonestStatusBadge kind={status.mode==="GUIDED"?"ADVISORY":"SIMULATION"} label={status.mode==="GUIDED"?tr("Guided mode (no AI provider)"):tr("Simulated AI (no real provider)")}/>);

 return <section className="ws-panel" aria-label={tr("Marketing co-pilot")}>
  {!compact&&<h2>{tr("Marketing co-pilot")}</h2>}
  <p>{modeBadge} <HonestStatusBadge kind="INTERNAL" label={tr("Drafts only — cannot approve, publish, send or spend")}/></p>
  {error&&<ErrorBanner message={error} onRetry={()=>void loadList()} retryLabel={tr("Retry")}/>}
  {notice&&<InlineNotice message={notice} tone="ok"/>}
  {busy&&!status&&<LoadingState label={tr("Loading")}/>}
  {run&&<SanctuaryCard title={tr("Start a conversation")} collapsible defaultOpen={!current}>
   <form onSubmit={start} className="ui-form-stack">
    <label>{tr("Title")}<input name="title" maxLength={160}/></label>
    <label>{tr("What do you want to do?")}<select name="skill" defaultValue=""><option value="">{tr("Let the co-pilot detect it")}</option>
     {SKILL_OPTIONS.map(o=><option key={o.skill} value={o.skill}>{tr(o.label)}</option>)}</select></label>
    <label>{tr("Campaign id (optional)")}<input name="campaignId" maxLength={128}/></label>
    <label>{tr("Item to review (optional)")}<select name="objectType" defaultValue=""><option value="">{tr("None")}</option>
     {OBJECT_TYPE_OPTIONS.map(o=><option key={o.value} value={o.value}>{tr(o.label)}</option>)}</select></label>
    <label>{tr("Item id")}<input name="objectId" maxLength={128}/></label>
    <button type="submit" className="ui-btn" disabled={busy}>{tr("Start")}</button>
   </form>
  </SanctuaryCard>}
  {!compact&&<SanctuaryCard title={tr("My conversations")}>
   {!list.length&&<EmptyState title={tr("No conversations yet")}/>}
   <ul>{list.map(c=><li key={c.id}><button type="button" className="ui-btn ui-btn-ghost" onClick={()=>void open(c.id)}>{c.title}</button>
    {c.skill&&<> <StatusPill label={c.skill} tone="neutral"/></>}</li>)}</ul>
  </SanctuaryCard>}
  {current&&<Chat detail={current} busy={busy} canRun={run} onSend={send} onSave={save}/>}
 </section>;
}

function Chat({detail,busy,canRun,onSend,onSave}:{detail:Detail;busy:boolean;canRun:boolean;onSend:(t:string,s?:CopilotSkill)=>void;onSave:(m:CopilotMessage,extra:Record<string,string>)=>void}){
 const tr=usePilotMessages();
 const [text,setText]=useState("");
 const c=detail.conversation;
 return <SanctuaryCard title={c.title} subtitle={c.campaignId?tr("Campaign")+": "+c.campaignId:undefined}>
  <div role="log" aria-live="polite">
   {detail.messages.map(m=><Message key={m.id} m={m} conv={c} busy={busy} canRun={canRun} onSave={onSave}/>)}
  </div>
  {canRun&&<>
   <p className="ui-form-end">{SKILL_OPTIONS.map(o=><button key={o.skill} type="button" className="ui-btn ui-btn-ghost" disabled={busy} onClick={()=>onSend(tr(o.label),o.skill)}>{tr(o.label)}</button>)}</p>
   <form className="ui-form-stack" onSubmit={e=>{e.preventDefault();onSend(text);setText("");}}>
    <label>{tr("Message")}<textarea value={text} maxLength={4000} onChange={e=>setText(e.target.value)} rows={3}/></label>
    <button type="submit" className="ui-btn" disabled={busy||!text.trim()}>{tr("Send")}</button>
   </form>
   <p className="muted">{tr("Tip: change an answer with “field: value”, or type “start over”. Never paste passwords or keys.")}</p>
  </>}
 </SanctuaryCard>;
}

function Message({m,conv,busy,canRun,onSave}:{m:CopilotMessage;conv:CopilotConversation;busy:boolean;canRun:boolean;onSave:(m:CopilotMessage,extra:Record<string,string>)=>void}){
 const tr=usePilotMessages();
 const {prefix,text}=splitModePrefix(m.content);
 const draft=m.payload?.draft??null,comments=m.payload?.comments??null;
 return <article className={"copilot-msg copilot-msg-"+m.role.toLowerCase()}>
  <p><strong>{m.role==="USER"?tr("You"):m.role==="SYSTEM"?tr("System"):tr("Co-pilot")}</strong>{prefix&&<> <HonestStatusBadge kind="ADVISORY" label={tr(prefix)}/></>}
   {m.source==="AI_MODEL"&&<> <StatusPill label={tr("AI draft — review before use")} tone="warn"/></>}</p>
  <p>{text}</p>
  {draft&&<div>
   <h4>{tr(ownerLabel[draft.kind])}</h4>
   <dl>{draftRows(draft).map(r=><div key={r.field} id={fieldAnchor(m.id,r.field)}><dt>{tr(r.label)}</dt><dd>{r.value||"—"}</dd></div>)}</dl>
   {canRun&&<SaveDraft m={m} conv={conv} busy={busy} onSave={onSave}/>}
  </div>}
  {comments&&<Comments m={m} comments={comments}/>}
 </article>;
}

function SaveDraft({m,conv,busy,onSave}:{m:CopilotMessage;conv:CopilotConversation;busy:boolean;onSave:(m:CopilotMessage,extra:Record<string,string>)=>void}){
 const tr=usePilotMessages();
 const need=saveRequirement(m.payload!.draft!,conv);
 const [value,setValue]=useState("");
 if(need==="CAMPAIGN")return <InlineNotice tone="info" message={tr("Start the conversation on a campaign to save this draft.")}/>;
 return <form className="ui-form-stack" onSubmit={e=>{e.preventDefault();onSave(m,need==="BRAND"?{brandId:value}:need==="SERVICE"?{serviceId:value}:{});}}>
  {need==="BRAND"&&<label>{tr("Brand id")}<input required value={value} onChange={e=>setValue(e.target.value)}/></label>}
  {need==="SERVICE"&&<label>{tr("Work service id")}<input required value={value} onChange={e=>setValue(e.target.value)}/></label>}
  <button type="submit" className="ui-btn" disabled={busy}>{tr("Save as draft")}</button>
  <span className="muted"> {tr("Saving never submits, approves or publishes.")}</span>
 </form>;
}

function Comments({m,comments}:{m:CopilotMessage;comments:ReviewComment[]}){
 const tr=usePilotMessages();
 const n=commentCounts(comments);
 if(!comments.length)return <InlineNotice tone="ok" message={tr("No problems found by the checks. A human reviewer still decides.")}/>;
 return <div>
  <p><StatusPill label={n.blockers+" "+tr("blockers")} tone="danger"/> <StatusPill label={n.warnings+" "+tr("warnings")} tone="warn"/> <HonestStatusBadge kind="ADVISORY" label={tr("Advisory review")}/></p>
  <ul>{sortComments(comments).map((c,i)=><li key={i}>
   <StatusPill label={tr(c.severity==="BLOCKER"?"Blocker":c.severity==="WARNING"?"Warning":"Info")} tone={severityTone(c.severity)}/>{" "}
   <a href={"#"+fieldAnchor(m.id,c.field)}>{c.field}</a>: {c.message}{c.source==="AI_MODEL"&&<> <em>({tr("AI critique")})</em></>}{c.fix&&<div className="ws-muted">{tr("Suggested fix")}: {c.fix}</div>}
  </li>)}</ul>
 </div>;
}

/** Slide-over launcher for the workspace shell: a button that opens the same co-pilot panel. */
export function CopilotSlideOver({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [openPanel,setOpen]=useState(false);
 if(!can(session,"agents:view"))return null;
 // The launcher button lives inside the sticky header's toolbar. A position:fixed panel rendered inline there is
 // constrained to the header's own box in this browser (its fixed-position stretch does not reach the viewport),
 // collapsing the panel to a sliver. Portal it to the document body so position:fixed resolves against the
 // viewport as intended.
 const panel=openPanel&&typeof document!=="undefined"&&createPortal(
  <aside role="dialog" aria-label={tr("Marketing co-pilot")} style={{position:"fixed",insetBlock:0,insetInlineEnd:0,width:"min(480px,100vw)",overflowY:"auto",zIndex:50,
   background:"var(--surface, #fff)",boxShadow:"0 0 24px rgba(0,0,0,.2)",padding:"16px"}}>
   <p><button type="button" className="ui-btn ui-btn-ghost" onClick={()=>setOpen(false)}>{tr("Close")}</button></p>
   <CopilotPanel session={session} compact/>
  </aside>,document.body);
 return <>
  <button type="button" className="ui-btn" aria-expanded={openPanel} onClick={()=>setOpen(o=>!o)}>{tr("Co-pilot")}</button>
  {panel}
 </>;
}
