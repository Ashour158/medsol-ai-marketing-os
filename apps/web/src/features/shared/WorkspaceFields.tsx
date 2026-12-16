"use client";
import {useState,type FormEvent,type ReactNode} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {humanize} from "../../lib/ui-format";
import {feedbackView} from "../../components/sanctuary/screen-state";
import {RefusedNote} from "../../components/sanctuary/FeedbackStates";

/** Words inside the live region, not an aria-label on it: see LoadingState for why the difference matters when the
 * stylesheet does not load. */
export function LoadingList({label}:{label?:string}){
 const tr=usePilotMessages();
 // Both: aria-label gives the live region an accessible name, which a role="status" does not take
 // from its contents, and the sr-only span gives the state a word for anyone reading the screen.
 return <div role="status" aria-label={label??tr("Loading workspace")} className="ui-skeleton-list">
  <span className="sr-only">{label??tr("Loading workspace")}</span>
  <div aria-hidden="true"/><div aria-hidden="true"/><div aria-hidden="true"/>
 </div>;
}

/** One surface at a time: an error replaces the skeleton, and with nothing to report the caller's sentence is shown
 * instead of an empty live region that reads as a blank screen. */
export function Feedback({loading,error,notice,retry,emptyText}:{
 loading:boolean;error:string;notice:string;retry:()=>Promise<void>;emptyText?:string|undefined;
}){
 const tr=usePilotMessages();
 const view=feedbackView({loading,error,notice,emptyText:emptyText??tr("Nothing here")});
 return <div aria-live="polite">
  {view.kind==="loading"&&<LoadingList/>}
  {view.kind==="refused"&&<RefusedNote/>}
  {view.kind==="error"&&<p role="alert" className="ui-feedback ui-feedback-error">
   <span>{view.message}</span> <button className="ui-btn ui-btn-ghost" type="button" onClick={()=>void retry()}>{tr("Reload")}</button>
  </p>}
  {view.kind==="notice"&&<p role="status" className="ui-feedback">{view.message}</p>}
  {view.kind==="empty"&&<p role="status" className="ui-feedback ui-feedback-empty">{view.message}</p>}
 </div>;
}

export function Submit({children,button,busy,onSubmit}:{
 children:ReactNode;button:string;busy:boolean;onSubmit:(data:FormData)=>void;
}){
 const [inputError,setInputError]=useState("");
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  setInputError("");
  // Input that cannot be turned into a request (for example an unknown time zone) is shown here; the form keeps its values.
  try{onSubmit(new FormData(event.currentTarget));}catch(e){setInputError(e instanceof Error?e.message:String(e));}
 }
 return <form className="ui-form-stack" onSubmit={submit} aria-busy={busy}>
  {inputError&&<p role="alert">{inputError}</p>}
  <div className="ui-form-grid">{children}</div>
  <div className="ui-form-end"><button className="ui-btn ui-btn-primary" type="submit" disabled={busy}>{button}</button></div>
 </form>;
}

type Label={name:string;label?:string;title?:string};
export function Field({name,label,title,type="text",required=true,value,min,max,step}:Label&{
 type?:string;required?:boolean;value?:string|number;min?:number;max?:number;step?:string;
}){
 return <label><span>{label??title}{required&&<span aria-hidden="true"> *</span>}</span><input name={name} type={type} required={required} defaultValue={value??""} min={min} max={max} step={step}/></label>;
}

export function Area({name,label,title,required=true,value=""}:Label&{required?:boolean;value?:string}){
 return <label><span>{label??title}{required&&<span aria-hidden="true"> *</span>}</span><textarea name={name} required={required} defaultValue={value}/></label>;
}

export function Select({name,label,title,options,value="",optional=false}:Label&{
 options:readonly (string|{id:string;name:string})[];value?:string;optional?:boolean;
}){
 return <label><span>{label??title}{!optional&&<span aria-hidden="true"> *</span>}</span><select name={name} required={!optional} defaultValue={value}>
  <option value="">{optional?"None":"Select…"}</option>
  {options.map(option=>typeof option==="string"
   ?<option key={option} value={option}>{humanize(option)}</option>
   :<option key={option.id} value={option.id}>{option.name}</option>)}
 </select></label>;
}
