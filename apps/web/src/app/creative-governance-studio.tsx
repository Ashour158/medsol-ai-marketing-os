// Blueprint: S04/WF06/WF07
"use client";
import {useEffect,useState} from "react";

// Close-out Z5b
import {apiJson,type WorkspaceSession} from '../lib/workspace-session';
import OwnerRecordFields from '../features/configuration-k10/OwnerRecordFields';
import {usePilotMessages} from "../lib/pilot-messages";
import {canRegisterBrand} from "../lib/brand-registration";
import BrandRegistrar from "../features/brands/BrandRegistrar";

type Identity={userId:string;organizationId:string;email:string;role:string};
type Asset={id:string;brandId:string;title:string;version:number;status:string};
type Revision={id:string;version:number;sourceKind:string;renditionDigest:string;
 rightsExpiresAt:string;rightsReviewedAt:string|null;rightsReviewedBy:string|null;offlineRenditionParentRevisionId?:string|null;offlineRenditionSourceDigest?:string|null;motionDraft?:boolean;motionVideo?:boolean;offlineLayeredSourceDigest?:string|null};
type Detail=Asset&{revisions:Revision[]};
type Decision={approvalId:string;decision:string;scopeCurrent:boolean;
 humanDecisionValid:boolean;externallyExecutable:false};
// Same rules as the API (creative-asset.service.ts), so the form explains a refusal before it happens.
const SOURCE_REF=/^internal:creative-source\/[a-zA-Z0-9:/_-]*$/;
const SHA_DIGEST=/^sha256:[0-9a-f]{64}$/;
const field={padding:"9px 11px",border:"1px solid var(--line-2)",borderRadius:8,width:"100%",
 boxSizing:"border-box" as const,background:"var(--surface)",color:"var(--ink)"};
const button={padding:"10px 13px",border:0,borderRadius:8,background:"var(--brand)",color:"white",
 cursor:"pointer",fontWeight:650 as const};
const group={display:"grid",gap:12,gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))"};
const hidden=(s:string)=>s.trim().length===0;
function iso(tr:(english:string)=>string,v:string):string{
 const date=new Date(v);
 if(!Number.isFinite(date.getTime()))throw new Error(tr("Choose a valid date and time"));
 return date.toISOString();
}
/**
 * Internal DAM metadata/approval review console only. Publishing, media upload,
 * cryptographic content verification and customer authorization are NOT present.
 * All server actions use OIDC session, current tenant and DB policy enforcement.
 */
