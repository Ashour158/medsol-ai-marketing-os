"use client";
import {useState} from "react";
import {previewLabel,readJsonValue,recordValue,rowValue,type FormSchema,type JsonValue} from "../../lib/structured-form";

type Props={
 label:string; name?:string; value?:string; initial?:JsonValue; schema?:FormSchema;
 file?:boolean; disabled?:boolean; onChange?:(value:string)=>void;
};

function Editor({label,value,schema,onChange,depth=0}:{
 label:string;value:JsonValue;schema:FormSchema;onChange:(v:JsonValue)=>void;depth?:number;
}){
 if(depth>=7)return <p className="ui-empty">Use the advanced editor for deeper settings.</p>;
 if(schema.item||Array.isArray(value)){
  const values=rowValue(value),item=schema.item??{};
  return <fieldset className="ui-fieldset"><legend>{label}</legend>
   {values.length===0&&<p className="ui-empty">No entries yet.</p>}
   {values.map((entry,index)=><div key={index} className="ui-form-stack">
    <Editor label={item.label??"Entry "+(index+1)} value={entry} schema={item} depth={depth+1}
     onChange={next=>onChange(values.map((row,i)=>i===index?next:row))}/>
    <button className="ui-btn" type="button" onClick={()=>onChange(values.filter((_,i)=>i!==index))}>Remove entry {index+1}</button>
   </div>)}
   <button className="ui-btn" type="button" disabled={values.length>=64}
    onClick={()=>onChange([...values,item.sample??""])}>Add entry</button>
  </fieldset>;
 }
 if(schema.fields||value!==null&&typeof value==="object"){
  const object=recordValue(value);
  const keys=[...new Set([...Object.keys(schema.fields??{}),...Object.keys(object)])];
  return <fieldset className="ui-fieldset"><legend>{label}</legend>
   {keys.length===0&&<p className="ui-empty">Choose a field to include.</p>}
   {keys.map(key=>{
    const field=schema.fields?.[key]??{};
    return <Editor key={key} label={field.label??previewLabel(key)} schema={field}
     value={object[key]??field.sample??""} depth={depth+1} onChange={next=>onChange({...object,[key]:next})}/>;
   })}
  </fieldset>;
 }
 if(schema.options)return <label>{label}<select value={String(value??"")} onChange={event=>onChange(
  schema.type==="number"?Number(event.target.value):event.target.value,
 )}>
  <option value="">Select…</option>
  {schema.options.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
 </select></label>;
 if(schema.type==="boolean"||typeof value==="boolean")
  return <label><span><input type="checkbox" checked={value===true} onChange={event=>onChange(event.target.checked)}/> {label}</span></label>;
 const numeric=schema.type==="number"||typeof value==="number";
 return <label>{label}<input type={numeric?"number":schema.type??"text"} value={String(value??"")}
  onChange={event=>onChange(numeric?(event.target.value===""?null:Number(event.target.value)):event.target.value)}/></label>;
}

export default function StructuredJson({label,name,value,initial=null,schema={},file,disabled,onChange}:Props){
 const [text,setText]=useState(initial===null?"":JSON.stringify(initial,null,2)),[advanced,setAdvanced]=useState(false);
 const [error,setError]=useState("");
 const source=value??text;
 function update(next:string){setText(next);onChange?.(next);}
 const parsed=readJsonValue(source,initial);
 const onToggle=()=>{
  if(advanced&&source.trim()){
   try{JSON.parse(source);}catch{setError("Correct the JSON before returning to the form.");return;}
  }
  setError("");
  setAdvanced(next=>!next);
 };
 return <fieldset className="ui-fieldset" disabled={disabled}>
  <legend>{label}</legend>
  {name&&<input type="hidden" name={name} value={source}/>}
  {advanced?<label>JSON<textarea value={source} rows={8} spellCheck={false} onChange={event=>update(event.target.value)}/></label>
   :file?<><label>Package file<input type="file" accept=".json,application/json" onChange={async event=>{
    const selected=event.target.files?.[0];
    if(!selected)return;
    try{
     if(selected.size>500000)throw new Error("Choose a JSON file smaller than 500 KB.");
     const next=await selected.text();
     JSON.parse(next);
     setError("");
     update(next);
    }catch(e){setError(e instanceof Error?e.message:"Unable to read the package.");}
   }}/></label>
    {source&&<p role="status" className="sanc-notice sanc-notice-ok">Package loaded.</p>}</>
    :<Editor label={schema.label??label} value={parsed} schema={schema} onChange={next=>update(JSON.stringify(next,null,2))}/>}
  <button type="button" className="ui-btn ui-btn-ghost" onClick={onToggle}>{advanced?"Return to guided form":"Advanced: edit as JSON"}</button>
  {error&&<p role="alert">{error}</p>}
 </fieldset>;
}
