"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useEffect,useMemo,useRef,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {MOTION_STEPS,actionError,motionStep} from "../../lib/publish-journey";
import {dataUrl,fileSize} from "../../lib/y6-rendering";
import {renderRequestError} from "../../lib/governed-actions-ui";
import {canRegisterBrand} from "../../lib/brand-registration";
import BrandRegistrar from "../brands/BrandRegistrar";
import {LOCALE_CODE,audioMime,audioUploadProblem,cleanStoryboard,issueSummary,jobActive,jobStatusLabel,linesToList,moveShot,newShot,newStoryboard,projectStatusLabel,
 retemplate,setTranslation,totalSeconds,translatedValue,translationTargets,type Issue,type Shot,type Storyboard,type TemplateDef} from "../../lib/motion-studio";

type Project={id:string;brandId:string;title:string;status:string;version:number;storyboard:Storyboard;createdBy:string;updatedAt:string};
type Job={id:string;projectId:string;format:string;proof:boolean;locale?:string|null;status:string;error:string|null;artifactId:string|null;revisionId:string|null;createdAt:string};
type Track={id:string;name:string;durationSeconds:number;size:number};
type Overview={projects:Project[];jobs:Job[];tracks:Track[];brands:{id:string;name:string}[];images:{id:string;label:string}[];
 rights:{id:string;kind:string;title:string}[];templates:TemplateDef[];formats:{id:string;label:string;width:number;height:number}[]};
type Compiled={ok:boolean;issues:Issue[];seconds:number;locales?:string[]};

