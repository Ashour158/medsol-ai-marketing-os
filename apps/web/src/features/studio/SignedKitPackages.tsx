"use client";
import StructuredJson from "../shared/StructuredJson";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {decodeSignedKit} from "../../lib/z7b-runtime";
import {label,split,useX2,val,type Versioned} from "../../lib/x2-events-field";
import type {Draft} from "../../lib/workflow-studio";
import {Feedback,Field,Form,Select} from "../events/X2Fields";

type KitRow=Versioned&{title:string;digest:string;draftId:string|null;sandboxResult:{
 checks:{nodeId:string;status:string}[];
}|null};
type KitList={packages:KitRow[];signerConfigured:boolean;signerKeyId:string|null};
type CompiledKit={manifest:object;digest:string;signaturePayload:string};

export default function SignedKitPackages({session,drafts,reloadDrafts}:{
 session:WorkspaceSession;drafts:Draft[];reloadDrafts:()=>Promise<void>;
}){
 const view=can(session,"workflow:view"),manage=can(session,"workflow:manage");
 const base="studio/kit-packages",state=useX2<KitList>(base,view);
 const [compiled,setCompiled]=useState<CompiledKit|null>(null);
 const [working,setWorking]=useState(false),[error,setError]=useState("");
 if(!view)return null;
 const workflowDrafts=drafts.filter(draft=>draft.kind==="WORKFLOW");
 const busy=working||state.busy;
 async function run(action:()=>Promise<unknown>){
  setWorking(true);
  setError("");
  try{await action();}catch(e){setError(e instanceof Error?e.message:"The package action failed.");}
  finally{setWorking(false);}
 }
 function download(){
  if(!compiled)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(compiled.manifest,null,2)],{type:"application/json"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="blueprint-kit-manifest.json";
  link.click();
  URL.revokeObjectURL(url);
 }
 return <section className="alpha-card">
  <h3>Signed workflow kits</h3>
  <Feedback {...state}/>
  {error&&<p role="alert">{error}</p>}
  {manage&&<>
   <h4>Compile a kit manifest</h4>
   {workflowDrafts.length?<Form busy={busy} button="Compile manifest" onSubmit={form=>void run(async()=>{
    setCompiled(null);
    const draft=workflowDrafts.find(row=>row.id===val(form,"draft"));
    if(!draft)return;
    setCompiled(await apiJson<CompiledKit>(base+"/compile/"+draft.id,{method:"POST",body:{
     expectedVersion:draft.version,kitKeys:split(val(form,"kits")),referenceKeys:split(val(form,"references")),
    }}));
   })}>
    <Select name="draft" title="Saved workflow draft" options={workflowDrafts.map(row=>({id:row.id,name:row.title+" · v"+row.definitionVersion}))}/>
    <Field name="kits" title="Installed kit keys (comma separated)" required={false}/>
    <Field name="references" title="Reviewed knowledge source keys (comma separated)" required={false}/>
   </Form>:<p>Save a workflow draft in Workflow Studio to compile its kit manifest.</p>}
   {compiled&&<div className="ws-form">
    <p>Manifest digest <code>{compiled.digest}</code></p>
    <label>Payload for the trusted Ed25519 signer<textarea readOnly rows={2} value={compiled.signaturePayload}/></label>
    <button type="button" onClick={download}>Download manifest JSON</button>
   </div>}
   <h4>Import a signed kit</h4>
   {state.data?.signerConfigured?<Form busy={busy} button="Verify and import kit" onSubmit={form=>void run(async()=>{
    await state.post(base,decodeSignedKit(val(form,"package")));
   })}>
    <p>Trusted signer <code>{state.data.signerKeyId}</code></p>
    <StructuredJson label="Signed workflow kit" name="package" file/>
   </Form>:state.data&&<p>A trusted kit signer must be configured before importing.</p>}
  </>}
  <h4>Imported kits</h4>
  {state.data?.packages.length===0&&<p className="ui-empty">No signed kits have been imported.</p>}
  {state.data?.packages.map(row=><article key={row.id}>
   <h5>{row.title}</h5>
   <p>{label(row.status)} · <code>{row.digest}</code></p>
   {row.sandboxResult&&<ul>{row.sandboxResult.checks.map(check=><li key={check.nodeId}>{check.nodeId} · {label(check.status)}</li>)}</ul>}
   {manage&&!row.draftId&&<Form key={"sandbox-"+row.version} busy={busy} button="Run isolated sandbox" onSubmit={form=>void state.post(base+"/"+row.id+"/sandbox",{
    expectedVersion:row.version,requestedOutcome:val(form,"outcome"),
   })}>
    <Field name="outcome" title="Sandbox test outcome"/>
   </Form>}
   {manage&&row.status==="SANDBOX_PASSED"&&<Form key={"draft-"+row.version} busy={busy} button="Create workflow draft"
    onSubmit={form=>void run(async()=>{
     await apiJson(base+"/"+row.id+"/draft",{
     method:"POST",body:{expectedVersion:row.version,blueprintId:val(form,"blueprint")},
    });
     await Promise.all([state.reload(),reloadDrafts()]);
    })}>
    <Field name="blueprint" title="New blueprint ID"/>
   </Form>}
  </article>)}
 </section>;
}
