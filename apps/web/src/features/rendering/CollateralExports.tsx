"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {dataUrl,fileSize,renderKindLabel,type Render} from "../../lib/y6-rendering";

type Doc={id:string;title:string;version:number;status:string};

/** Close-out Y6 / E41: export collateral to PDF or PowerPoint; drafts export only as marked proofs. */
export default function CollateralExports({session}:{session:WorkspaceSession}){
 const view=can(session,"collateral:view"),edit=can(session,"collateral:edit");
 const [docs,setDocs]=useState<Doc[]|null>(null),[renders,setRenders]=useState<Render[]>([]),[id,setId]=useState(""),[format,setFormat]=useState("PDF");
 const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[busy,setBusy]=useState(false);
 const load=async()=>{try{setDocs((await apiJson<{documents:Doc[]}>("collateral")).documents);
  setRenders((await apiJson<{renders:Render[]}>("renders")).renders.filter(r=>r.sourceType==="CollateralDocument"));}catch(e){setMsg({ok:false,text:(e as Error).message});setDocs([]);}};
 useEffect(()=>{if(view)void load();},[view]);
 if(!view)return <section className="alpha-card"><h2>Exports</h2><p role="alert">You need collateral:view to see exports.</p></section>;
 const doc=docs?.find(d=>d.id===id),approved=doc?.status==="INTERNAL_REVIEW_ACCEPTED";
 const render=async(proof:boolean)=>{if(!doc)return;setBusy(true);setMsg(null);
  try{await apiJson("collateral/"+encodeURIComponent(doc.id)+"/render",{method:"POST",body:{expectedVersion:doc.version,format,proof}});
   setMsg({ok:true,text:proof?"Proof created.":"Final file created."});await load();}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}};
 const download=async(r:Render)=>{try{const f=await apiJson<{base64:string;mime:string;name:string}>("renders/"+encodeURIComponent(r.id));
  const link=document.createElement("a");link.href=dataUrl(f.mime,f.base64);link.download=f.name;link.click();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 return <section className="ui-card">
  <h2>Exports</h2>
  <p className="alpha-subtle">PDF and PowerPoint files for internal use. Drafts carry a proof watermark and trim marks; only approved collateral exports clean, and
   regulated collateral re-runs its rulebook check first. Nothing is sent to a printer or platform.</p>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {docs===null?<p>Loading…</p>:!docs.length?<p>No collateral yet.</p>:<div className="ws-form">
   <label>Collateral<select value={id} onChange={e=>setId(e.target.value)}><option value="">Choose…</option>
    {docs.map(d=><option key={d.id} value={d.id}>{d.title} · {d.status==="INTERNAL_REVIEW_ACCEPTED"?"approved":d.status.toLowerCase().replace(/_/g," ")}</option>)}</select></label>
   <label>Format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="PDF">PDF (print and digital)</option><option value="PPTX">PowerPoint deck</option></select></label>
   {edit&&doc&&<><button type="button" disabled={busy} onClick={()=>void render(true)}>Create proof</button>{" "}
    <button type="button" disabled={busy||!approved} title={approved?"":"Approve the collateral first"} onClick={()=>void render(false)}>Create final file</button></>}
  </div>}
  {renders.length>0&&<div className="ui-table-wrap"><table className="alpha-table"><thead><tr><th>File</th><th>Type</th><th>Size</th><th><span className="ui-muted">Action</span></th></tr></thead><tbody>
   {renders.map(r=><tr key={r.id}><td>{r.name}{r.proof?<> <span className="ui-badge">Proof</span></>:null}</td><td>{renderKindLabel(r.kind)}</td>
    <td>{fileSize(r.size)}</td><td><button type="button" onClick={()=>void download(r)}>Download</button></td></tr>)}</tbody></table></div>}
 </section>;
}
