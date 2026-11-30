"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {fieldValues,type FieldDefinition} from "../../lib/config-reporting";

const TYPES=[["CAMPAIGN","Campaigns"],["TASK","Tasks"],["EVENT","Events"],["ASSET","Creative assets"],["LEAD","Leads"],["ENGAGEMENT","Professional engagements"]] as const;
type Obj={id:string;label:string;values:Record<string,unknown>;version:number};
type Data={definitions:FieldDefinition[];objects:Obj[];canEdit:boolean;label:string};

/** Close-out K10 / WF72: fill in your organization's custom fields on real records. */
export default function CustomFieldValues({session}:{session:WorkspaceSession}){
 const [type,setType]=useState<string>("EVENT"),[data,setData]=useState<Data|null>(null),[error,setError]=useState<string|null>(null);
 const [editing,setEditing]=useState<Obj|null>(null),[form,setForm]=useState<Record<string,string>>({}),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const visible=true;
 const load=async(t:string)=>{setData(null);setError(null);setEditing(null);try{setData(await apiJson<Data>("custom-fields/"+t));}catch(e){setError((e as Error).message);}};
 useEffect(()=>{if(visible)void load(type);},[type,visible]);
 const open=(o:Obj)=>{setEditing(o);setMsg(null);setForm(Object.fromEntries(Object.entries(o.values).map(([k,v])=>[k,String(v)])));};
 const save=async()=>{if(!editing||!data)return;
  try{await apiJson("custom-fields/"+type+"/"+encodeURIComponent(editing.id),{method:"POST",body:{expectedVersion:editing.version,values:fieldValues(data.definitions,form)}});
   setMsg({ok:true,text:"Saved."});await load(type);}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Custom field values</h2>
  <p className="alpha-subtle">Fields your administrators defined for each kind of record. Values are checked against the field type and required flags.</p>
  <label>Record type<select value={type} onChange={e=>setType(e.target.value)}>{TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {error?<p role="alert">{error}</p>:!data?<p>Loading…</p>:!data.definitions.length?<p>No custom fields are defined for {data.label.toLowerCase()} records yet.</p>:
   !data.objects.length?<p>No {data.label.toLowerCase()} records yet.</p>:<>
    <ul>{data.objects.map(o=><li key={o.id}><button type="button" className="alpha-link" onClick={()=>open(o)}>{o.label}</button>
     {Object.keys(o.values).length?" · "+Object.entries(o.values).map(([k,v])=>(data.definitions.find(d=>d.key===k)?.label??k)+": "+String(v)).join(", "):" · no values yet"}</li>)}</ul>
    {editing&&<div className="ws-form"><h3>{editing.label}</h3>
     <fieldset disabled={!data.canEdit}>
      {data.definitions.map(d=><label key={d.key}>{d.label}{d.required?" (required)":""}
       {d.fieldType==="ENUM"?<select value={form[d.key]??""} onChange={e=>setForm({...form,[d.key]:e.target.value})}><option value="">—</option>
        {d.options.map(o=><option key={o} value={o}>{o}</option>)}</select>
       :d.fieldType==="BOOLEAN"?<select value={form[d.key]??""} onChange={e=>setForm({...form,[d.key]:e.target.value})}><option value="">—</option><option value="true">Yes</option><option value="false">No</option></select>
       :<input type={d.fieldType==="NUMBER"?"number":d.fieldType==="DATE"?"date":"text"} value={form[d.key]??""} onChange={e=>setForm({...form,[d.key]:e.target.value})}/>}</label>)}
      <button type="button" onClick={()=>void save()}>Save values</button>
     </fieldset>{!data.canEdit&&<p className="alpha-subtle">You can view these values but not change them.</p>}
    </div>}
   </>}
 </section>;
}
