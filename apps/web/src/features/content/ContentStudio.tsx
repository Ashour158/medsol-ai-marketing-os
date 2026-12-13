"use client";
import {loopError} from "../../lib/desk";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useState} from "react";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {SOURCE_LABEL,draftToText,hashtagsFromText,planFromSearch,sortFlags,type Draft,type Flag,type Plan,type Social} from "../../lib/content-studio";

/** K3 Content studio: governed AI (or labelled template) drafts, quality gate, versioned edits. Internal drafts only. */
type Status={brandRestricted?:boolean;mode:string;realModel:boolean;label:string;brands?:{id:string;name:string}[];budget:{limitUsd:number;estimatedSpentUsd:number}|null};
const KINDS=[["SOCIAL_POST","Social post"],["EMAIL","Email"],["AD_COPY","Search ad"],["BLOG_OUTLINE","Blog outline"]] as const;
const CHANNELS=["LINKEDIN","INSTAGRAM","FACEBOOK","X","TIKTOK","WHATSAPP"] as const;
const FLAG_CLASS={BLOCKER:"ui-stage-fail",WARNING:"ui-stage-warn",INFO:"ui-hint"};
function FlagList({flags}:{flags:Flag[]}){
 const tr=usePilotMessages();
 return <ul className="ui-list" aria-label={tr("Quality checks")}>{sortFlags(flags).map(f=><li key={f.code+f.message} className={FLAG_CLASS[f.severity]}>
  <strong>{f.severity==="BLOCKER"?tr("Must fix"):f.severity==="WARNING"?tr("Check"):tr("Note")}:</strong> {f.message}</li>)}</ul>;
}
function SocialEditor({value,onChange,label}:{value:Social;onChange:(v:Social)=>void;label?:string}){
 const tr=usePilotMessages();
 return <div className="ui-form-stack">
  {label&&<strong>{label}</strong>}
  <label>{tr("Headline")}<input className="ui-select" value={value.headline} onChange={e=>onChange({...value,headline:e.target.value})}/></label>
  <label>{tr("Post text")}<textarea className="ui-select" rows={5} value={value.body} onChange={e=>onChange({...value,body:e.target.value})}/></label>
  <label>{tr("Call to action")}<input className="ui-select" value={value.cta} onChange={e=>onChange({...value,cta:e.target.value})}/></label>
  <label>{tr("Hashtags")}<input className="ui-select" value={value.hashtags.join(" ")} onChange={e=>onChange({...value,hashtags:hashtagsFromText(e.target.value)})}/></label>
  <span className="alpha-subtle">{tr("{count} characters").replace("{count}",String([value.headline,value.body,value.cta,value.hashtags.join(" ")].filter(Boolean).join("\n").length))}</span>
 </div>;
}
export default function ContentStudio({session}:{session:WorkspaceSession}){
const tr=usePilotMessages();
 const {confirm}=useConfirmDialog();
 const [status,setStatus]=useState<Status|null>(null);
 const [drafts,setDrafts]=useState<Draft[]>([]);
 const [kind,setKind]=useState<string>("SOCIAL_POST"),[channel,setChannel]=useState<string>("LINKEDIN"),[language,setLanguage]=useState("en");
 const [brandId,setBrandId]=useState("");
 const [brief,setBrief]=useState(""),[audience,setAudience]=useState(""),[tone,setTone]=useState("");
 const [plan,setPlan]=useState<{observanceId:string;observanceDate:string}|null>(null),[planChannels,setPlanChannels]=useState<string[]>(["LINKEDIN","INSTAGRAM"]);
 const [active,setActive]=useState<Draft|null>(null),[edit,setEdit]=useState<Draft["content"]|null>(null);
 const [initial,setInitial]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const canDraft=can(session,"agents:run");
 const reload=useCallback(async()=>{
  const v=await apiJson<{organizationId:string;drafts:Draft[]}>("drafts");
  if(v.organizationId!==session.organizationId)throw Error(tr("Unexpected drafts scope"));
  setDrafts(v.drafts);
 },[session.organizationId]);
 useEffect(()=>{
  apiJson<Status>("ai/status").then(setStatus).catch(()=>setStatus(null));
  reload().catch(e=>setError(e instanceof Error?e.message:tr("Drafts unavailable"))).finally(()=>setInitial(false));
  setPlan(planFromSearch(window.location.search));
 },[reload]);
 function open(d:Draft){setActive(d);setEdit(structuredClone(d.content));setMessage("");}
 async function generate(){
  setBusy(true);setError("");setMessage("");
  try{
   const request=plan?{observanceId:plan.observanceId,observanceDate:plan.observanceDate,channels:planChannels,language,brief,audience,tone}:
    {kind,channel:kind==="SOCIAL_POST"?channel:undefined,language,brief,audience,tone};
   const body=brandId?{...request,brandId}:request;
   const d=await apiJson<Draft&{approvalStatus?:"PENDING"}>(plan?"calendar/plan-proposals":"drafts/generate",{method:"POST",body});
   open(d);await reload();
   setMessage(d.approvalStatus==="PENDING"?tr("Moment plan sent for independent approval."):d.source==="AI_MODEL"?tr("AI draft ready. Review it before use."):tr("Template draft ready to edit."));
  }catch(e){setError(e instanceof Error?e.message:tr("Could not draft"));}finally{setBusy(false);}
 }
 async function save(revalidateBrand=false){
  if(!active||!edit)return;
  setBusy(true);setError("");
  try{
   const body={content:edit,expectedVersion:active.version,...(revalidateBrand?{revalidateBrand}:{} )};
   const d=await apiJson<Draft&{approvalStatus?:"PENDING"}>("drafts/"+active.id+"/revise",{method:"POST",body});
   open(d);
   await reload();
   setMessage(d.approvalStatus==="PENDING"?tr("This version needs an independent approval."):tr("Saved version {version}.").replace("{version}",String(d.version)));
  }
  catch(e){setError(e instanceof Error?e.message:tr("Could not save"));}finally{setBusy(false);}
 }
 async function archive(){
  if(!active||!await confirm(tr("Archive this draft? It will leave the drafts list.")))return;
  try{await apiJson("drafts/"+active.id+"/archive",{method:"POST",body:{}});setActive(null);setEdit(null);await reload();}
  catch(e){setError(e instanceof Error?e.message:tr("Could not archive"));}
 }
 async function copy(){
  if(!active||!edit)return;
  try{await navigator.clipboard.writeText(draftToText({kind:active.kind,content:edit}));setMessage(tr("Copied to clipboard."));}catch{setError(tr("Copying is not available in this browser. Select the text and copy it manually."));}
 }
 const planSentence=tr("Planning content for {observance} on {date}.");
 const [planLead,planTail]=planSentence.split("{observance}");
 const [planMiddle,planTrail]=String(planTail??"").split("{date}");
 return <section className="alpha-card" aria-label={tr("Content studio")}>
  <div className="alpha-status-row"><h2>{tr("Content studio")}</h2>
   {status&&<span className="alpha-pill">{status.label}{status.budget?tr(" · {spent} of {limit} used (estimate)").replace("{spent}","$"+status.budget.estimatedSpentUsd.toFixed(2)).replace("{limit}","$"+status.budget.limitUsd.toFixed(0)):""}</span>}
  </div>
  <p className="alpha-subtle">{tr("Draft social posts, emails, search ads, blog outlines and full plans for marketing moments. Every draft is internal: it is checked for length, tone and risky claims, and must be reviewed and approved by people before any use.")}</p>
  {canDraft&&<div className="ui-card ui-form-stack"><h3>1. {tr("Describe what you need")}</h3>
   {plan?<p className="alpha-notice">{planLead}<strong>{plan.observanceId}</strong>{planMiddle}{plan.observanceDate}{planTrail}{" "}<button type="button" className="ui-btn ui-btn-ghost" onClick={()=>{setPlan(null);window.history.replaceState(null,"","/app/content");}}>{tr("Write a single draft instead")}</button></p>:
    <div className="ui-subgrid">
     <label>{tr("Type")}<select className="ui-select" value={kind} onChange={e=>setKind(e.target.value)}>{KINDS.map(([k,l])=><option key={k} value={k}>{tr(l)}</option>)}</select></label>
     {kind==="SOCIAL_POST"&&<label>{tr("Channel")}<select className="ui-select" value={channel} onChange={e=>setChannel(e.target.value)}>{CHANNELS.map(c=><option key={c}>{c}</option>)}</select></label>}
     <label>{tr("Language")}<select className="ui-select" value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">{tr("English")}</option><option value="ar">العربية</option></select></label>
    </div>}
   {plan&&<fieldset className="ui-fieldset"><legend>{tr("Channels (up to 5)")}</legend>{CHANNELS.map(c=><label key={c}>
    <input type="checkbox" checked={planChannels.includes(c)} disabled={!planChannels.includes(c)&&planChannels.length>=5} onChange={e=>setPlanChannels(p=>e.target.checked?[...p,c]:p.filter(x=>x!==c))}/> {c}</label>)}
    <label>{tr("Language")}{" "}<select className="ui-select" value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">{tr("English")}</option><option value="ar">العربية</option></select></label></fieldset>}
   {!!status?.brands?.length&&<label>{tr("Brand")}
    <select className="ui-select" value={brandId} onChange={event=>setBrandId(event.target.value)}>
     <option value="">{status.brandRestricted?tr("Choose an approved brand"):tr("Organization default")}</option>
     {status.brands.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
    </select>
   </label>}
   <label>{tr("Brief")}{" "}{plan?tr("(optional)"):"*"}<span className="ui-hint">{tr("At least 10 characters. Only facts you can stand behind.")}</span><textarea className="ui-select" rows={4} dir={language==="ar"?"rtl":"ltr"} maxLength={4000} value={brief} onChange={e=>setBrief(e.target.value)}
    placeholder={tr("What is this about, for whom, and what should people do? Only facts you can stand behind.")}/></label>
   <div className="ui-subgrid">
    <label>{tr("Audience (optional)")}<input className="ui-select" value={audience} maxLength={300} onChange={e=>setAudience(e.target.value)}/></label>
    <label>{tr("Tone (optional)")}<input className="ui-select" value={tone} maxLength={120} placeholder={tr("e.g. warm, expert, concise")} onChange={e=>setTone(e.target.value)}/></label>
   </div>
   <button type="button" className="ui-btn ui-btn-primary" disabled={busy||status?.brandRestricted===true&&!brandId||(!plan&&brief.trim().length<10)||(!!plan&&planChannels.length===0)} onClick={()=>void generate()}>{busy?tr("Drafting…"):plan?tr("Draft content plan"):tr("Draft")}</button>
  </div>}
  {!canDraft&&<p className="alpha-notice">{tr("You can read drafts. Ask an administrator for drafting access.")}</p>}
  <div aria-live="polite">{initial&&<p role="status">{tr("Loading…")}</p>}{error&&<p role="alert" className="ui-feedback ui-feedback-error">{tr(loopError(error))} <button className="ui-btn" onClick={()=>window.location.reload()}>{tr("Try again")}</button></p>}{message&&<p role="status" className="ui-feedback">{message}</p>}</div>
  <div className="ws-content-grid">
   <div><h3>2. {tr("Review drafts")}</h3>
    {!initial&&!error&&drafts.length===0&&<p className="ui-empty">{tr("No drafts yet.")}{" "}{canDraft?tr("Describe what you need above and select Draft."):tr("Check back after a creator saves a draft.")}</p>}
    <ul className="ui-list">{drafts.map(d=><li key={d.id}><button type="button" onClick={()=>open(d)} aria-pressed={active?.id===d.id}
     className={active?.id===d.id?"ui-chip ui-chip-on":"ui-chip"}>
     <strong>{d.title}</strong>
     <span className="alpha-subtle">{d.kind.toLowerCase().replace(/_/g," ")} · {SOURCE_LABEL[d.source]} · v{d.version}{d.blockers?" · "+tr("{count} to fix").replace("{count}",String(d.blockers)):""}</span></button></li>)}</ul>
   </div>
   <div>{active&&edit?<div>
    <div className="alpha-status-row"><h3>{active.title}</h3><span className="ui-badge">{SOURCE_LABEL[active.source]} · v{active.version}</span></div>
    <p role="note" className="ui-warn"><strong>{tr("Draft — needs human review.")}</strong> {active.source==="AI_MODEL"?tr("Written by AI. Check every fact and claim before submitting for approval."):tr("Check every fact and claim before submitting for approval.")}</p>
    {active.brandPolicyPin&&<p className="alpha-subtle">
     {active.brandPolicyPin.brandName} · {tr("Brand Master v{version}").replace("{version}",String(active.brandPolicyPin.masterVersion))}
     {" · "}{tr("Voice v{version}").replace("{version}",String(active.brandPolicyPin.voiceVersion))}
    </p>}
    <FlagList flags={active.qualityFlags}/>
    <div dir={active.language==="ar"?"rtl":"ltr"}>
    {active.kind==="MOMENT_PLAN"&&(()=>{const p=edit as Plan;return <>
     <p className="alpha-notice">{p.guidance}</p>
     <h4>{tr("Timeline")}</h4><ul className="alpha-status-list">{p.timeline.map(t=><li key={t.date+t.task}><span>{t.task}</span><span className="alpha-subtle">{t.date}</span></li>)}</ul>
     {p.posts.map((post,i)=><SocialEditor key={post.channel} label={post.channel} value={post} onChange={v=>setEdit({...p,posts:p.posts.map((x,j)=>j===i?{...v,channel:x.channel}:x)})}/>)}</>;})()}
    {active.kind==="SOCIAL_POST"&&<SocialEditor value={edit as Social} onChange={setEdit}/>}
    {active.kind==="EMAIL"&&(()=>{const e=edit as {subject:string;preheader:string;body:string;cta:string};return <div className="ui-form-stack">
     {(["subject","preheader","cta"] as const).map(k=><label key={k}>{k}<input className="ui-select" value={e[k]} onChange={x=>setEdit({...e,[k]:x.target.value})}/></label>)}
     <label>{tr("body")}<textarea className="ui-select" rows={7} value={e.body} onChange={x=>setEdit({...e,body:x.target.value})}/></label></div>;})()}
    {active.kind==="AD_COPY"&&(()=>{const a=edit as {headlines:string[];descriptions:string[]};return <div className="ui-form-stack">
     {a.headlines.map((h,i)=><label key={"h"+i}>{tr("Headline {n} ({count}/30)").replace("{n}",String(i+1)).replace("{count}",String(h.length))}<input className="ui-select" value={h} onChange={x=>setEdit({...a,headlines:a.headlines.map((y,j)=>j===i?x.target.value:y)})}/></label>)}
     {a.descriptions.map((d,i)=><label key={"d"+i}>{tr("Description {n} ({count}/90)").replace("{n}",String(i+1)).replace("{count}",String(d.length))}<input className="ui-select" value={d} onChange={x=>setEdit({...a,descriptions:a.descriptions.map((y,j)=>j===i?x.target.value:y)})}/></label>)}</div>;})()}
    {active.kind==="BLOG_OUTLINE"&&<pre className="ui-hint">{draftToText({kind:active.kind,content:edit})}</pre>}
    </div>
    <div className="ui-actions">
     {canDraft&&active.kind!=="BLOG_OUTLINE"&&<button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void save()}>{tr("Save new version & re-check")}</button>}
     {canDraft&&active.brandId&&<button type="button" className="ui-btn" disabled={busy} onClick={()=>void save(true)}>
      {tr("Revalidate brand and save")}
     </button>}
     <button type="button" className="ui-btn" onClick={()=>void copy()}>{tr("Copy text")}</button>
     {canDraft&&<button type="button" className="ui-btn ui-btn-danger" disabled={busy} onClick={()=>void archive()}>{tr("Archive")}</button>}
    </div>
    <p className="alpha-subtle">{tr("To publish, move the approved text into the Creative studio for exact-version approval. Drafts here are never posted or sent.")}</p>
   </div>:<p className="ui-empty">{canDraft?tr("Select or create a draft."):tr("Select a draft to read it.")}</p>}</div>
  </div>
 </section>;
}
