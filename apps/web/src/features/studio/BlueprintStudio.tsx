"use client";
import StructuredJson from "../shared/StructuredJson";
import {useState} from "react";
import SignedKitPackages from "./SignedKitPackages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {diffGraphs,diffIsEmpty,exportPackage,parsePackage,type CompileReport,type Draft,type StudioGraph} from "../../lib/workflow-studio";
import {CompileReportView,Message,StudioLoading,useStudio} from "./StudioParts";
import {usePilotMessages} from "../../lib/pilot-messages";

/** Close-out K9 / S10: blueprint packages — version lineage, diff, export and verified import of workflow and team definitions. */
export default function BlueprintStudio({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const view=can(session,"workflow:view"),manage=can(session,"workflow:manage");
 const studio=useStudio(view);
 const [left,setLeft]=useState(""),[right,setRight]=useState(""),[importText,setImportText]=useState("");
 const [preview,setPreview]=useState<CompileReport|null>(null),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 if(!view)return <section className="alpha-card"><h2>{tr("Blueprint studio")}</h2><p role="alert">{tr("You need workflow:view to open the blueprint studio.")}</p></section>;
 if(!studio.data)return <section className="alpha-card"><h2>{tr("Blueprint studio")}</h2><StudioLoading loading={studio.loading} error={studio.error} retry={studio.reload}/></section>;
 const drafts=studio.data.drafts;
 const byBlueprint=new Map<string,Draft[]>();
 for(const d of drafts)byBlueprint.set(d.blueprintId,[...(byBlueprint.get(d.blueprintId)??[]),d].sort((a,b)=>a.definitionVersion-b.definitionVersion));
 const released=(bp:string,rev:number)=>studio.data!.releases.find(r=>r.blueprintId===bp&&r.revision===rev);
 const a=drafts.find(d=>d.id===left),b=drafts.find(d=>d.id===right);
 const diff=a&&b&&"nodes" in a.graph&&"nodes" in b.graph?diffGraphs(a.graph as StudioGraph,b.graph as StudioGraph):null;
 const download=(d:Draft)=>{const blob=new Blob([exportPackage(d)],{type:"application/json"});const url=URL.createObjectURL(blob);
  const link=document.createElement("a");link.href=url;link.download=d.blueprintId+"-v"+d.definitionVersion+".blueprint.json";link.click();URL.revokeObjectURL(url);};
 async function verify(){
  setMsg(null);setPreview(null);const p=parsePackage(importText);
  if(!p.ok){setMsg({ok:false,text:p.error});return;}
  if(p.value.kind==="TEAM"){setMsg({ok:true,text:"Team package read. Import it to compile it against each member's current release."});return;}
  try{setPreview(await apiJson<CompileReport>("studio/compile",{method:"POST",body:{graph:p.value.graph,stepSettings:p.value.stepSettings}}));}
  catch(e){setMsg({ok:false,text:(e as Error).message});}
 }
 async function importDraft(){
  const p=parsePackage(importText);if(!p.ok){setMsg({ok:false,text:p.error});return;}
  try{await apiJson("studio/drafts",{method:"POST",body:{expectedVersion:0,kind:p.value.kind,blueprintId:p.value.blueprintId,definitionVersion:p.value.definitionVersion,
    title:p.value.title,description:p.value.description,...(p.value.graph?{graph:p.value.graph}:{team:p.value.team}),stepSettings:p.value.stepSettings}});
   setMsg({ok:true,text:"Imported as a new draft. It is not compiled or approved until you compile it here and it goes through release."});setImportText("");setPreview(null);
   await studio.reload();}
  catch(e){setMsg({ok:false,text:(e as Error).message});}
 }
 return <section>
  <h2>{tr("Blueprint studio")}</h2>
  <p className="alpha-subtle">Every workflow and team definition, by version: what was released, what changed, and portable packages. Imports are
   recompiled and never inherit an approval.</p>
  <Message msg={msg}/>
  <div className="alpha-card"><h3>{tr("Definitions and lineage")}</h3>
   {byBlueprint.size?<table className="alpha-table"><thead><tr><th>{tr("Definition")}</th><th>{tr("Kind")}</th><th>{tr("Versions")}</th><th>{tr("Export")}</th></tr></thead><tbody>
    {[...byBlueprint].map(([bp,list])=><tr key={bp}><td>{list[list.length-1]!.title}<div className="alpha-subtle">{bp}</div></td><td>{list[0]!.kind==="TEAM"?tr("Agent team"):tr("Workflow")}</td>
     <td>{list.map(d=>{const r=released(d.kind==="TEAM"?"team-"+bp.replace(/^team-/,""):bp,d.definitionVersion);
      return <div key={d.id}>v{d.definitionVersion}: {r?"release "+r.status.toLowerCase():d.status==="COMPILED"?tr("compiled, not released"):tr("draft")} {d.compiledDigest?<code> {d.compiledDigest.slice(7,19)}…</code>:null}</div>;})}</td>
     <td>{list.map(d=><button key={d.id} type="button" onClick={()=>download(d)}>v{d.definitionVersion}</button>)}</td></tr>)}
   </tbody></table>:<p className="ui-empty">{tr("No definitions yet. Design one in the workflow studio or the agent teams section.")}</p>}
  </div>
  <div className="alpha-card ws-form"><h3>{tr("Compare versions")}</h3>
   <label>{tr("From")}<select value={left} onChange={e=>setLeft(e.target.value)}><option value="">{tr("Choose…")}</option>{drafts.filter(d=>d.kind==="WORKFLOW"||d.compiledDigest).map(d=>
    <option key={d.id} value={d.id}>{d.blueprintId} v{d.definitionVersion}</option>)}</select></label>
   <label>{tr("To")}<select value={right} onChange={e=>setRight(e.target.value)}><option value="">{tr("Choose…")}</option>{drafts.filter(d=>d.kind==="WORKFLOW"||d.compiledDigest).map(d=>
    <option key={d.id} value={d.id}>{d.blueprintId} v{d.definitionVersion}</option>)}</select></label>
   {a&&b&&!diff&&<p>{tr("One of these has not been compiled yet, so it has no graph to compare.")}</p>}
   {diff&&(diffIsEmpty(diff)?<p className="ui-empty">{tr("No structural difference.")}</p>:<ul>
    {diff.addedNodes.length>0&&<li>{tr("Added steps: ")} {diff.addedNodes.join(", ")}</li>}
    {diff.removedNodes.length>0&&<li>{tr("Removed steps: ")} {diff.removedNodes.join(", ")}</li>}
    {diff.changedNodes.length>0&&<li>{tr("Changed steps: ")} {diff.changedNodes.join(", ")}</li>}
    {diff.addedEdges.length>0&&<li>{tr("New connections: ")} {diff.addedEdges.join("; ")}</li>}
    {diff.removedEdges.length>0&&<li>{tr("Removed connections: ")} {diff.removedEdges.join("; ")}</li>}</ul>)}
  </div>
  {manage&&<div className="alpha-card ws-form"><h3>{tr("Import a package")}</h3>
   <StructuredJson label={tr("Blueprint package")} value={importText} onChange={setImportText} file/>
   <button type="button" onClick={()=>void verify()}>{tr("Check package")}</button>{" "}<button type="button" disabled={!importText.trim()} onClick={()=>void importDraft()}>{tr("Import as draft")}</button>
   {preview&&<CompileReportView report={preview}/>}
  </div>}
  <SignedKitPackages session={session} drafts={drafts} reloadDrafts={studio.reload}/>
 </section>;
}
