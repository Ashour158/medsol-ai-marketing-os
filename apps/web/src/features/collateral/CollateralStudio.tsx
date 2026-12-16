"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,split,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
import {canRegisterBrand} from "../../lib/brand-registration";
import BrandRegistrar from "../brands/BrandRegistrar";
type Doc={id:string;version:number;brandId:string;title:string;format:string;locale:string;market:string;audience:string;status:string;content:{headline:string;body:string;bullets:string[];footer:string;references:string[]}};
type Preview={title:string;dir:"rtl"|"ltr";watermark:string;content:Doc["content"]};
type Data={formats:{id:string;width:number;height:number}[];brands:{id:string;name:string}[];documents:Doc[]};
export default function CollateralStudio({session}:{session:WorkspaceSession}){
 const allowed=can(session,"collateral:view"),edit=can(session,"collateral:edit"),review=can(session,"creative:approve"),x=useX2<Data>("collateral",allowed),[editing,setEditing]=useState<string|null>(null),[headline,setHeadline]=useState(""),[body,setBody]=useState("");
 const [preview,setPreview]=useState<{id:string;version:number;data?:Preview;error?:string}|null>(null);
 async function loadPreview(doc:Doc){
  const pending={id:doc.id,version:doc.version};
  setPreview(pending);
  try{
   const data=await apiJson<Preview>("collateral/"+encodeURIComponent(doc.id)+"/preview");
   setPreview(current=>current===pending?{...pending,data}:current);
  }catch{
   setPreview(current=>current===pending?{...pending,error:"Unable to load the saved draft preview."}:current);
  }
 }
 const d=x.data,prior=d?.documents.find(p=>p.id===editing);if(!allowed)return <section className="alpha-card"><h2>Collateral studio</h2><p role="alert">You need collateral:view.</p></section>;
 const post=(p:string,v:unknown)=>void x.post(p,v);
 function save(f:FormData){post("collateral",{...(prior?{id:prior.id}:{}),expectedVersion:prior?.version??0,brandId:val(f,"brand"),title:val(f,"title"),format:val(f,"format"),locale:val(f,"locale"),market:val(f,"market"),audience:val(f,"audience"),content:{headline,body,bullets:split(val(f,"bullets")),footer:val(f,"footer"),references:split(val(f,"references"))}});}
 return <section><h2>Collateral and presentation studio</h2><p>Editable structured drafts bound to the current approved brand master. PDF/PPTX rendering is not enabled. Preview is not publication approval.</p><Feedback {...x}/>{d&&<>
 {d&&!d.brands.length&&<div className="alpha-card"><BrandRegistrar canRegister={canRegisterBrand(session.role)} onRegistered={()=>void x.reload()}/></div>}{edit&&<div className="alpha-card"><h3>{prior?"Revise draft":"New collateral draft"}</h3>{prior&&<button type="button" className="ui-btn" onClick={()=>{setEditing(null);setHeadline("");setBody("");}}>New document</button>}<Form key={editing??"new"} busy={x.busy} button="Save structured draft" onSubmit={save}><Select name="brand" title="Brand" options={d.brands} value={prior?.brandId??""}/><Field name="title" title="Document title" value={prior?.title??''}/><Select name="format" title="Format" options={d.formats.map(f=>({id:f.id,name:f.id+" "+f.width+" × "+f.height}))} value={prior?.format??"A4"}/><Field name="locale" title="Locale (en, ar, etc.)" value={prior?.locale??"en"}/><Field name="market" title="Market" value={prior?.market??''}/><Select name="audience" title="Audience" options={["PROFESSIONAL","PATIENT_CONSUMER","DISTRIBUTOR","TENDER","INTERNAL","GENERAL"]} value={prior?.audience??"INTERNAL"}/><label>Headline<input value={headline} onChange={e=>setHeadline(e.target.value)} required/></label><label>Body<textarea value={body} onChange={e=>setBody(e.target.value)} required/></label><Area name="bullets" title="Bullet points (one per line)" required={false} value={prior?.content.bullets.join("\n")??""}/><Area name="footer" title="Legal/footer" required={false} value={prior?.content.footer??""}/><Area name="references" title="References (one per line)" required={false} value={prior?.content.references.join("\n")??""}/></Form><div className="alpha-card" style={{whiteSpace:"pre-wrap"}}><p>Draft preview — not approved</p><h3>{headline||"Headline"}</h3><p>{body||"Body copy"}</p></div></div>}
 {!d.documents.length&&<p className="ui-empty">No documents. Create a draft after approving the Brand Master.</p>}{d.documents.map(p=><article className="alpha-card" key={p.id}><h3>{p.title}</h3><p>{label(p.status)} · {p.format} · {p.locale} · Version {p.version}</p><button type="button" className="ui-btn" onClick={()=>void loadPreview(p)}>Preview saved draft</button>
 {preview?.id===p.id&&preview.version===p.version&&(preview.error?<p role="alert">{preview.error}</p>:preview.data?
 <section dir={preview.data.dir} className="ui-card"><p>{preview.data.watermark}</p><h4>{preview.data.content.headline}</h4><p>{preview.data.content.body}</p>
 <ul>{preview.data.content.bullets.map((value,index)=><li key={index}>{value}</li>)}</ul><p>{preview.data.content.footer}</p>
 {!!preview.data.content.references.length&&<ul>{preview.data.content.references.map((value,index)=><li key={index}>{value}</li>)}</ul>}</section>:
 <p role="status">Loading draft preview…</p>)}{edit&&<button type="button" className="ui-btn" onClick={()=>{setEditing(p.id);setHeadline(p.content.headline);setBody(p.content.body);}}>Revise document</button>}{((p.status==="DRAFT"&&edit)||(p.status==="IN_REVIEW"&&review))&&<Review row={p} path={"collateral/"+p.id} post={post} busy={x.busy}/>}</article>)}</>}</section>;
}
