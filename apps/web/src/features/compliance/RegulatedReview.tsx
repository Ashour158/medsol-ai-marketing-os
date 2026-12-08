"use client";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {MaterialReviewRound,RegulatorSubmissions} from "./MlrRounds";
import {AUDIENCE_LABELS,JURISDICTION_LABELS,OUTCOME_STYLE,PRODUCT_TYPE_LABELS,VERDICT_LABEL,friendlyError,label,statusLabel} from "../../lib/k6";

/** E40 / WF45: regulated review. Software flags and routes; a named human reviewer signs off. Never "compliant". */
type Check={id:string;label:string;severity:string;outcome:string;detail:string;guidance:string};
type Checks={results:Check[];verdict:string;blockers:number;needsHuman:number};
type Material={id:string;title:string;jurisdiction:string;productType:string;audience:string;status:string;version:number;approvalCode:string|null;
 expiresAt:string|null;reviewDueAt:string|null;withdrawnReason:string|null;checks:Checks;content:Content;createdBy:string};
type Content={headline:string;body:string;claims:{text:string;claimRefId:string|null}[];sections:Record<string,string>};
type Ref={id:string;claimText:string;referenceType:string;citation:string;validUntil:string|null;status:string;expired:boolean};
type Rulebook={id:string;scopeKey:string;version:number;status:string;name:string;validatedBy:string;checks:number};
type RulebookVersion={status:string;version:number;content:{name:string;validatedBy:string;checks:{id:string;label:string;severity:string}[]}};
type RulebookDetail={approved:RulebookVersion|null;working:RulebookVersion|null};
type Starter={name:string;jurisdiction:string;productType:string;audience:string;scopeKey:string;sourceNotes:string};
const SECTIONS:[string,string][]=[["indication","Indication / intended purpose"],["safetyInformation","Safety information"],["prescribingInformationRef","Prescribing information reference"],
 ["adverseEventReporting","Side-effect reporting statement"],["references","References"],["audienceStatement","Audience statement"],["disclaimer","Disclaimer"]];
const NEW={title:"",jurisdiction:"US",productType:"RX_DRUG",audience:"PROFESSIONAL",content:{headline:"",body:"",claims:[],sections:{}} as Content};

