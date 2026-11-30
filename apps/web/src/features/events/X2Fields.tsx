"use client";
import type {ReactNode,FormEvent} from "react";
import {label,val} from "../../lib/x2-events-field";
export function Feedback({loading,error,notice,reload}:{loading:boolean;error:string;notice:string;reload:()=>Promise<void>}){return <div aria-live="polite">{loading&&<p>Loading workspace…</p>}{error&&<p role="alert">{error} <button onClick={()=>void reload()}>Reload</button></p>}{notice&&<p>{notice}</p>}</div>;}
export function Form({children,button,busy,onSubmit}:{children:ReactNode;button:string;busy:boolean;onSubmit:(f:FormData)=>void}){function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();onSubmit(new FormData(e.currentTarget));}return <form className="ws-form" onSubmit={submit}>{children}<button type="submit" disabled={busy}>{button}</button></form>;}
export function Field({name,title,type="text",required=true,value,min,max}:{name:string;title:string;type?:string;required?:boolean;value?:string|number;min?:number;max?:number}){return <label>{title}<input name={name} type={type} required={required} defaultValue={value??""} min={min} max={max}/></label>;}
export function Area({name,title,required=true,value=""}:{name:string;title:string;required?:boolean;value?:string}){return <label>{title}<textarea name={name} required={required} defaultValue={value}/></label>;}
export function Select({name,title,options,value="",optional=false}:{name:string;title:string;options:readonly (string|{id:string;name:string})[];value?:string;optional?:boolean}){return <label>{title}<select name={name} required={!optional} defaultValue={value}><option value="">{optional?"None":"Select…"}</option>{options.map(o=>{const id=typeof o==="string"?o:o.id;return <option key={id} value={id}>{typeof o==="string"?label(o):o.name}</option>;})}</select></label>;}
export function Review({path,row,post,busy}:{path:string;row:{id:string;version:number;status:string};post:(p:string,b:unknown)=>void;busy:boolean}){
 if(row.status==="DRAFT")return <button disabled={busy} onClick={()=>post(path+"/submit",{expectedVersion:row.version})}>Submit for review</button>;
 if(row.status==="IN_REVIEW")return <Form busy={busy} button="Record independent decision" onSubmit={f=>post(path+"/decide",{expectedVersion:row.version,decision:val(f,"decision"),rationale:val(f,"rationale")})}><Select name="decision" title="Decision" options={["APPROVED","REJECTED"]}/><Area name="rationale" title="Review rationale"/></Form>;
 return null;
}
