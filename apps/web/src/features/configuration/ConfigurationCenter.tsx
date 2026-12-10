"use client";
import {SETTINGS_SCHEMA,type SettingDefinition} from "@medsol/contracts";
import StructuredJson from "../shared/StructuredJson";
import RecordSummary from "../shared/RecordSummary";
import {readJsonValue,recordValue,type FormSchema,type JsonValue} from "../../lib/structured-form";
import {useState} from "react";
// Close-out Z5b
import {releaseServiceInputs} from '../../lib/config-reporting';
import {optionalFieldRule} from "../../lib/custom-field-rule";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,split,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
type Kit={id:string;name:string;kind:string;version:number;suggestedKpis:string[];suggestedRequestTypes:string[]};
type FieldDef={
 id:string;objectType:string;key:string;label:string;fieldType:string;required:boolean;options:string[];requiredWhen?:unknown;
 version:number;sectionLabel?:string;position?:number;
};
type Pack={id:string;title:string;status:string;version:number;changes:{baseVersion:number;before:Record<string,unknown>;patch:Record<string,unknown>}};
const objects=["CAMPAIGN","TASK","EVENT","ASSET","LEAD","ENGAGEMENT"] as const;
const keys=["sku","email","vendorCode","priceCode"] as const;
const options=(items:readonly string[])=>items.map(id=>({id,name:label(id)}));
type ReleaseService={id:string;name:string;version:number;enabled:boolean};
type Data={kits:Kit[];fields:FieldDef[];packages:Pack[];services:ReleaseService[];subscription:{activeSeats:number;modelBudgetMicros:string|null;spentMicros:string|null;entitlementConfigured:boolean}};
export default function ConfigurationCenter({session}:{session:WorkspaceSession}){const allowed=can(session,"config:view"),manage=can(session,"config:manage"),x=useX2<Data>("admin/kits",allowed),[preview,setPreview]=useState<unknown>(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[editing,setEditing]=useState<string|null>(null);
 const [object,setObject]=useState("CAMPAIGN"),[dedupeKey,setDedupeKey]=useState<(typeof keys)[number]>("sku");
 if(!allowed)return <section><h2>Configuration center</h2><p role="alert">You need config:view.</p></section>;const d=x.data,field=d?.fields.find(f=>f.id===editing);const post=(p:string,v:unknown)=>void x.post(p,v);
 async function check(path:string,body:()=>unknown){setErr("");setBusy(true);try{setPreview(await apiJson(path,{method:"POST",body:body()}));}catch(e){setErr(e instanceof Error?e.message:"Preview failed");}finally{setBusy(false);}}
 return <section><h2>Configuration and application management</h2><p>Review proposals without changing policy. Use the existing Settings, Users, Roles, Approvals and Audit tabs for authoritative administration.</p><Feedback {...x}/>{d&&<>
 <div className="alpha-card"><h3>Management kits</h3><p>{d.kits.length} functional and industry starter kits. Dry-run only; nothing installs automatically.</p><Form busy={busy} button="Preview kit changes" onSubmit={f=>void check("admin/kits/preview",()=>({kitId:val(f,"kit")}))}><Select name="kit" title="Kit" options={d.kits.map(k=>({id:k.id,name:k.name+" — "+label(k.kind)}))}/></Form></div>
 <div className="alpha-card">
  <h3>Custom fields and form validation</h3>
  {manage&&<Form
   key={editing??"new"}
   busy={x.busy}
   button={field?"Update field definition":"Add field definition"}
   onSubmit={form=>{
    setErr("");
    try{
     post("admin/fields",{
      ...(field?{id:field.id}:{}),
      expectedVersion:field?.version??0,
      definition:{
       objectType:val(form,"object"),key:val(form,"key"),label:val(form,"label"),fieldType:val(form,"type"),
       required:form.has("required"),options:split(val(form,"options")),
       requiredWhen:optionalFieldRule(val(form,"requiredWhen")),
       sectionLabel:val(form,"section"),position:num(form,"position"),
      },
     });
    }catch(error){
     setErr(error instanceof Error?error.message:"Invalid conditional rule");
    }
   }}
  >
   <Select name="object" title="Object type" options={["CAMPAIGN","TASK","EVENT","ASSET","LEAD","ENGAGEMENT"]} value={field?.objectType??""}/>
   <Field name="key" title="Field key (lowercase identifier)" value={field?.key??""}/>
   <Field name="label" title="Label" value={field?.label??""}/>
   <Field name="section" title="Section heading" value={field?.sectionLabel??"Additional details"}/>
   <Field name="position" title="Position on the owner form" type="number" min={0} value={field?.position??100}/>
   <Select name="type" title="Value type" options={["TEXT","NUMBER","DATE","ENUM","BOOLEAN"]} value={field?.fieldType??""}/>
   <label><input type="checkbox" name="required" defaultChecked={field?.required??false}/> Required</label>
   <Field name="options" title="Enum options, comma separated" value={field?.options.join(", ")??""} required={false}/>
   <ConditionalRule key={field?.id??"new"} current={field?.requiredWhen}
    fields={d.fields.filter(row=>!field||row.objectType===field.objectType)}/>

  </Form>}
 {field&&<button onClick={()=>setEditing(null)}>New field</button>}{!d.fields.length&&<p className="ui-empty">No custom fields defined yet.</p>}{d.fields.map(f=><p key={f.id}>{label(f.objectType)} · {f.label} · {label(f.fieldType)} · {f.required?"required":"optional"} · Version {f.version} {manage&&<button onClick={()=>setEditing(f.id)}>Edit</button>}</p>)}
 <Form busy={busy} button="Validate form values" onSubmit={f=>void check("admin/forms/preview",()=>({
  objectType:object,values:JSON.parse(val(f,"values")),
 }))}>
  <label>Object type<select value={object} onChange={event=>setObject(event.target.value)}>
   {options(objects).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
  </select></label>
  <StructuredJson key={object} name="values" label="Preview values" initial={{}} schema={{
   fields:Object.fromEntries(d.fields.filter(row=>row.objectType===object).map(row=>[row.key,{
    label:row.label,...(row.fieldType==="NUMBER"?{type:"number"}:row.fieldType==="BOOLEAN"?{type:"boolean"}:row.fieldType==="DATE"?{type:"date"}:{}),
    ...(row.options.length?{options:options(row.options)}:{}),
   } satisfies FormSchema])),
  }}/>
 </Form></div>
 <div className="alpha-card"><h3>Configuration release proposals</h3>
 {manage&&<Form busy={busy} button="Prepare change package" onSubmit={f=>void(async()=>{
  setErr("");
  try{
   const services=releaseServiceInputs(d.services??[],f);
   await x.post("admin/releases",{
    title:val(f,"title"),patch:JSON.parse(val(f,"patch")),...(services.length?{serviceChanges:services}:{}),
   });
  }catch(e){setErr(e instanceof Error?e.message:"Invalid change package");}
 })()}>
  <Field name="title" title="Change package name"/>
  <SettingPatch session={session}/>
  {!!d.services?.length&&<>
   <Select name="canary" title="Canary service (optional)" optional options={d.services.map(service=>({
    id:service.id,name:(service.enabled?"Disable ":"Enable ")+service.name,
   }))}/>
   <label>Additional services to change on promotion
    <select name="remaining" multiple>{d.services.map(service=><option key={service.id} value={service.id}>
     {(service.enabled?"Disable ":"Enable ")+service.name}
    </option>)}</select>
   </label>
  </>}
 </Form>}
 {!d.packages.length&&<p className="ui-empty">No configuration proposals.</p>}
 {d.packages.map(p=><article key={p.id}>
  <h4>{p.title}</h4><p>{label(p.status)} · Base settings version {p.changes.baseVersion}</p>
  <RecordSummary value={p.changes.patch}/>
  {manage&&<Review row={p} path={"admin/releases/"+p.id} post={post} busy={x.busy}/>}
 </article>)}
 </div>
 {manage&&<div className="alpha-card"><h3>Master data validation</h3>
  <Form busy={busy} button="Preview import validation" onSubmit={f=>void check("admin/imports/preview",()=>({
   key:dedupeKey,rows:JSON.parse(val(f,"rows")),
  }))}>
   <label>Match records by<select value={dedupeKey} onChange={event=>setDedupeKey(event.target.value as typeof dedupeKey)}>
    {options(keys).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>
   <StructuredJson key={dedupeKey} name="rows" label="Records to check" initial={[]} schema={{item:{
    label:"Record",sample:{[dedupeKey]:""},fields:{[dedupeKey]:{label:label(dedupeKey)}},
   }}}/>
  </Form>
  <p>Validation leaves master data and consent records unchanged.</p>
 </div>}
 <div className="alpha-card"><h3>Subscription usage</h3><p>Active seats: {d.subscription.activeSeats} · AI budget: {d.subscription.modelBudgetMicros??"Not configured"} micro-units · AI spend: {d.subscription.spentMicros??"Not available"}</p><p>Manage seats and offboarding in Settings.</p></div>
 {err&&<p role="alert">{err}</p>}{preview!==null&&<div className="alpha-card"><h3>Validation result</h3><RecordSummary value={preview}/></div>}</>}</section>;
}

function ConditionalRule({current,fields}:{current:unknown;fields:FieldDef[]}){
 const [enabled,setEnabled]=useState(!!current);
 const choices=fields.map(field=>({id:field.key,name:field.label}));
 const fallback:JsonValue={op:"eq",left:{field:choices[0]?.id??""},right:{literal:""}};
 return <>
  <label><input type="checkbox" checked={enabled} onChange={event=>setEnabled(event.target.checked)}/> Conditional requirement</label>
  {enabled&&<StructuredJson label="Required when" name="requiredWhen"
   initial={current as JsonValue??fallback} schema={{fields:{
    op:{label:"Condition",options:[{id:"eq",name:"Equals"},{id:"ne",name:"Does not equal"},{id:"lt",name:"Is less than"},
     {id:"lte",name:"Is at most"},{id:"gt",name:"Is greater than"},{id:"gte",name:"Is at least"}]},
    left:{label:"Compare a field",fields:{field:{label:"Field",options:choices}}},
    right:{label:"Compare with a value",fields:{literal:{label:"Value"}}},
   }}}/>}
 </>;
}

function settingField(definition:SettingDefinition):FormSchema{
 const option=definition.options?{options:options(definition.options)}:{};
 const type=definition.type==="integer"?"number":definition.type==="boolean"?"boolean":"text";
 return definition.type.endsWith("[]")?{label:definition.label,item:{sample:""}}:{label:definition.label,type,...option};
}

function SettingPatch({session}:{session:WorkspaceSession}){
 const [next,setNext]=useState(""),[value,setValue]=useState("{}");
 const definitions=SETTINGS_SCHEMA.filter(row=>row.scope==="ORGANIZATION"&&can(session,row.editPermission));
 const current=recordValue(readJsonValue(value,{}));
 return <fieldset className="ui-fieldset"><legend>Organization changes</legend>
  <label>Setting<select value={next} onChange={event=>setNext(event.target.value)}>
   <option value="">Choose a setting</option>
   {definitions.filter(row=>!Object.hasOwn(current,row.key)).map(row=><option key={row.key} value={row.key}>{row.label}</option>)}
  </select></label>
  <button type="button" className="ui-btn" disabled={!next} onClick={()=>{
   const definition=definitions.find(row=>row.key===next);
   if(definition)setValue(JSON.stringify({...current,[next]:definition.default}));
   setNext("");
  }}>Add setting</button>
  {Object.keys(current).map(key=><button key={key} type="button" className="ui-btn" onClick={()=>{
   setValue(JSON.stringify(Object.fromEntries(Object.entries(current).filter(([item])=>item!==key))));
  }}>Remove {definitions.find(row=>row.key===key)?.label??key}</button>)}
  <StructuredJson name="patch" label="Review settings" initial={{}} value={value} onChange={setValue}
   schema={{fields:Object.fromEntries(definitions.filter(row=>Object.hasOwn(current,row.key)).map(row=>[row.key,settingField(row)]))}}/>
 </fieldset>;
}
