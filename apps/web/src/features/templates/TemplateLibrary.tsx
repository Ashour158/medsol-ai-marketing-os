"use client";
import {useState} from "react";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val} from "../../lib/x2-events-field";
import {availableRights,fields,contentLabel} from "../../lib/content-lifecycle";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Template={id:string;version:number;title:string;status:string;createdBy:string;slots:{layer:string;type:string;maxLength:number}[];
 formats:string[];locales:string[]};
type Data={items:Template[];revisions:{id:string;version:number;sourceKind:string;sourceRef:string;asset:{title:string}}[];
 rights:{id:string;title:string;sourceRef:string}[]};
export default function TemplateLibrary({session}:{session:WorkspaceSession}){
 const allowed=can(session,"creative:view")&&can(session,"ugc:view"),edit=can(session,"creative:edit");
 const approve=can(session,"creative:approve"),x=useX2<Data>("templates",allowed),[source,setSource]=useState("");
 if(!allowed)return <p role="alert">Requires creative:view and ugc:view.</p>;
 const d=x.data,selected=d?.revisions.find(r=>r.id===source);
 return <section><h2>Editable template library</h2><p>Only the existing structured renderer's real text and colour layers are supported. No flattened source or external URL.</p>
 <Feedback {...x}/>{d&&edit&&<Form busy={x.busy} button="Prepare template qualification" onSubmit={f=>void x.post("templates",{
  sourceRevisionId:source,rightsRecordId:val(f,"right"),market:val(f,"market"),channel:val(f,"channel"),title:val(f,"title"),
  slots:[...(f.has("headline")?[{layer:"headline",type:"TEXT",maxLength:90}]:[]),
   ...(f.has("body")?[{layer:"body-copy",type:"TEXT",maxLength:400}]:[]),
   ...(f.has("accent")?[{layer:"accent",type:"COLOUR",maxLength:7}]:[])],
  formats:fields(val(f,"formats")),locales:fields(val(f,"locales")),expectedVersion:0})}>
 <label>Structured source<select required value={source} onChange={e=>setSource(e.target.value)}>
 <option value="">Select source</option>{d.revisions.filter(r=>r.sourceKind==="EDITABLE_SOURCE").map(r=><option key={r.id} value={r.id}>{r.asset.title}</option>)}</select></label>
 <Select name="right" title="Rights grant" options={availableRights(d.rights,selected?.sourceRef??"").map(r=>({id:r.id,name:r.title}))}/>
 <Field name="title" title="Template name"/><Field name="market" title="Market" value="EG"/>
 <Select name="channel" title="Channel" options={["SOCIAL","EMAIL","WEB","PRINT","INTERNAL"]}/>
 <label><input type="checkbox" name="headline" defaultChecked/> Editable headline</label>
 <label><input type="checkbox" name="body" defaultChecked/> Editable body</label>
 <label><input type="checkbox" name="accent"/> Editable accent</label>
 <Field name="formats" title="Compatible formats (comma separated)" value="SQUARE,PORTRAIT"/>
 <Field name="locales" title="Compatible locales (comma separated)" value="en-EG,ar-EG"/></Form>}
 {d&&!d.items.length&&<p className="ui-empty">No qualified templates. Start from a real layered source.</p>}
 {d?.items.map(t=><article className="alpha-card" key={t.id}><h3>{t.title}</h3><p>{contentLabel(t.status)} · {t.formats.join(", ")} · {t.locales.join(", ")}</p>
 {edit&&t.createdBy===session.userId&&["DRAFT","REVIEW_REQUIRED","REJECTED"].includes(t.status)&&
  <button type="button" className="ui-btn" onClick={()=>void x.post("templates/"+t.id+"/action",{expectedVersion:t.version,action:"SUBMIT",reason:"Request template qualification"})}>Submit</button>}
 {approve&&t.status==="IN_REVIEW"&&t.createdBy!==session.userId&&<Form busy={x.busy} button="Decide qualification" onSubmit={f=>void x.post("templates/"+t.id+"/action",{
  expectedVersion:t.version,action:"DECIDE",decision:val(f,"decision"),reason:val(f,"reason")})}>
  <Select name="decision" title="Decision" options={["APPROVED","REJECTED"]}/><Area name="reason" title="Evidence"/></Form>}
 {edit&&t.status==="APPROVED"&&<Form busy={x.busy} button="Create new native draft" onSubmit={f=>void x.post("templates/"+t.id+"/action",{
  expectedVersion:t.version,action:"REUSE",reason:"Create independent draft",requestKey:val(f,"key"),
  values:{format:val(f,"format"),locale:val(f,"locale"),values:Object.fromEntries(t.slots.map(s=>[s.layer,val(f,s.layer)]))}})}>
  <Field name="key" title="Unique reuse reference"/><Select name="format" title="Format" options={t.formats}/>
  <Select name="locale" title="Locale" options={t.locales}/>{t.slots.map(s=><Field key={s.layer} name={s.layer} title={contentLabel(s.layer)} />)}</Form>}
 {approve&&t.status!=="RETIRED"&&<Form busy={x.busy} button="Retire template" onSubmit={f=>void x.post("templates/"+t.id+"/action",{
  expectedVersion:t.version,action:"RETIRE",reason:val(f,"reason")})}><Field name="reason" title="Reason"/></Form>}</article>)}</section>;
}