export default function RegulatedReview({session}:{session:WorkspaceSession}){
 const {confirm,askReason}=useConfirmDialog();
 const [materials,setMaterials]=useState<Material[]|null>(null),[refs,setRefs]=useState<Ref[]>([]),[rulebooks,setRulebooks]=useState<Rulebook[]>([]);
 const [starters,setStarters]=useState<Starter[]>([]),[edit,setEdit]=useState<typeof NEW&{id?:string;version?:number}>(NEW),[tab,setTab]=useState<"materials"|"references"|"rulebooks"|"submissions">("materials");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [newRef,setNewRef]=useState({claimText:"",referenceType:"STUDY",citation:"",validUntil:""});
 const [adopt,setAdopt]=useState({scopeKey:"",validatedBy:""});
 const load=useCallback(async()=>{setError("");
  try{const [m,r,rb,st]=await Promise.all([apiJson<{materials:Material[]}>("compliance/materials"),apiJson<{references:Ref[]}>("compliance/claims"),
   apiJson<{rulebooks:Rulebook[]}>("compliance/rulebooks"),apiJson<{templates:Starter[]}>("compliance/rulebooks/starters")]);
   setMaterials(m.materials);setRefs(r.references);setRulebooks(rb.rulebooks);setStarters(st.templates);}catch(e){setError(friendlyError(e));setMaterials([]);}},[]);
 useEffect(()=>{void load();},[load]);
 async function act(fn:()=>Promise<unknown>,ok:string){setBusy(true);setError("");setMessage("");try{await fn();setMessage(ok);await load();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 const saveMaterial=()=>act(()=>apiJson("compliance/materials",{method:"POST",body:{...(edit.id?{id:edit.id,expectedVersion:edit.version}:{}),title:edit.title,
  jurisdiction:edit.jurisdiction,productType:edit.productType,audience:edit.audience,content:edit.content}}),"Saved and checked.");
 const [preview,setPreview]=useState<Checks|null>(null),[rulebookDetail,setRulebookDetail]=useState<RulebookDetail|null>(null);
 const c=edit.content,setC=(p:Partial<Content>)=>setEdit({...edit,content:{...c,...p}});
 useEffect(()=>{setPreview(null);},[edit]);
 async function runPreview(){
  setBusy(true);setPreview(null);setError("");
  try{
   setPreview(await apiJson<Checks>("compliance/check",{method:"POST",body:{
    jurisdiction:edit.jurisdiction,productType:edit.productType,audience:edit.audience,content:c,
   }}));
  }catch(e){setError(friendlyError(e));}finally{setBusy(false);}
 }
 async function loadRulebook(scopeKey:string){
  setBusy(true);setRulebookDetail(null);setError("");
  try{setRulebookDetail(await apiJson<RulebookDetail>("compliance/rulebook?scope="+encodeURIComponent(scopeKey)));}
  catch(e){setError(friendlyError(e));}finally{setBusy(false);}
 }
 const canManage=can(session,"compliance:manage"),canReview=can(session,"claims:review");
 if(!materials&&!error)return <section className="alpha-card"><p role="status">Loading regulated review…</p></section>;
 return <div className="ws-form">
  <section><h2>Regulated review</h2>
   <p className="alpha-subtle">Checks run against your organization's approved rulebooks. Passing them means "ready for a human reviewer", never "compliant": sign-off stays with your named regulatory or medical reviewer.</p>
   <nav aria-label="Regulated review sections">{(["materials","references","rulebooks","submissions"] as const).map(t=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>setTab(t)}>
    {t==="materials"?"Materials":t==="references"?"Claim references":t==="rulebooks"?"Rulebooks":"Regulator submissions"}</button>)}</nav>
   {error&&<p role="alert" aria-live="assertive" style={{color:"var(--danger)"}}>{error}</p>}{message&&<p role="status" aria-live="polite">{message}</p>}
  </section>
  {tab==="materials"&&<>
   <section><h3>{edit.id?"Revise material":"New material"}</h3>
    <label>Title<input value={edit.title} onChange={e=>setEdit({...edit,title:e.target.value})}/></label>
    <label>Market<select value={edit.jurisdiction} onChange={e=>setEdit({...edit,jurisdiction:e.target.value})}>{Object.entries(JURISDICTION_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Product type<select value={edit.productType} onChange={e=>setEdit({...edit,productType:e.target.value})}>{Object.entries(PRODUCT_TYPE_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Audience<select value={edit.audience} onChange={e=>setEdit({...edit,audience:e.target.value})}>{["PROFESSIONAL","PATIENT_CONSUMER","DISTRIBUTOR","TENDER","INTERNAL","GENERAL"].map(k=><option key={k} value={k}>{label(AUDIENCE_LABELS,k)}</option>)}</select></label>
    <label style={{minWidth:"min(100%,520px)"}}>Headline<input value={c.headline} onChange={e=>setC({headline:e.target.value})}/></label>
    <label style={{minWidth:"min(100%,520px)"}}>Body<textarea rows={4} value={c.body} onChange={e=>setC({body:e.target.value})}/></label>
    <h4>Claims</h4>
    {c.claims.map((cl,i)=><div key={i}><label style={{minWidth:"min(100%,360px)"}}>Claim<input value={cl.text} onChange={e=>setC({claims:c.claims.map((x,j)=>j===i?{...x,text:e.target.value}:x)})}/></label>
     <label>Reference<select value={cl.claimRefId??""} onChange={e=>setC({claims:c.claims.map((x,j)=>j===i?{...x,claimRefId:e.target.value||null}:x)})}>
      <option value="">No reference</option>{refs.filter(r=>r.status==="ACTIVE"&&!r.expired).map(r=><option key={r.id} value={r.id}>{r.claimText.slice(0,60)} — {r.citation.slice(0,40)}</option>)}</select></label>
     <button type="button" onClick={()=>setC({claims:c.claims.filter((_,j)=>j!==i)})}>Remove</button></div>)}
    <button type="button" onClick={()=>setC({claims:[...c.claims,{text:"",claimRefId:null}]})}>Add claim</button>
    <h4>Required sections</h4>
    {SECTIONS.map(([k,v])=><label key={k} style={{minWidth:"min(100%,360px)"}}>{v}<textarea rows={2} value={c.sections[k]??""} onChange={e=>setC({sections:{...c.sections,[k]:e.target.value}})}/></label>)}
    <div className="ui-actions"><button type="button" className="ui-btn" disabled={busy||!c.headline.trim()||!c.body.trim()} onClick={()=>void runPreview()}>Check draft without saving</button>
     <button type="button" disabled={busy||!edit.title.trim()} onClick={()=>void saveMaterial()}>Save and run checks</button>
     {edit.id&&<button type="button" onClick={()=>setEdit(NEW)}>New material</button>}</div>
    {preview&&<div className="ui-card" role="status"><h4>Draft check results</h4>
     <p>{VERDICT_LABEL[preview.verdict]??statusLabel(preview.verdict)}</p>
     <ul>{preview.results.map(result=><li key={result.id}>{result.label} · {statusLabel(result.outcome)}
      {result.outcome!=="PASS"&&<> · {result.detail} {result.guidance}</>}</li>)}</ul></div>}
   </section>
   <section><h3>Materials</h3>
    {!materials?.length?<p>No regulated materials yet. Create one above; checks run automatically when you save.</p>:
    materials.map(m=><article key={m.id} className="alpha-card" style={{marginBottom:12}}>
     <h4 style={{margin:0}}>{m.title} <span className="alpha-pill">{statusLabel(m.status)}</span>{m.approvalCode&&<span className="alpha-pill" style={{marginLeft:6}}>Code {m.approvalCode}</span>}</h4>
     <p className="alpha-subtle">{label(JURISDICTION_LABELS,m.jurisdiction)} · {label(PRODUCT_TYPE_LABELS,m.productType)} · {label(AUDIENCE_LABELS,m.audience)}
      {m.expiresAt?" · Expires "+m.expiresAt.slice(0,10):""}{m.reviewDueAt?" · Re-review "+m.reviewDueAt.slice(0,10):""}</p>
     {m.withdrawnReason&&<p className="alpha-notice">{m.withdrawnReason}</p>}
     <p><strong>{VERDICT_LABEL[m.checks.verdict]??m.checks.verdict}</strong></p>
     <ul style={{listStyle:"none",padding:0}}>{m.checks.results.map(r=>{const s=OUTCOME_STYLE[r.outcome]??OUTCOME_STYLE.FAIL!;return <li key={r.id} style={{margin:"4px 0"}}>
      <span style={{background:s.bg,color:s.fg,borderRadius:6,padding:"1px 8px",fontSize:".75rem",fontWeight:700,marginRight:8}}>{s.text}</span>{r.label}
      {r.outcome!=="PASS"&&<span className="alpha-subtle"> — {r.detail}{r.guidance?" · "+r.guidance:""}</span>}</li>;})}</ul>
     <div>
      {["DRAFT","CHECKS_FAILED","READY_FOR_REVIEW","REJECTED","REVIEW_REQUIRED","APPROVED","EXPIRED"].includes(m.status)&&<button type="button" onClick={()=>setEdit({id:m.id,version:m.version,title:m.title,jurisdiction:m.jurisdiction,productType:m.productType,audience:m.audience,content:m.content})}>Revise</button>}
      {m.status==="READY_FOR_REVIEW"&&<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("compliance/materials/"+m.id+"/submit",{method:"POST"}),"Sent to the claims reviewer.")}>Submit for review</button>}
      {m.status==="IN_REVIEW"&&canReview&&(m.createdBy===session.userId?<span className="alpha-subtle"> Another reviewer must decide your material.</span>:<>
       <button type="button" disabled={busy} onClick={async()=>{if(await confirm("Confirm you completed every \"reviewer must check\" item and approve this exact version?"))void act(()=>apiJson("compliance/materials/"+m.id+"/decide",{method:"POST",body:{decision:"APPROVED",humanChecksConfirmed:true}}),"Approved with a code and expiry.");}}>Approve</button>
       <button type="button" disabled={busy} onClick={async()=>{const r=await askReason("Reason for rejecting");if(r)void act(()=>apiJson("compliance/materials/"+m.id+"/decide",{method:"POST",body:{decision:"REJECTED",rationale:r}}),"Rejected.");}}>Reject</button></>)}
      {canManage&&m.status!=="WITHDRAWN"&&<button type="button" disabled={busy} onClick={async()=>{const r=await askReason("Reason for withdrawal");if(r)void act(()=>apiJson("compliance/materials/"+m.id+"/withdraw",{method:"POST",body:{reason:r}}),"Withdrawn.");}}>Withdraw</button>}
     </div>
     {m.status!=="DRAFT"&&<MaterialReviewRound session={session} materialId={m.id} status={m.status} authorId={m.createdBy} onChanged={()=>void load()}/>}
    </article>)}
    {canManage&&<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("compliance/sweep",{method:"POST"}),"Expiry check complete.")}>Run expiry check</button>}
   </section>
  </>}
  {tab==="references"&&<section><h3>Claim references</h3>
   <p className="alpha-subtle">Every claim must link to an approved source. Retiring a reference re-opens the materials that use it.</p>
   {canManage&&<div>
    <label style={{minWidth:"min(100%,360px)"}}>Claim<input value={newRef.claimText} onChange={e=>setNewRef({...newRef,claimText:e.target.value})}/></label>
    <label>Type<select value={newRef.referenceType} onChange={e=>setNewRef({...newRef,referenceType:e.target.value})}>{["LABEL","STUDY","APPROVED_CLAIM","GUIDELINE","OTHER"].map(t=><option key={t} value={t}>{statusLabel(t)}</option>)}</select></label>
    <label style={{minWidth:"min(100%,360px)"}}>Citation<input value={newRef.citation} onChange={e=>setNewRef({...newRef,citation:e.target.value})}/></label>
    <label>Valid until<input type="date" value={newRef.validUntil} onChange={e=>setNewRef({...newRef,validUntil:e.target.value})}/></label>
    <button type="button" disabled={busy||!newRef.claimText||!newRef.citation} onClick={()=>void act(()=>apiJson("compliance/claims",{method:"POST",body:{...newRef,validUntil:newRef.validUntil||undefined}}),"Reference added.").then(()=>setNewRef({claimText:"",referenceType:"STUDY",citation:"",validUntil:""}))}>Add reference</button></div>}
   {!refs.length?<p>No claim references yet.</p>:<table><thead><tr><th scope="col">Claim</th><th scope="col">Source</th><th scope="col">Valid until</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
    <tbody>{refs.map(r=><tr key={r.id}><td>{r.claimText}</td><td>{statusLabel(r.referenceType)}: {r.citation}</td><td>{r.validUntil?.slice(0,10)??"No end date"}</td>
     <td>{r.expired?"Expired":statusLabel(r.status)}</td><td>{canManage&&r.status==="ACTIVE"&&<button type="button" onClick={async()=>{const why=await askReason("Why retire this reference?");
      if(why)void act(()=>apiJson("compliance/claims/"+r.id+"/retire",{method:"POST",body:{reason:why}}),"Retired; dependent materials re-opened.");}}>Retire</button>}</td></tr>)}</tbody></table>}
  </section>}
  {tab==="submissions"&&<RegulatorSubmissions session={session} materials={materials??[]}/>}
  {tab==="rulebooks"&&<section><h3>Rulebooks</h3>
   <p className="alpha-subtle">Start from a template, have a qualified reviewer adapt and name themselves as validator, then a second person approves. Templates are never used for checks on their own.</p>
   {!rulebooks.length?<p>No rulebooks adopted yet.</p>:<ul>{rulebooks.map(r=><li key={r.id}><strong>{r.name}</strong> — v{r.version}, {statusLabel(r.status).toLowerCase()}, {r.checks} checks{r.validatedBy?", validated by "+r.validatedBy:""}
    <button type="button" className="ui-btn" disabled={busy} onClick={()=>void loadRulebook(r.scopeKey)}>View scope versions</button>
    {r.status==="DRAFT"&&canManage&&<button type="button" onClick={()=>void act(()=>apiJson("compliance/rulebooks/"+r.id+"/submit",{method:"POST"}),"Sent for approval.")}>Submit</button>}
    {r.status==="IN_REVIEW"&&canReview&&<button type="button" onClick={()=>void act(()=>apiJson("compliance/rulebooks/"+r.id+"/decide",{method:"POST",body:{decision:"APPROVED"}}),"Rulebook approved.")}>Approve</button>}</li>)}</ul>}
   {rulebookDetail&&<div className="ui-card"><h4>Rulebook versions</h4>
    <p>{rulebookDetail.approved?"Approved rules apply to checks.":"No approved rulebook for this scope."}</p>
    {[rulebookDetail.approved,rulebookDetail.working].flatMap(version=>version?[version]:[]).map(version=><article key={version.version}>
     <h5>{version.content.name} · {statusLabel(version.status)} · v{version.version}</h5>
     <p>{version.content.validatedBy}</p>
     <ul>{version.content.checks.map(check=><li key={check.id}>{check.label} · {statusLabel(check.severity)}</li>)}</ul>
    </article>)}</div>}
   {canManage&&<div><h4>Adopt a starter template</h4>
    <label>Template<select value={adopt.scopeKey} onChange={e=>setAdopt({...adopt,scopeKey:e.target.value})}><option value="">Choose…</option>{starters.map(s=><option key={s.scopeKey} value={s.scopeKey}>{s.name}</option>)}</select></label>
    <label>Validated by (name and role)<input value={adopt.validatedBy} onChange={e=>setAdopt({...adopt,validatedBy:e.target.value})}/></label>
    {adopt.scopeKey&&<p className="alpha-subtle">{starters.find(s=>s.scopeKey===adopt.scopeKey)?.sourceNotes}</p>}
    <button type="button" disabled={busy||!adopt.scopeKey} onClick={()=>{const s=starters.find(x=>x.scopeKey===adopt.scopeKey)!;const {scopeKey:_k,...rulebook}=s as Starter&Record<string,unknown>;
     const current=rulebooks.filter(r=>r.scopeKey===s.scopeKey).reduce((m,r)=>Math.max(m,r.version),0);
     void act(()=>apiJson("compliance/rulebooks",{method:"POST",body:{rulebook:{...rulebook,validatedBy:adopt.validatedBy},expectedVersion:current}}),"Draft rulebook created.");}}>Create draft from template</button></div>}
  </section>}
 </div>;
}
