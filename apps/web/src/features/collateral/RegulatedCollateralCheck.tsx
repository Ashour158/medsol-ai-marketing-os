"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {AUDIENCES,JURISDICTIONS,PRODUCT_TYPES,SECTIONS,cleanSections,compliancePath,guessSelector,outcomeLabel,verdictLabel,type GateView,type Selector} from "../../lib/collateral-compliance";

type Doc={id:string;version:number;brandId:string;title:string;format:string;locale:string;market:string;audience:string;status:string;
 content:{headline:string;body:string;bullets:string[];footer:string;references:string[];sections?:Record<string,string>}};

/** Close-out K8: regulated sections, the E40 rulebook check, and the regulated release decision for one collateral draft. */
export default function RegulatedCollateralCheck({session}:{session:WorkspaceSession}){
 const allowed=can(session,"collateral:view")&&can(session,"compliance:view");
 const edit=can(session,"collateral:edit"),review=can(session,"creative:approve")&&can(session,"claims:review");
 const [docs,setDocs]=useState<Doc[]|null>(null),[id,setId]=useState(""),[sel,setSel]=useState<Selector|null>(null);
 const [sections,setSections]=useState<Record<string,string>>({}),[gate,setGate]=useState<GateView|null>(null);
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[rationale,setRationale]=useState("");
 const load=async()=>{try{setDocs((await apiJson<{documents:Doc[]}>("collateral")).documents);}catch(e){setMsg({ok:false,text:(e as Error).message});setDocs([]);}};
 useEffect(()=>{if(allowed)void load();},[allowed]);
 if(!allowed)return <section className="alpha-card"><h2>Regulated release check</h2><p role="alert">You need collateral:view and compliance:view to run the regulated check.</p></section>;
 if(docs===null)return <section className="alpha-card"><h2>Regulated release check</h2><p>Loading collateral…</p></section>;
 const doc=docs.find(d=>d.id===id);
 const pick=(next:string)=>{setId(next);setGate(null);setMsg(null);const d=docs.find(x=>x.id===next);if(d){setSel(guessSelector(d));setSections({...(d.content.sections??{})});}};
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMsg(null);try{await fn();}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}};
 const check=()=>run(async()=>{if(doc&&sel)setGate(await apiJson<GateView>(compliancePath(doc.id,sel)));});
 const save=()=>run(async()=>{if(!doc)return;
  await apiJson("collateral",{method:"POST",body:{id:doc.id,expectedVersion:doc.version,brandId:doc.brandId,title:doc.title,format:doc.format,locale:doc.locale,market:doc.market,
   audience:doc.audience,content:{headline:doc.content.headline,body:doc.content.body,bullets:doc.content.bullets,footer:doc.content.footer,references:doc.content.references,
    sections:cleanSections(sections)}}});
  setMsg({ok:true,text:"Regulated sections saved. Run the check again."});setGate(null);await load();});
 const decide=(decision:"APPROVED"|"REJECTED")=>run(async()=>{if(!doc||!sel)return;
  await apiJson("collateral/"+encodeURIComponent(doc.id)+"/decide",{method:"POST",body:{expectedVersion:doc.version,decision,rationale,regulatory:sel}});
  setMsg({ok:true,text:decision==="APPROVED"?"Approved for internal release. Nothing is exported or published.":"Rejected and returned to draft."});setGate(null);await load();});
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Regulated release check</h2>
  <p className="alpha-subtle">Runs your approved rulebook (Regulated review) against a collateral draft. It assists the reviewer and never certifies compliance.</p>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {!docs.length?<p>No collateral drafts yet. Create one in the studio above, then check it here.</p>:<div className="ws-form">
   <label>Collateral<select value={id} onChange={e=>pick(e.target.value)}><option value="">Choose a draft…</option>
    {docs.map(d=><option key={d.id} value={d.id}>{d.title} · {d.market} · {d.status.toLowerCase().replace(/_/g," ")}</option>)}</select></label>
   {doc&&sel&&<>
    <label>Market<select value={sel.jurisdiction} onChange={e=>setSel({...sel,jurisdiction:e.target.value})}>{JURISDICTIONS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Product type<select value={sel.productType} onChange={e=>setSel({...sel,productType:e.target.value})}>{PRODUCT_TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Audience<select value={sel.audience} onChange={e=>setSel({...sel,audience:e.target.value})}>{AUDIENCES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <fieldset disabled={!edit||doc.status!=="DRAFT"}><legend>Regulated sections{doc.status!=="DRAFT"?" (editable only while the draft is not in review)":""}</legend>
     {SECTIONS.map(([k,l])=><label key={k}>{l}<textarea rows={2} value={sections[k]??""} onChange={e=>setSections({...sections,[k]:e.target.value})}/></label>)}
     {edit&&doc.status==="DRAFT"&&<button type="button" disabled={busy} onClick={()=>void save()}>Save sections</button>}
    </fieldset>
    <button type="button" disabled={busy} onClick={()=>void check()}>Run regulated check</button>
   </>}
  </div>}
  {gate&&<div style={{marginTop:12}}>
   <p><strong>{verdictLabel(gate.verdict)}</strong>{!gate.regulatedTenant&&" · Your industry settings do not require regulated review; this check is informational."}</p>
   <table className="alpha-table"><thead><tr><th>Check</th><th>Result</th><th>Detail</th></tr></thead><tbody>
    {gate.results.map(r=><tr key={r.id}><td>{r.label}</td><td>{outcomeLabel(r)}</td><td>{r.detail}{r.guidance?<span className="alpha-subtle"> — {r.guidance}</span>:null}</td></tr>)}
   </tbody></table>
   {review&&doc?.status==="IN_REVIEW"&&<div className="ws-form" style={{marginTop:8}}>
    <label>Rationale<textarea rows={2} value={rationale} onChange={e=>setRationale(e.target.value)}/></label>
    <button type="button" disabled={busy||!gate.releasable} title={gate.releasable?"":"Approval is blocked until the checks pass"} onClick={()=>void decide("APPROVED")}>Approve with this rulebook</button>{" "}
    <button type="button" disabled={busy} onClick={()=>void decide("REJECTED")}>Reject</button>
    <p className="alpha-subtle">You cannot decide a draft you created. Approval stays internal: export and publication remain disabled.</p>
   </div>}
  </div>}
 </section>;
}