export default function CreativeGovernanceStudio({identity,managed=false}:{identity:Identity|null;managed?:boolean}){
 const tr=usePilotMessages();
 const [permissions,setPermissions]=useState<Pick<WorkspaceSession,'organizationId'|'userId'|'permissions'>|null>(null);
 useEffect(()=>{
  let active=true;
  setPermissions(null);
  if(identity)void apiJson<NonNullable<typeof permissions>>('me/permissions')
   .then(result=>{if(active)setPermissions(result);}).catch(()=>undefined);
  return ()=>{active=false;};
 },[identity?.organizationId,identity?.userId]);
 const fieldSession=identity&&permissions?.userId===identity.userId&&permissions.organizationId===identity.organizationId
  ?{...identity,permissions:permissions.permissions}:null;
 const [assets,setAssets]=useState<Asset[]>([]);
 const [brands,setBrands]=useState<Array<{id:string;name:string}>>([]);
 const [brandId,setBrandId]=useState("");
 const [title,setTitle]=useState("");
 const [selectedId,setSelectedId]=useState("");
 const [detail,setDetail]=useState<Detail|null>(null);
 const [sourceKind,setSourceKind]=useState("EDITABLE_SOURCE");
 const [sourceRef,setSourceRef]=useState("internal:creative-source/");
 const [digest,setDigest]=useState("sha256:");
 const [rightsExpiry,setRightsExpiry]=useState("");
 const [rightsReason,setRightsReason]=useState("");
 const [comparison,setComparison]=useState<{revisionId:string;parentRevisionId:string;sourceDigest:string;renditionDigest:string;svg:string;png:string}|null>(null);
 const [compared,setCompared]=useState(false);
 const [motionReview,setMotionReview]=useState<{revisionId:string;sourceDigest:string;renditionDigest:string;frames:{digest:string;seconds:number;svgDataUrl:string}[];parentRevisionId?:string;videoDataUrl?:string}|null>(null),[motionCompared,setMotionCompared]=useState(false);
 const [selectedRevision,setSelectedRevision]=useState("");
 const [channel,setChannel]=useState("SOCIAL");
 const [destinationRef,setDestinationRef]=useState("internal:connected-destination/");
 const [audienceRef,setAudienceRef]=useState("internal:audience-snapshot/");
 const [policyVersion,setPolicyVersion]=useState("v1");
 const [scheduledAt,setScheduledAt]=useState("");
 const [approvalExpiry,setApprovalExpiry]=useState("");
 const approvalWindowValid=!!scheduledAt&&!!approvalExpiry&&
  Number.isFinite(Date.parse(scheduledAt))&&Number.isFinite(Date.parse(approvalExpiry))&&
  Date.parse(approvalExpiry)>Date.parse(scheduledAt)+300000;
 const [approvalId,setApprovalId]=useState("");
 const [approval,setApproval]=useState<Decision|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 async function call(path:string,body?:unknown):Promise<any>{
  const response=await fetch("/api/marketing/"+path,{
   method:body===undefined?"GET":"POST",cache:"no-store",
   headers:body===undefined?{}:{"content-type":"application/json"},
   ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  const data:unknown=await response.json();
  if(!response.ok)throw new Error(typeof data==="object"&&data!==null&&"message" in data?
    String(data.message):tr("Request failed (")+response.status+")");
  return data;
 }
 async function load(){
  const list=await call("assets") as Asset[];
  setAssets(list);
  if(identity&&["ADMIN","SUPER_ADMIN"].includes(identity.role.toUpperCase())){
   const bs=await call("tenancy/brands") as Array<{id:string;name:string}>;
   setBrands(bs);
  }
 }
 useEffect(()=>{
  if(!identity){setAssets([]);setBrands([]);setDetail(null);return;}
  void load().catch(e=>setError(e instanceof Error?e.message:tr("Cannot load assets")));
 // Identity change is the tenant boundary; never retain another user's asset data.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[identity?.organizationId,identity?.userId]);
 const run=async(fn:()=>Promise<void>)=>{
  setBusy(true);setError("");setNotice("");
  try{await fn();}catch(e){setError(e instanceof Error?e.message:tr("Operation unavailable"));}
  finally{setBusy(false);}
 };
 const canRead=!!identity;
 const canEdit=!!identity&&["ADMIN","SUPER_ADMIN","CMO","MARKETING_DIRECTOR"].includes(identity.role.toUpperCase());
 const chosen=detail?.revisions.find(x=>x.id===selectedRevision);
 async function loadDetail(id:string){
  const next=await call("assets/"+encodeURIComponent(id)) as Detail;
  setDetail(next);setSelectedId(id);
  setSelectedRevision(next.revisions[0]?.id??"");
 }
 return <details style={{marginTop:20,background:"var(--surface)",borderRadius:14,padding:22,
  border:"1px solid var(--line-2)"}} aria-label={tr("Creative assets and exact approval governance")}>
  <summary style={{cursor:"pointer",fontSize:21,fontWeight:750,color:"var(--brand)"}}>
   {tr("Creative Asset & Approval Studio · R1C")}</summary>
  <p style={{color:"var(--muted)",fontSize:13}}>
   {tr("Metadata-only authoring and independent rights/approval review. No real file upload, editable source verification, social publication, email delivery or external spend.")}</p>
  {!canRead?<p>{tr("Sign in with organization SSO to access tenant-scoped creative records.")}</p>:<>
   <button style={button} disabled={busy} onClick={()=>void run(load)}>{tr("Refresh asset inventory")}</button>
   {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
   {notice&&<p role="status" style={{color:"var(--ok)"}}>{notice}</p>}
   <fieldset style={{marginTop:18,border:"1px solid var(--line-2)",borderRadius:10,padding:16}}>
    <legend style={{fontWeight:700}}>{tr("Create tenant-owned creative record")}</legend>
    {managed&&!brands.length&&<BrandRegistrar canRegister={canRegisterBrand(identity?.role)} onRegistered={load}/>}
    <div style={group}>
     <label>{managed?tr("Brand"):tr("Brand identifier")}
      {brands.length||managed?<select style={field} value={brandId} onChange={e=>setBrandId(e.target.value)}>
       <option value="">{managed&&!brands.length?tr("No authorized brands available"):tr("Select authorized brand")}</option>
       {brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
      </select>:<input style={field} value={brandId} onChange={e=>setBrandId(e.target.value)}
        placeholder={tr("Existing brand ID")} aria-label={tr("Existing tenant brand ID")}/>}
     </label>
     <label>{tr("Asset title")}<input style={field} maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/>
     </label>
    </div>
    <button style={{...button,marginTop:12}} disabled={busy||!canEdit||hidden(brandId)||hidden(title)}
      onClick={()=>void run(async()=>{
       const r=await call("assets",{brandId,title}) as {id:string};
       setNotice(tr("Asset metadata created. Supply a verified internal creative source before any release."));
       await load();await loadDetail(r.id);setTitle("");
      })}>{tr("Create asset")}</button>
   </fieldset>
   <fieldset style={{marginTop:16,border:"1px solid var(--line-2)",borderRadius:10,padding:16}}>
    <legend style={{fontWeight:700}}>{tr("Version history and immutable source")}</legend>
    <label>{tr("Asset")}<select style={field} value={selectedId} onChange={e=>void run(async()=>{
      if(!e.target.value){setSelectedId("");setDetail(null);return;}
      await loadDetail(e.target.value);
     })}>
      <option value="">{tr("Choose an existing asset")}</option>
      {assets.map(a=><option key={a.id} value={a.id}>{a.title}  {tr("· v")}{a.version}</option>)}
     </select>
    </label>
    {detail&&<>
     {fieldSession&&<OwnerRecordFields key={detail.id} session={fieldSession} objectType="ASSET" objectId={detail.id}/>}
     <p style={{fontSize:13}}>{tr("Current version:")} <strong>{tr("v")}{detail.version}</strong>  {tr("· Brand:")} {detail.brandId}</p>
     <div style={group}>
      <label>{tr("Source kind")}<select style={field} value={sourceKind} onChange={e=>setSourceKind(e.target.value)}>
        <option value="EDITABLE_SOURCE">{tr("Editable source (declared only)")}</option>
        <option value="FLATTENED_EXPORT">{tr("Flattened export")}</option>
       </select></label>
      <label>{tr("Internal source reference")}<input style={field} value={sourceRef} aria-invalid={!SOURCE_REF.test(sourceRef)} aria-describedby="creative-source-hint" placeholder="internal:creative-source/…" onChange={e=>setSourceRef(e.target.value)}/><small id="creative-source-hint">{tr("Must start with internal:creative-source/ and use only letters, digits and : / _ -")}</small></label>
      <label>{tr("SHA-256 of exact rendition")}<input style={field} value={digest} aria-invalid={!SHA_DIGEST.test(digest)} aria-describedby="creative-digest-hint" placeholder="sha256:…" onChange={e=>setDigest(e.target.value)}/><small id="creative-digest-hint">{tr("Exactly sha256: followed by 64 hexadecimal characters (71 characters in all)")}</small></label>
      <label>{tr("Rights expiry")}<input style={field} type="datetime-local" value={rightsExpiry}
       onChange={e=>setRightsExpiry(e.target.value)}/></label>
     </div>
     <button style={{...button,marginTop:12}} disabled={!canEdit||busy||!rightsExpiry||!SHA_DIGEST.test(digest)||!SOURCE_REF.test(sourceRef)}
       onClick={()=>void run(async()=>{
        const r=await call("assets/"+encodeURIComponent(detail.id)+"/revisions",{
         sourceKind,sourceRef,renditionDigest:digest,rightsExpiresAt:iso(tr,rightsExpiry),
         expectedVersion:detail.version}) as {revisionId:string};
        await loadDetail(detail.id);setSelectedRevision(r.revisionId);await load();
        setNotice(tr("Version appended; independent rights review is now required."));
       })}>{tr("Append new immutable revision")}</button>
     <label style={{display:"block",marginTop:15}}>{tr("Revision for rights and scope review")}<select style={field} value={selectedRevision} onChange={e=>setSelectedRevision(e.target.value)}>
       <option value="">{tr("Choose revision")}</option>
       {detail.revisions.map(r=><option key={r.id} value={r.id}>
        {tr("v")}{r.version} · {r.sourceKind} · {r.rightsReviewedAt?tr("Rights reviewed"):tr("Rights pending")}
       </option>)}
      </select>
     </label>
     {chosen&&<p style={{color:"var(--muted)",fontSize:12}}>
      {tr("Media hash")}{chosen.renditionDigest}  {tr("· Rights expire")} {new Date(chosen.rightsExpiresAt).toLocaleString()}
     </p>}
     {chosen?.offlineRenditionParentRevisionId&&!chosen.motionVideo&&<div style={{border:"1px solid var(--line-2)",padding:12,marginTop:10}}>
      <p>{tr("Derived offline rendition: compare the stored editable source with the exact PNG bytes before recording rights review. This is human attestation, not automated fidelity or legal verification.")}</p>
      <button type="button" style={button} disabled={busy||!canEdit} onClick={()=>void run(async()=>{
       setComparison(null);setCompared(false);
       const parent=await call("assets/revisions/"+encodeURIComponent(chosen.offlineRenditionParentRevisionId!)+"/layered-preview");
       const raster=await call("assets/revisions/"+encodeURIComponent(chosen.id)+"/offline-preview");
       if(parent.sourceDigest!==chosen.offlineRenditionSourceDigest||raster.renditionDigest!==chosen.renditionDigest||!raster.current||!/^data:image\/svg\+xml;base64,[A-Za-z0-9+/]+=*$/.test(parent.svgDataUrl)||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(raster.imageDataUrl))throw Error(tr("Exact comparison evidence unavailable"));
       await call("media/evidence/"+encodeURIComponent(chosen.id)+"/verify-offline",{});
       setComparison({revisionId:chosen.id,parentRevisionId:parent.revisionId,sourceDigest:parent.sourceDigest,renditionDigest:raster.renditionDigest,svg:parent.svgDataUrl,png:raster.imageDataUrl});
      })}>{tr("Load exact source and verified PNG")}</button>
      {comparison?.revisionId===chosen.id&&<><div style={group}><img src={comparison.svg} alt={tr("Stored layered source")} style={{maxWidth:"100%"}}/><img src={comparison.png} alt={tr("Stored flattened rendition")} style={{maxWidth:"100%"}}/></div><label><input type="checkbox" checked={compared} onChange={e=>setCompared(e.target.checked)}/>  {tr("I independently compared these exact versions and found the visual rendition suitable for offline rehearsal.")}</label></>}
     </div>}
     {(chosen?.motionDraft||chosen?.motionVideo)&&<div style={{border:"1px solid var(--line-2)",padding:12,marginTop:10}}>
      <p>{tr("Inspect every exact stored scene. This is an internal human comparison, not independent video decoding, legal verification or release.")}</p>
      <button type="button" style={button} disabled={busy||!canEdit} onClick={()=>void run(async()=>{
       setMotionReview(null);setMotionCompared(false);
       const video=chosen.motionVideo?await call("assets/revisions/"+encodeURIComponent(chosen.id)+"/motion-video-preview"):null;
       const p=await call("assets/revisions/"+encodeURIComponent(video?video.parentRevisionId:chosen.id)+"/layered-preview");
       if(video){if(!video.current||video.sourceDigest!==p.sourceDigest||video.renditionDigest!==chosen.renditionDigest||video.releaseAuthorized!==false||!/^data:video\/webm;base64,[A-Za-z0-9+/]+=*$/.test(video.videoDataUrl))throw Error(tr("Exact offline video unavailable"));await call('media/evidence/'+encodeURIComponent(chosen.id)+'/verify-motion-video',{});}
       if((!video&&(!p.current||p.sourceDigest!==chosen.offlineLayeredSourceDigest||p.renditionDigest!==chosen.renditionDigest))||p.releaseAuthorized!==false||!Array.isArray(p.motionFrames)||p.motionFrames.length<2||p.motionFrames.length>4||p.motionFrames.some((f:any)=>!/^data:image\/svg\+xml;base64,[A-Za-z0-9+/]+=*$/.test(f.svgDataUrl)||!/^sha256:[a-f0-9]{64}$/.test(f.digest)))throw Error(tr("Exact motion comparison unavailable"));
       setMotionReview({revisionId:chosen.id,sourceDigest:p.sourceDigest,renditionDigest:video?video.renditionDigest:p.renditionDigest,frames:p.motionFrames,...(video?{parentRevisionId:video.parentRevisionId,videoDataUrl:video.videoDataUrl}:{})});
      })}>{tr("Load exact motion scenes")}</button>
      {motionReview?.revisionId===chosen.id&&<>{motionReview.videoDataUrl&&<video controls preload="metadata" src={motionReview.videoDataUrl} style={{maxWidth:'100%'}}/>}<div style={group}>{motionReview.frames.map((f,i)=><figure key={i}><img src={f.svgDataUrl} alt={"Stored motion scene "+(i+1)} style={{maxWidth:"100%"}}/><figcaption>{f.seconds}{tr("s ·")} {f.digest}</figcaption></figure>)}</div><label><input type="checkbox" checked={motionCompared} onChange={e=>setMotionCompared(e.target.checked)}/>  {tr("I independently reviewed every exact scene and timing for internal rehearsal.")}</label></>}
     </div>}
     <label style={{display:"block"}}>{tr("Independent rights reviewer rationale")}<textarea style={{...field,minHeight:60}} maxLength={500} value={rightsReason}
       onChange={e=>setRightsReason(e.target.value)}/></label>
     <button style={{...button,marginTop:9}} disabled={!canEdit||busy||!selectedRevision||rightsReason.trim().length<12||!!chosen?.offlineRenditionParentRevisionId&&!chosen.motionVideo&&(!compared||comparison?.revisionId!==selectedRevision)||!!(chosen?.motionDraft||chosen?.motionVideo)&&(!motionCompared||motionReview?.revisionId!==selectedRevision)}
      onClick={()=>void run(async()=>{
       await call("assets/revisions/"+encodeURIComponent(selectedRevision)+"/rights-review",{reason:rightsReason.trim(),...(chosen?.offlineRenditionParentRevisionId&&comparison&&compared?{comparison:{parentRevisionId:comparison.parentRevisionId,sourceDigest:comparison.sourceDigest,renditionDigest:comparison.renditionDigest,visuallyCompared:true}}:{}),...((chosen?.motionDraft||chosen?.motionVideo)&&motionReview&&motionCompared?{comparison:{...(chosen.motionVideo?{motionVideoReviewed:true,parentRevisionId:motionReview.parentRevisionId}:{motionReviewed:true}),sourceDigest:motionReview.sourceDigest,renditionDigest:motionReview.renditionDigest,frameDigests:motionReview.frames.map(f=>f.digest)}}:{})});
       await loadDetail(detail.id);setRightsReason("");setComparison(null);setCompared(false);setMotionReview(null);setMotionCompared(false);
       setNotice(tr("Rights review recorded. This does not authorize distribution."));
      })}>{tr("Record independent rights review")}</button>
    </>}
   </fieldset>
   <fieldset style={{marginTop:16,border:"1px solid var(--line-2)",borderRadius:10,padding:16}}>
    <legend style={{fontWeight:700}}>{tr("Request exact-content human approval")}</legend>
    <p style={{color:"var(--muted)",fontSize:12}}>{tr("Requires active approved Brand Master, independently reviewed rights, current immutable revision and exact destination/audience refs. A subsequent edit invalidates the approval.")}</p>
    <div style={group}>
     <label>{tr("Channel")}<select style={field} value={channel} onChange={e=>setChannel(e.target.value)}>
      <option value="SOCIAL">{tr("SOCIAL")}</option><option value="EMAIL">{tr("EMAIL")}</option><option value="WEB">{tr("WEB")}</option>
     </select></label>
     <label>{tr("Scheduled time")}<input type="datetime-local" style={field} value={scheduledAt}
      onChange={e=>setScheduledAt(e.target.value)}/></label>
     <label>{tr("Approval expires (after scheduled release)")}<input type="datetime-local" style={field} value={approvalExpiry}
      onChange={e=>setApprovalExpiry(e.target.value)}/></label>
    </div>
    <details><summary>{tr("Advanced: enter the exact approval references")}</summary><div style={group}>
     <label>{tr("Connected destination ID")}<input style={field} value={destinationRef}
      onChange={e=>setDestinationRef(e.target.value)}/></label>
     <label>{tr("Audience snapshot ID")}<input style={field} value={audienceRef}
      onChange={e=>setAudienceRef(e.target.value)}/></label>
     <label>{tr("Approved Brand Master version")}<input style={field} value={policyVersion}
      onChange={e=>setPolicyVersion(e.target.value)}/></label>
    </div></details>
    <p role="note" style={{fontSize:12,color:"var(--muted)"}}>
     {tr("Approval must remain valid at the scheduled publishing time and expire at least five minutes afterwards. Existing approvals with an earlier expiry must be reviewed again under a new immutable scope.")}</p>
    <button style={{...button,marginTop:12}} disabled={!canEdit||busy||!selectedRevision||!chosen?.rightsReviewedAt||chosen?.motionDraft||chosen?.motionVideo||
     !approvalWindowValid||!destinationRef.trim()||!audienceRef.trim()||!policyVersion.trim()}
     onClick={()=>void run(async()=>{
      const r=await call("assets/revisions/"+encodeURIComponent(selectedRevision)+"/submit-approval",{
       channel,destinationRef,audienceRef,policyVersion,
       scheduledAt:iso(tr,scheduledAt),expiresAt:iso(tr,approvalExpiry)}) as {approvalId:string};
      setApprovalId(r.approvalId);
      setNotice(tr("Exact-version approval submitted. Decide through the existing human Approval queue."));
     })}>{tr("Submit for human approval")}</button>
    <div style={{marginTop:12,display:"flex",gap:10,flexWrap:"wrap",alignItems:"end"}}>
     <button style={button} disabled={busy||!approvalId}
      onClick={()=>void run(async()=>setApproval(await call("assets/approvals/"+encodeURIComponent(approvalId)) as Decision))}>
      {tr("Inspect approval validity")}</button>
    </div>
    <details><summary>{tr("Advanced: look up an earlier approval")}</summary><label>{tr("Approval record ID")}<input style={field} value={approvalId} onChange={e=>setApprovalId(e.target.value)}/></label>
    </details>
    {approval&&<p role="status" style={{fontSize:13}}>
     {tr("Human decision:")}{" "}<strong>{approval.decision}</strong>  {tr("· Exact version current:")} <strong>{String(approval.scopeCurrent)}</strong>
     {tr("· External publishing authorized:")}{" "}<strong>{tr("No")}</strong>
    </p>}
   </fieldset>
  </>}
 </details>;
}