/** Close-out M1 (E42/E11/WF19): storyboard → review → offline render. Every video is made in-house from the reviewed scene library. */
export default function MotionStudio({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const view=can(session,"creative:view"),edit=can(session,"creative:edit"),approve=can(session,"creative:approve");
 const [ov,setOv]=useState<Overview|null>(null),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[busy,setBusy]=useState("");
 const [sel,setSel]=useState<Project|null>(null),[sb,setSb]=useState<Storyboard>(newStoryboard()),[brandId,setBrandId]=useState("");
 const [check,setCheck]=useState<Compiled|null>(null),[preview,setPreview]=useState<{name:string;url:string}|null>(null);
 const [lang,setLang]=useState(""),[newLang,setNewLang]=useState("");
 const [lastJob,setLastJob]=useState<Job|null>(null);
 const jobTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const load=async()=>{try{const o=await apiJson<Overview>("motion");setOv(o);if(!brandId&&o.brands[0])setBrandId(o.brands[0].id);return o;}
  catch(e){setMsg({ok:false,text:actionError("load videos",e)});return null;}};
 useEffect(()=>{if(view)void load();return()=>{if(timer.current)clearTimeout(timer.current);};},[view]);
 // Poll while any render is running.
 useEffect(()=>{if(timer.current)clearTimeout(timer.current);if(ov?.jobs.some(jobActive))timer.current=setTimeout(()=>void load(),4000);},[ov]);
 // Close-out fix: follow the render just requested through GET motion/jobs/:id until it finishes.
 useEffect(()=>{if(jobTimer.current)clearTimeout(jobTimer.current);if(lastJob&&jobActive(lastJob))jobTimer.current=setTimeout(()=>{
  void apiJson<Job>("motion/jobs/"+encodeURIComponent(lastJob.id)).then(j=>{setLastJob(j);if(!jobActive(j))void load();},()=>{});},3000);
  return()=>{if(jobTimer.current)clearTimeout(jobTimer.current);};},[lastJob]);
 const tpl=useMemo(()=>new Map((ov?.templates??[]).map(t=>[t.id,t])),[ov]);
 if(!view)return <section className="alpha-card"><h2>{tr("Motion studio")}</h2><p role="alert">{tr("You need permission to view creative work to see videos.")}</p></section>;
 if(!ov)return <section className="ui-card"><h2>{tr("Motion studio")}</h2><p role={msg?"alert":"status"} className={msg?"ui-feedback ui-feedback-error":"ui-hint"}>{msg?.text??tr("Loading…")}</p></section>;

 const act=async(label:string,fn:()=>Promise<void>)=>{setBusy(label);setMsg(null);try{await fn();}catch(e){setMsg({ok:false,text:actionError(label==="save"?"save the storyboard":label==="track"?"add the music":label==="compile"?"check the storyboard":label.startsWith("dl")?"load the preview":label==="render"?"queue the render":label==="submit"?"send for review":label==="decide"?"record the decision":"complete this step",e)});}finally{setBusy("");}};
 const open=(p:Project|null)=>{setSel(p);setSb(p?p.storyboard:newStoryboard());if(p)setBrandId(p.brandId);setCheck(null);setPreview(null);setMsg(null);};
 const refresh=async(id:string)=>{const o=await load();const p=o?.projects.find(x=>x.id===id)??null;setSel(p);if(p)setSb(p.storyboard);return p;};
 const save=()=>act("save",async()=>{const p=await apiJson<Project>("motion/projects",{method:"POST",body:{...(sel?{id:sel.id}:{}),expectedVersion:sel?.version??0,brandId,
  storyboard:cleanStoryboard(sb,ov.templates)}});await refresh(p.id);setCheck(await apiJson<Compiled>("motion/projects/"+p.id+"/compile",{method:"POST"}));
  setMsg({ok:true,text:tr("Saved.")+(sel?.status==="APPROVED"?" "+tr("Editing an approved video returns it to draft for review."):"")});});
 const post=(path:string,body:unknown,done:string)=>act(path,async()=>{if(!sel)return;await apiJson("motion/projects/"+sel.id+"/"+path,{method:"POST",body});
  await refresh(sel.id);setMsg({ok:true,text:done});});
 const render=(body:{expectedVersion:number;format:string;proof:boolean;locale:string},done:string)=>{if(!sel)return;setBusy("render");setMsg(null);
  void apiJson<Job>("motion/projects/"+sel.id+"/render",{method:"POST",body}).then(async j=>{setLastJob(j);await refresh(sel.id);setMsg({ok:true,text:done});},
   e=>setMsg({ok:false,text:renderRequestError(e)})).finally(()=>setBusy(""));};
 const captionFile=(loc:string,fmt:"srt"|"vtt")=>act("cap",async()=>{if(!sel)return;
  const f=await apiJson<{name:string;mime:string;text:string}>("motion/projects/"+sel.id+"/captions/"+loc+"."+fmt);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([f.text],{type:f.mime}));a.download=f.name;a.click();URL.revokeObjectURL(a.href);});
 const locales=[sb.locale,...Object.keys(sb.translations??{})];
 const download=(j:Job)=>act("dl"+j.id,async()=>{const f=await apiJson<{name:string;mime:string;base64:string}>("renders/"+encodeURIComponent(j.artifactId!));
  setPreview({name:f.name,url:dataUrl(f.mime,f.base64)});});
 const upload=(file:File,rightsRecordId:string)=>act("track",async()=>{const bad=audioUploadProblem(file.name,file.size);if(bad)throw Error(bad);
  const buf=new Uint8Array(await file.arrayBuffer());let bin="";for(let i=0;i<buf.length;i+=0x8000)bin+=String.fromCharCode(...buf.subarray(i,i+0x8000));
  await apiJson("motion/tracks",{method:"POST",body:{rightsRecordId,name:file.name.replace(/\.[^.]+$/,"").slice(0,120)||"Track",mime:audioMime(file.name),base64:btoa(bin)}});
  await load();setMsg({ok:true,text:tr("Music added. It can be used while its licence is current.")});});
 const setShot=(i:number,s:Shot)=>setSb({...sb,shots:sb.shots.map((x,j)=>j===i?s:x)});
 const field=(i:number,k:string,v:unknown)=>setShot(i,{...sb.shots[i]!,fields:{...sb.shots[i]!.fields,[k]:v}});
 const mine=sel?.createdBy===session.userId,locked=sel?.status==="IN_REVIEW";
 const jobs=sel?ov.jobs.filter(j=>j.projectId===sel.id):[];

 return <section className="ui-card">
  <h2>{tr("Motion studio")}</h2>
  <p className="alpha-subtle">Build short product and launch videos from a storyboard. Videos are made on our own servers from a reviewed scene library — nothing is posted,
   and music must have a licence on file. Proofs carry a watermark; a final video needs review by someone other than its author and becomes a new asset version that
   needs its own approval before use.</p>
  <ol className="ui-actions" aria-label={tr("Video steps")}>{MOTION_STEPS.map((step,i)=>{const cur=motionStep(sel?.status,!!check?.ok);
   return <li key={step} aria-current={i===cur?"step":undefined} className={i===cur?"ui-badge":"ui-hint"}>{i+1}. {step}{i<cur?" ✓":""}</li>;})}</ol>
  {msg&&<p role={msg.ok?"status":"alert"} className={msg.ok?"ui-feedback":"ui-feedback ui-feedback-error"}>{msg.text}</p>}
  {lastJob&&sel&&lastJob.projectId===sel.id&&<p role="status" className="ui-hint">{tr("Latest render request:")} {tr(jobStatusLabel(lastJob))}</p>}
  {jobs.some(jobActive)&&<p role="status" className="ui-hint">{tr("A render is in progress. This page updates every few seconds.")}</p>}
  <div className="ws-form ui-actions">
   <label>{tr("Video")} <select value={sel?.id??""} onChange={e=>open(ov.projects.find(p=>p.id===e.target.value)??null)}>
    <option value="">{tr("New video")}</option>{ov.projects.map(p=><option key={p.id} value={p.id}>{p.title} — {projectStatusLabel(p.status)}</option>)}</select></label>
   {sel&&<span>{projectStatusLabel(sel.status)} · version {sel.version}</span>}
  </div>

  {!ov.brands.length&&<BrandRegistrar canRegister={canRegisterBrand(session.role)} onRegistered={()=>void load()}/>}
  <fieldset className="ui-fieldset" disabled={!edit||locked}>
   <legend>1. Storyboard · {totalSeconds(sb)}s</legend>
   <div className="ui-actions">
    <label>{tr("Title")} <input value={sb.title} maxLength={120} onChange={e=>setSb({...sb,title:e.target.value})}/></label>
    <label>{tr("Brand")} <select value={brandId} onChange={e=>setBrandId(e.target.value)}>{ov.brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
    <label>{tr("Language")} <input value={sb.locale} size={6} onChange={e=>setSb({...sb,locale:e.target.value})}/></label>
    {ov.formats.map(f=><label key={f.id}><input type="checkbox" checked={sb.formats.includes(f.id)}
     onChange={e=>setSb({...sb,formats:e.target.checked?[...sb.formats,f.id]:sb.formats.filter(x=>x!==f.id)})}/> {f.label}</label>)}
   </div>
   <div className="ui-actions">
    {(["background","surface","text","accent"] as const).map(k=><label key={k}>{k} <input type="color" value={sb.style[k]}
     onChange={e=>setSb({...sb,style:{...sb.style,[k]:e.target.value}})}/></label>)}
    <label>{tr("Music")} <select value={sb.music?.trackId??""} onChange={e=>setSb({...sb,music:e.target.value?{trackId:e.target.value,bpm:sb.music?.bpm??null,offsetSeconds:sb.music?.offsetSeconds??0}:null})}>
     <option value="">{tr("None")}</option>{ov.tracks.map(t=><option key={t.id} value={t.id}>{t.name} ({Math.round(t.durationSeconds)}s)</option>)}</select></label>
    {sb.music&&<label>Start music at (s) <input type="number" min={0} max={600} step={0.5} value={sb.music.offsetSeconds}
     onChange={e=>setSb({...sb,music:{...sb.music!,offsetSeconds:Number(e.target.value)}})}/></label>}
   </div>
   <ol>{sb.shots.map((s,i)=>{const t=tpl.get(s.template);return <li key={s.id}>
    <div className="ui-actions">
     <select aria-label={tr("Scene")} value={s.template} onChange={e=>{const nt=tpl.get(e.target.value);if(nt)setShot(i,retemplate(s,nt,sb.shots));}}>
      {ov.templates.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select>
     <label>{tr("Seconds")} <input type="number" min={0.5} max={20} step={0.5} value={s.seconds} onChange={e=>setShot(i,{...s,seconds:Number(e.target.value)})}/></label>
     {i>0&&<select aria-label={tr("Transition")} value={s.transition} onChange={e=>setShot(i,{...s,transition:e.target.value as Shot["transition"]})}>
      <option value="CUT">{tr("Cut")}</option><option value="FADE">{tr("Fade")}</option><option value="SLIDE">{tr("Slide")}</option></select>}
     <button type="button" className="ui-btn" onClick={()=>setSb({...sb,shots:moveShot(sb.shots,i,-1)})} aria-label={tr("Move up")}>↑</button>
     <button type="button" className="ui-btn" onClick={()=>setSb({...sb,shots:moveShot(sb.shots,i,1)})} aria-label={tr("Move down")}>↓</button>
     <button type="button" className="ui-btn" disabled={sb.shots.length<2} onClick={()=>setSb({...sb,shots:sb.shots.filter((_,j)=>j!==i)})}>{tr("Remove")}</button>
    </div>
    {t&&<p className="alpha-subtle">{t.description}</p>}
    {t&&Object.entries(t.fields).map(([k,d])=><div key={k}><label>{k}{d.optional?" (optional)":""}{" "}
     {d.kind==="text"&&<input value={String(s.fields[k]??"")} maxLength={d.max} onChange={e=>field(i,k,e.target.value)}/>}
     {d.kind==="number"&&<input type="number" value={Number(s.fields[k]??0)} onChange={e=>field(i,k,Number(e.target.value))}/>}
     {d.kind==="list"&&<textarea rows={Math.max(2,d.max??3)} value={((s.fields[k] as string[]|undefined)??[]).join("\n")} onChange={e=>field(i,k,linesToList(e.target.value))}/>}
     {d.kind==="image"&&<select value={String(s.fields[k]??"")} onChange={e=>field(i,k,e.target.value)}><option value="">{tr("Choose an approved image…")}</option>
      {ov.images.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select>}
     {d.kind==="rights"&&<select value={String(s.fields[k]??"")} onChange={e=>field(i,k,e.target.value)}><option value="">{tr("Choose the consent record…")}</option>
      {ov.rights.map(x=><option key={x.id} value={x.id}>{x.title} ({x.kind})</option>)}</select>}
    </label></div>)}
    <div><label>Caption (optional, shown on screen and exported as subtitles){" "}
     <input value={s.caption??""} maxLength={120} onChange={e=>setShot(i,{...s,caption:e.target.value})}/></label></div>
    {check?.issues.filter(x=>x.shotId===s.id).map((x,n)=><p key={n} role={x.severity==="ERROR"?"alert":undefined}>{x.severity==="ERROR"?tr("Fix:")+" ":tr("Tip:")+" "}{x.detail}</p>)}
   </li>;})}</ol>
   <select aria-label={tr("Add scene")} value="" onChange={e=>{const t=tpl.get(e.target.value);if(t)setSb({...sb,shots:[...sb.shots,newShot(t,sb.shots)]});}}>
    <option value="">+ Add scene…</option>{ov.templates.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>
  </fieldset>

  <fieldset className="ui-fieldset" disabled={!edit||locked}>
   <legend>{tr("Language versions")}</legend>
   <p className="alpha-subtle">Each language uses the same scenes, timing and images; only the words change. All languages are reviewed together.</p>
   <div className="ui-actions">
    {Object.keys(sb.translations??{}).map(l=><button key={l} type="button" aria-pressed={lang===l} onClick={()=>setLang(l)}>{l}</button>)}
    <input aria-label={tr("New language code")} placeholder={tr("e.g. ar-EG")} size={7} value={newLang} onChange={e=>setNewLang(e.target.value)}/>
    <button type="button" className="ui-btn" disabled={!LOCALE_CODE.test(newLang)||locales.includes(newLang)}
     onClick={()=>{setSb({...sb,translations:{...(sb.translations??{}),[newLang]:{}}});setLang(newLang);setNewLang("");}}>{tr("Add language")}</button>
    {lang&&<button type="button" className="ui-btn" onClick={()=>{const {[lang]:_x,...rest}=sb.translations??{};setSb({...sb,translations:rest});setLang("");}}>{tr("Remove")} {lang}</button>}
   </div>
   {lang&&sb.translations?.[lang]&&<table><tbody>{translationTargets(sb,ov.templates).map(t=><tr key={t.shotId+t.key}>
    <td className="alpha-subtle">{t.shotId} · {t.key}</td><td>{Array.isArray(t.original)?t.original.join(" / "):t.original}</td>
    <td dir="auto">{t.kind==="list"?<textarea rows={3} value={((translatedValue(sb,lang,t.shotId,t.key) as string[]|undefined)??[]).join("\n")}
      onChange={e=>setSb(setTranslation(sb,lang,t.shotId,t.key,linesToList(e.target.value)))}/>:
     <input value={(translatedValue(sb,lang,t.shotId,t.key) as string|undefined)??""} onChange={e=>setSb(setTranslation(sb,lang,t.shotId,t.key,e.target.value))}/>}</td>
   </tr>)}</tbody></table>}
  </fieldset>

  <h3>2. Check, review and render</h3>
  <p className="ui-hint">Save and check first. Send for review; a different person approves. Proofs are watermarked; final videos need approval first.</p>
  <div className="ui-actions">
   {edit&&!locked&&<button type="button" className="ui-btn" disabled={!!busy||!brandId} onClick={()=>void save()}>{busy==="save"?tr("Saving…"):tr("Save and check")}</button>}
   {sel&&<button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void act("compile",async()=>setCheck(await apiJson<Compiled>("motion/projects/"+sel.id+"/compile",{method:"POST"})))}>{tr("Check")}</button>}
   {sel&&edit&&mine&&sel.status==="DRAFT"&&<button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void post("submit",{expectedVersion:sel.version},tr("Sent for review."))}>{tr("Send for review")}</button>}
   {sel&&approve&&!mine&&sel.status==="IN_REVIEW"&&<>
    <button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void post("decide",{expectedVersion:sel.version,decision:"APPROVED"},tr("Approved. You can now make the final video."))}>{tr("Approve")}</button>
    <button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void post("decide",{expectedVersion:sel.version,decision:"REJECTED"},tr("Returned to the author."))}>{tr("Return for changes")}</button></>}
   {sel&&edit&&sel.storyboard.formats.flatMap(f=>[sel.storyboard.locale,...Object.keys(sel.storyboard.translations??{})].map(l=><span key={f+l}>
    <button type="button" className="ui-btn" disabled={!!busy} onClick={()=>render({expectedVersion:sel.version,format:f,proof:true,locale:l},tr("Proof queued."))}>{tr("Proof")} {f.toLowerCase()} · {l}</button>
    {sel.status==="APPROVED"&&<button type="button" className="ui-btn" disabled={!!busy} onClick={()=>render({expectedVersion:sel.version,format:f,proof:false,locale:l},tr("Final video queued."))}>{tr("Final")} {f.toLowerCase()} · {l}</button>}
   </span>))}
   {sel&&sel.storyboard.shots.some(x=>x.caption)&&[sel.storyboard.locale,...Object.keys(sel.storyboard.translations??{})].map(l=><span key={"c"+l}>
    <button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void captionFile(l,"srt")}>{tr("Subtitles")} {l} (.srt)</button>
    <button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void captionFile(l,"vtt")}>(.vtt)</button></span>)}
  </div>
  {sel&&sel.status==="IN_REVIEW"&&mine&&<p className="alpha-subtle">{tr("Waiting for another reviewer — authors can't approve their own videos.")}</p>}
  {check&&<p role={check.ok?"status":"alert"} className={check.ok?"ui-feedback":"ui-feedback ui-feedback-error"}>{issueSummary(check.issues)} · {check.seconds}s</p>}
  {check?.issues.filter(x=>!x.shotId).map((x,n)=><p key={n}>{x.severity==="ERROR"?tr("Fix:")+" ":tr("Tip:")+" "}{x.detail}</p>)}

  {sel&&<><h3>{tr("Renders")}</h3>{!jobs.length?<p className="ui-empty">{tr("No renders yet. Make a proof above to preview the video.")}</p>:<ul>{jobs.map(j=><li key={j.id}>{j.format.toLowerCase()}{j.locale?" · "+j.locale:""} · {jobStatusLabel(j)}{" "}
   {j.status==="DONE"&&j.artifactId&&<button type="button" className="ui-btn" disabled={!!busy} onClick={()=>void download(j)}>{tr("Preview")}</button>}
   {j.revisionId&&<span className="alpha-subtle"> · saved as a new asset version (needs approval)</span>}</li>)}</ul>}</>}
  {preview&&<div><video controls src={preview.url} className="ui-wide" aria-label={preview.name}/><p><a href={preview.url} download={preview.name}>{tr("Download")} {preview.name}</a></p></div>}

  {edit&&<TrackUpload rights={ov.rights} busy={busy==="track"} onUpload={(f,r)=>void upload(f,r)} tracks={ov.tracks}/>}
 </section>;
}

