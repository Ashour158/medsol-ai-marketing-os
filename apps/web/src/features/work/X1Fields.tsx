"use client";
import {humanize} from "../../lib/ui-format";
import {fieldIds} from "../../lib/x1-fields";
import {Feedback as WorkspaceFeedback} from "../shared/WorkspaceFields";
export {Submit} from "../shared/WorkspaceFields";

/** Shared X1 form controls: visible label, required marker (text, not colour only), optional hint and inline error. */
type Common={name:string;label?:string;title?:string;hint?:string;error?:string;required?:boolean};
function Label({text,required}:{text:string|undefined;required:boolean}){
 return <span>{text}{required?<span aria-hidden="true"> *</span>:<span className="ui-hint"> (optional)</span>}</span>;
}
function Notes({name,hint,error}:{name:string;hint?:string|undefined;error?:string|undefined}){
 const ids=fieldIds(name);
 return <>{hint&&<span id={ids.hint} className="ui-hint">{hint}</span>}
  {error&&<span id={ids.error} role="alert" className="ui-feedback ui-feedback-error">{error}</span>}</>;
}
export function Field({name,label,title,hint,error,type="text",required=true,value,min,max,step}:Common&{
 type?:string;value?:string|number;min?:number;max?:number;step?:string;
}){
 return <label><Label text={label??title} required={required}/>
  <input name={name} type={type} required={required} defaultValue={value??""} min={min} max={max} step={step}
   aria-invalid={error?true:undefined} aria-describedby={fieldIds(name,hint,error).describedBy}/>
  <Notes name={name} hint={hint} error={error}/></label>;
}
export function Area({name,label,title,hint,error,required=true,value=""}:Common&{value?:string}){
 return <label><Label text={label??title} required={required}/>
  <textarea name={name} required={required} defaultValue={value}
   aria-invalid={error?true:undefined} aria-describedby={fieldIds(name,hint,error).describedBy}/>
  <Notes name={name} hint={hint} error={error}/></label>;
}
export function Select({name,label,title,hint,error,options,value="",optional=false}:Omit<Common,"required">&{
 options:readonly (string|{id:string;name:string})[];value?:string;optional?:boolean;
}){
 return <label><Label text={label??title} required={!optional}/>
  <select name={name} required={!optional} defaultValue={value}
   aria-invalid={error?true:undefined} aria-describedby={fieldIds(name,hint,error).describedBy}>
   <option value="">{optional?"None":"Select…"}</option>
   {options.map(option=>typeof option==="string"
    ?<option key={option} value={option}>{humanize(option)}</option>
    :<option key={option.id} value={option.id}>{option.name}</option>)}
  </select><Notes name={name} hint={hint} error={error}/></label>;
}
export function Feedback({refresh,...props}:{loading:boolean;error:string;notice:string;refresh:()=>Promise<void>}){
 return <WorkspaceFeedback {...props} retry={refresh}/>;
}
