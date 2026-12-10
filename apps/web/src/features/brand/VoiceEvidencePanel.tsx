"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import RecordSummary from "../shared/RecordSummary";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Review,Select} from "../events/X2Fields";
import {downloadText} from "../../lib/y5-intelligence";
type Example={id:string;version:number;status:string;draftVersion:number;createdBy:string;beforeContent:unknown;afterContent:unknown};
type Export={voice:{version:number;scopeKey:string}|null;export:{html:string;markdown:string}|null};
export default function VoiceEvidencePanel({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const allowed=can(session,"brand:view"),manage=can(session,"brand:manage");
 const brands=useWorkspaceOptions("brand-voice/guidelines",allowed,"brands");
 const w=useX2<{examples:Example[]}>("brand-voice/examples",manage);
 const [data,setData]=useState<Export|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 if(!allowed)return <p role="alert">{tr("You don't have access to brand voice. Ask your administrator for brand viewing access.")}</p>;
 async function load(f:FormData){
  setBusy(true);
  setError("");
  try{const id=val(f,"brand");setData(await apiJson<Export>("brand-voice/guidelines"+(id?"/"+encodeURIComponent(id):"")));}
  catch(e){setError(e instanceof Error?e.message:"Export failed");}
  finally{setBusy(false);}
 }
 return <section className="alpha-card"><h3>{tr("Approved guidelines and reviewed examples")}</h3>
 <Form busy={busy} button={tr("Load guidelines")} onSubmit={f=>void load(f)}><label>{tr("Brand")}<select name="brand"><option value="">{tr("Organization guidelines")}</option>
  {brands.data?.map(brand=><option key={brand.id} value={brand.id}>{brand.name}</option>)}
 </select></label></Form>
 {brands.error&&<p role="alert">{brands.error}</p>}{error&&<p role="alert">{error}</p>}{data&&!data.export&&<p className="ui-empty">{tr("No approved voice. Approve a voice profile first.")}</p>}
 {data?.export&&<><p>{tr("Approved voice version")} {data.voice?.version}</p>
 <button onClick={()=>downloadText(data.export!.markdown,"brand-guidelines.md","text/markdown")}>{tr("Download Markdown")}</button>
 <button onClick={()=>downloadText(data.export!.html,"brand-guidelines.html","text/html")}>{tr("Download HTML")}</button></>}
 {manage&&<><Feedback {...w}/>{w.data?.examples.length===0&&<p>{tr("Editing an AI-generated draft creates an example for independent review.")}</p>}
 {w.data?.examples.map(e=><article key={e.id}><p>{tr("Draft revision")} {e.draftVersion} · {e.status}</p>
 <div><h4>{tr("Before")}</h4><RecordSummary value={e.beforeContent}/></div><div><h4>{tr("After")}</h4><RecordSummary value={e.afterContent}/></div>
 {e.status==="PENDING"&&e.createdBy===session.userId&&<button onClick={()=>void w.post("brand-voice/examples/"+e.id+"/submit",{expectedVersion:e.version})}>{tr("Submit example")}</button>}
 {e.status==="IN_REVIEW"&&e.createdBy!==session.userId&&<Review path={"brand-voice/examples/"+e.id} row={e} busy={w.busy} post={(p,b)=>void w.post(p,b)}/>}
 {e.status==="APPROVED"&&<Form busy={w.busy} button={tr("Propose glossary term")} onSubmit={f=>void w.post("brand-voice/term-proposal",
 {exampleId:e.id,word:val(f,"word"),kind:val(f,"kind"),expectedVersion:Number(val(f,"version"))})}>
 <Field name="word" title={tr("Term")}/><Select name="kind" title={tr("Term type")} options={["PREFERRED","BANNED"]}/>
 <Field name="version" title={tr("Current voice revision (0 for new brand voice)")} type="number" min={0}/></Form>}</article>)}</>}</section>;
}