function TrackUpload({rights,tracks,busy,onUpload}:{rights:Overview["rights"];tracks:Track[];busy:boolean;onUpload:(f:File,r:string)=>void}){
 const tr=usePilotMessages();
 const [file,setFile]=useState<File|null>(null),[rid,setRid]=useState("");
 return <div className="ui-card"><h3>{tr("Licensed music")}</h3>
  <p className="alpha-subtle">{tr("Upload a track you have a licence for and link it to its rights record. MP3, WAV, M4A or AAC, up to 10 MB and 10 minutes. Music is mixed to a steady loudness and faded at the end.")}</p>
  {tracks.length>0&&<ul>{tracks.map(t=><li key={t.id}>{t.name} · {Math.round(t.durationSeconds)}s · {fileSize(t.size)}</li>)}</ul>}
  <div className="ui-actions">
   <input type="file" accept=".mp3,.wav,.m4a,.aac,audio/*" onChange={e=>setFile(e.target.files?.[0]??null)}/>
   <select value={rid} onChange={e=>setRid(e.target.value)}><option value="">Licence (rights record)…</option>
    {rights.map(r=><option key={r.id} value={r.id}>{r.title} ({r.kind})</option>)}</select>
   <button type="button" className="ui-btn" disabled={busy||!file||!rid} onClick={()=>file&&onUpload(file,rid)}>{busy?tr("Uploading…"):tr("Add music")}</button>
  </div></div>;
}
