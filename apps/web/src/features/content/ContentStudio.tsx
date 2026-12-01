"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {SOURCE_LABEL,draftToText,hashtagsFromText,planFromSearch,sortFlags,type Draft,type Flag,type Plan,type Social} from "../../lib/content-studio";

/** K3 Content studio: governed AI (or labelled template) drafts, quality gate, versioned edits. Internal drafts only. */
type Status={brandRestricted?:boolean;mode:string;realModel:boolean;label:string;brands?:{id:string;name:string}[];budget:{limitUsd:number;estimatedSpentUsd:number}|null};
const KINDS=[["SOCIAL_POST","Social post"],["EMAIL","Email"],["AD_COPY","Search ad"],["BLOG_OUTLINE","Blog outline"]] as const;
const CHANNELS=["LINKEDIN","INSTAGRAM","FACEBOOK","X","TIKTOK","WHATSAPP"] as const;
const field={padding:8,border:"1px solid var(--line)",borderRadius:7,width:"100%",boxSizing:"border-box" as const};
const primary={padding:"9px 14px",background:"#124d83",color:"#fff",border:0,borderRadius:8,fontWeight:700,cursor:"pointer"};
const FLAG_COLOR={BLOCKER:"#991b1b",WARNING:"#92400e",INFO:"#075985"};
function FlagList({flags}:{flags:Flag[]}){
 return <ul style={{listStyle:"none",padding:0,margin:"8px 0"}}>{sortFlags(flags).map(f=><li key={f.code+f.message} style={{fontSize:".82rem",padding:"3px 0",color:FLAG_COLOR[f.severity]}}>
  <strong>{f.severity==="BLOCKER"?"Must fix":f.severity==="WARNING"?"Check":"Note"}:</strong> {f.message}</li>)}</ul>;
}
function SocialEditor({value,onChange,label}:{value:Social;onChange:(v:Social)=>void;label?:string}){
 return <div style={{display:"grid",gap:6,margin:"6px 0"}}>
  {label&&<strong>{label}</strong>}
  <label>Headline<input style={field} value={value.headline} onChange={e=>onChange({...value,headline:e.target.value})}/></label>
  <label>Post text<textarea style={{...field,minHeight:110}} value={value.body} onChange={e=>onChange({...value,body:e.target.value})}/></label>
  <label>Call to action<input style={field} value={value.cta} onChange={e=>onChange({...value,cta:e.target.value})}/></label>
  <label>Hashtags<input style={field} value={value.hashtags.join(" ")} onChange={e=>onChange({...value,hashtags:hashtagsFromText(e.target.value)})}/></label>
  <span className="alpha-subtle">{[value.headline,value.body,value.cta,value.hashtags.join(" ")].filter(Boolean).join("\n").length} characters</span>
 </div>;
}
export default function ContentStudio({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [status,setStatus]=useState<Status|null>(null);
 const [drafts,setDrafts]=useState<Draft[]>([]);
 const [kind,setKind]=useState<string>("SOCIAL_POST"),[channel,setChannel]=useState<string>("LINKEDIN"),[language,setLanguage]=useState("en");
 const [brandId,setBrandId]=useState("");
 const [brief,setBrief]=useState(""),[audience,setAudience]=useState(""),[tone,setTone]=useState("");
 const [plan,setPlan]=useState<{observanceId:string;observanceDate:string}|null>(null),[planChannels,setPlanChannels]=useState<string[]>(["LINKEDIN","INSTAGRAM"]);
 const [active,setActive]=useState<Draft|null>(null),[edit,setEdit]=useState<Draft["content"]|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const canDraft=can(session,"agents:run");
 const reload=useCallback(async()=>{
  const v=await apiJson<{organizationId:string;drafts:Draft[]}>("drafts");
  if(v.organizationId!==session.organizationId)throw Error("Unexpected drafts scope");
  setDrafts(v.drafts);
 },[session.organizationId]);
 useEffect(()=>{
  apiJson<Status>("ai/status").then(setStatus).catch(()=>setStatus(null));
  reload().catch(e=>setError(e instanceof Error?e.message:"Drafts unavailable"));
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
   setMessage(d.approvalStatus==="PENDING"?"Moment plan sent for independent approval.":d.source==="AI_MODEL"?"AI draft ready. Review it before use.":"Template draft ready to edit.");
  }catch(e){setError(e instanceof Error?e.message:"Could not draft");}finally{setBusy(false);}
 }
 async function save(revalidateBrand=false){
  if(!active||!edit)return;
  setBusy(true);setError("");
  try{
   const body={content:edit,expectedVersion:active.version,...(revalidateBrand?{revalidateBrand}:{} )};
   const d=await apiJson<Draft&{approvalStatus?:"PENDING"}>("drafts/"+active.id+"/revise",{method:"POST",body});
   open(d);
   await reload();
   setMessage(d.approvalStatus==="PENDING"?"This version needs an independent approval.":"Saved version "+d.version+".");
  }
  catch(e){setError(e instanceof Error?e.message:"Could not save");}finally{setBusy(false);}
 }
 async function archive(){
  if(!active)return;
  try{await apiJson("drafts/"+active.id+"/archive",{method:"POST",body:{}});setActive(null);setEdit(null);await reload();}
  catch(e){setError(e instanceof Error?e.message:"Could not archive");}
 }
 async function copy(){
  if(!active||!edit)return;
  try{await navigator.clipboard.writeText(draftToText({kind:active.kind,content:edit}));setMessage("Copied to clipboard.");}catch{setError("Clipboard unavailable");}
 }
 return <section className="alpha-card" aria-label={tr("Content studio")}>
  <div className="alpha-status-row"><h2 style={{margin:0}}>{tr("Content studio")}</h2>
   {status&&<span className="alpha-pill" style={status.realModel&&status.budget?{background:"#dcfce7",color:"#166534"}:{}}>{status.label}{status.budget?" · $"+status.budget.estimatedSpentUsd.toFixed(2)+" of $"+status.budget.limitUsd.toFixed(0)+" used (estimate)":""}</span>}
  </div>
  <p className="alpha-subtle">Draft social posts, emails, search ads, blog outlines and full plans for marketing moments. Every draft is internal: it is checked for length, tone and risky claims, and must be reviewed and approved by people before any use.</p>
  {canDraft&&<div style={{border:"1px solid var(--line)",borderRadius:10,padding:12,margin:"12px 0"}}>
   {plan?<p className="alpha-notice">Planning content for <strong>{plan.observanceId}</strong> on {plan.observanceDate}. <button type="button" onClick={()=>{setPlan(null);window.history.replaceState(null,"","/app/content");}}>Write a single draft instead</button></p>:
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:8}}>
     <label>Type<select style={field} value={kind} onChange={e=>setKind(e.target.value)}>{KINDS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
     {kind==="SOCIAL_POST"&&<label>Channel<select style={field} value={channel} onChange={e=>setChannel(e.target.value)}>{CHANNELS.map(c=><option key={c}>{c}</option>)}</select></label>}
     <label>Language<select style={field} value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">English</option><option value="ar">العربية</option></select></label>
    </div>}
   {plan&&<fieldset style={{border:0,padding:0}}><legend style={{fontSize:".85rem"}}>Channels (up to 5)</legend>{CHANNELS.map(c=><label key={c} style={{marginRight:12,fontSize:".85rem"}}>
    <input type="checkbox" checked={planChannels.includes(c)} disabled={!planChannels.includes(c)&&planChannels.length>=5} onChange={e=>setPlanChannels(p=>e.target.checked?[...p,c]:p.filter(x=>x!==c))}/> {c}</label>)}
    <label style={{marginLeft:12,fontSize:".85rem"}}>Language <select value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">English</option><option value="ar">العربية</option></select></label></fieldset>}
   {!!status?.brands?.length&&<label>Brand
    <select style={field} value={brandId} onChange={event=>setBrandId(event.target.value)}>
     <option value="">{status.brandRestricted?"Choose an approved brand":"Organization default"}</option>
     {status.brands.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
    </select>
   </label>}
   <label>Brief {plan?"(optional)":""}<textarea style={{...field,minHeight:80}} dir={language==="ar"?"rtl":"ltr"} maxLength={4000} value={brief} onChange={e=>setBrief(e.target.value)}
    placeholder="What is this about, for whom, and what should people do? Only facts you can stand behind."/></label>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:8}}>
    <label>Audience (optional)<input style={field} value={audience} maxLength={300} onChange={e=>setAudience(e.target.value)}/></label>
    <label>Tone (optional)<input style={field} value={tone} maxLength={120} placeholder="e.g. warm, expert, concise" onChange={e=>setTone(e.target.value)}/></label>
   </div>
   <button type="button" style={{...primary,marginTop:10}} disabled={busy||status?.brandRestricted===true&&!brandId||(!plan&&brief.trim().length<10)||(!!plan&&planChannels.length===0)} onClick={()=>void generate()}>{busy?"Drafting…":plan?"Draft content plan":"Draft"}</button>
  </div>}
  {!canDraft&&<p className="alpha-notice">You can read drafts. Drafting needs the agents:run permission.</p>}
  <div aria-live="polite">{error&&<p role="alert" style={{color:"#b91c1c"}}>{error}</p>}{message&&<p>{message}</p>}</div>
  <div style={{display:"grid",gridTemplateColumns:"minmax(200px,280px) minmax(0,1fr)",gap:16}} className="ws-content-grid">
   <div><h3 style={{fontSize:"1rem"}}>Drafts</h3>
    {drafts.length===0&&<p className="alpha-subtle">No drafts yet.</p>}
    <ul style={{listStyle:"none",padding:0,margin:0}}>{drafts.map(d=><li key={d.id}><button type="button" onClick={()=>open(d)} aria-pressed={active?.id===d.id}
     style={{width:"100%",textAlign:"left",padding:8,margin:"3px 0",border:"1px solid var(--line)",borderRadius:8,background:active?.id===d.id?"#e7f2f5":"#fff"}}>
     <strong style={{display:"block",fontSize:".85rem"}}>{d.title}</strong>
     <span className="alpha-subtle">{d.kind.toLowerCase().replace(/_/g," ")} · {SOURCE_LABEL[d.source]} · v{d.version}{d.blockers?" · "+d.blockers+" to fix":""}</span></button></li>)}</ul>
   </div>
   <div>{active&&edit?<div>
    <div className="alpha-status-row"><h3 style={{margin:0}}>{active.title}</h3><span className="alpha-pill">{SOURCE_LABEL[active.source]} · v{active.version}</span></div>
    {active.brandPolicyPin&&<p className="alpha-subtle">
     {active.brandPolicyPin.brandName} · Brand Master v{active.brandPolicyPin.masterVersion}
     {" · Voice v"}{active.brandPolicyPin.voiceVersion}
    </p>}
    <FlagList flags={active.qualityFlags}/>
    <div dir={active.language==="ar"?"rtl":"ltr"}>
    {active.kind==="MOMENT_PLAN"&&(()=>{const p=edit as Plan;return <>
     <p className="alpha-notice">{p.guidance}</p>
     <h4>Timeline</h4><ul className="alpha-status-list">{p.timeline.map(t=><li key={t.date+t.task}><span>{t.task}</span><span className="alpha-subtle">{t.date}</span></li>)}</ul>
     {p.posts.map((post,i)=><SocialEditor key={post.channel} label={post.channel} value={post} onChange={v=>setEdit({...p,posts:p.posts.map((x,j)=>j===i?{...v,channel:x.channel}:x)})}/>)}</>;})()}
    {active.kind==="SOCIAL_POST"&&<SocialEditor value={edit as Social} onChange={setEdit}/>}
    {active.kind==="EMAIL"&&(()=>{const e=edit as {subject:string;preheader:string;body:string;cta:string};return <div style={{display:"grid",gap:6}}>
     {(["subject","preheader","cta"] as const).map(k=><label key={k}>{k}<input style={field} value={e[k]} onChange={x=>setEdit({...e,[k]:x.target.value})}/></label>)}
     <label>body<textarea style={{...field,minHeight:160}} value={e.body} onChange={x=>setEdit({...e,body:x.target.value})}/></label></div>;})()}
    {active.kind==="AD_COPY"&&(()=>{const a=edit as {headlines:string[];descriptions:string[]};return <div style={{display:"grid",gap:6}}>
     {a.headlines.map((h,i)=><label key={"h"+i}>Headline {i+1} ({h.length}/30)<input style={field} value={h} onChange={x=>setEdit({...a,headlines:a.headlines.map((y,j)=>j===i?x.target.value:y)})}/></label>)}
     {a.descriptions.map((d,i)=><label key={"d"+i}>Description {i+1} ({d.length}/90)<input style={field} value={d} onChange={x=>setEdit({...a,descriptions:a.descriptions.map((y,j)=>j===i?x.target.value:y)})}/></label>)}</div>;})()}
    {active.kind==="BLOG_OUTLINE"&&<pre style={{whiteSpace:"pre-wrap",fontSize:".85rem"}}>{draftToText({kind:active.kind,content:edit})}</pre>}
    </div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
     {canDraft&&active.kind!=="BLOG_OUTLINE"&&<button type="button" style={primary} disabled={busy} onClick={()=>void save()}>Save new version &amp; re-check</button>}
     {canDraft&&active.brandId&&<button type="button" disabled={busy} onClick={()=>void save(true)}>
      Revalidate brand and save
     </button>}
     <button type="button" onClick={()=>void copy()}>Copy text</button>
     {canDraft&&<button type="button" onClick={()=>void archive()}>Archive</button>}
    </div>
    <p className="alpha-subtle">To publish, move the approved text into the Creative studio for exact-version approval. Drafts here are never posted or sent.</p>
   </div>:<p className="alpha-subtle">Select or create a draft.</p>}</div>
  </div>
 </section>;
}
