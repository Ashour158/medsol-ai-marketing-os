"use client";
import {useConfirmDialog} from "../features/shared/ConfirmDialog";
import {usePilotMessages} from "../lib/pilot-messages";
import {useWorkspaceOptions} from "../lib/workspace-options";
import {useState} from "react";
import {friendlyApiMessage,isAccessDenied} from "../lib/access-denied";
import {AccessDeniedPanel} from "../features/shared/AccessDenied";
type Entry={approvalId:string;assetId:string;assetName?:string;campaignName?:string|null;revisionId:string;channel:string;destinationRef:string;
 scheduledAt:string;expiresAt:string;approvalDecision:string;publicationStatus:string|null;current:boolean};
type Report={organizationId:string;brandId:string;start:string;end:string;asOf:string;spacingMinutes:number;
 entries:Entry[];conflicts:{approvalId:string;conflictingApprovalId:string;distanceMinutes:number}[];
 suggestions:{approvalId:string;proposedScheduledAt:string|null;requiresNewExactApproval:true}[];
 externalEffectsAuthorized:false;scheduleChanged:false;engagementOptimizationVerified:false;providerOptimizationVerified:false;
 /** Close-out round 2 (E07): moves waiting for an independent approval. */
 pendingMoves?:{id:string;fromApprovalId:string;toApprovalId:string;toScheduledAt:string;source:string}[]};
const field={padding:8,border:"1px solid var(--line-2)",borderRadius:6,width:"100%",boxSizing:"border-box" as const};
const button={background:"var(--brand)",color:"white",border:0,borderRadius:7,padding:"9px 12px",cursor:"pointer"};
export default function EditorialCalendarStudio({organizationId,enabled}:{organizationId:string;enabled:boolean}){
 const {askReason}=useConfirmDialog();
 const tr=usePilotMessages();
 const [brand,setBrand]=useState(""),[days,setDays]=useState(7),[gap,setGap]=useState(60),[zone,setZone]=useState("Africa/Cairo");
 const [report,setReport]=useState<Report|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const brands=useWorkspaceOptions("publications/editorial-calendar/brands",enabled,"brands");
 const window_=()=>{const start=new Date(),end=new Date(start.getTime()+days*86400000);return{brandId:brand,start:start.toISOString(),end:end.toISOString(),spacingMinutes:String(gap)};};
 async function post(path:string,body:unknown,ok:(v:Record<string,unknown>)=>string){
  setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/marketing/publications/"+path,{method:"POST",cache:"no-store",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
   const v=await r.json() as Record<string,unknown>&{message?:string};if(!r.ok)throw Error(friendlyApiMessage(r.status,v.message??tr("Request denied")));setNotice(ok(v));}
  catch(e){setError(e instanceof Error?e.message:tr("Request failed"));}finally{setBusy(false);}
  await load();
 }
 const move=async(approvalId:string,to:string)=>{const reason=await askReason(tr("Why move this slot?"));if(reason)void post("reschedules",{approvalId,scheduledAt:to,reason},
  ()=>"Move requested. The slot changes only when another reviewer approves the new time.");};
 const fmt=(s:string)=>new Intl.DateTimeFormat("en-GB",{timeZone:zone,dateStyle:"medium",timeStyle:"short"}).format(new Date(s));
 async function load(){
  setBusy(true);setError("");setReport(null);
  try{
   const params=new URLSearchParams(window_());
   const r=await fetch("/api/marketing/publications/editorial-calendar?"+params,{cache:"no-store",credentials:"same-origin"});
   const v=await r.json() as Report&{message?:string};
   if(!r.ok)throw Error(friendlyApiMessage(r.status,v.message??tr("Calendar request denied")));
   if(v.organizationId!==organizationId||v.brandId!==brand||v.scheduleChanged!==false||v.externalEffectsAuthorized!==false||
    v.engagementOptimizationVerified!==false||v.providerOptimizationVerified!==false||!Array.isArray(v.entries)||
    !Array.isArray(v.conflicts)||!Array.isArray(v.suggestions)||v.suggestions.some(s=>s.requiresNewExactApproval!==true))
    throw Error(tr("Unexpected editorial calendar scope"));
   setReport(v);
  }catch(e){setError(e instanceof Error?e.message:tr("Calendar unavailable"));}finally{setBusy(false);}
 }
 if(!enabled)return null;
 if(isAccessDenied(brands.error))return <AccessDeniedPanel title={tr("Posting schedule")}/>;
 return <section aria-label={tr("Approved-scope editorial calendar")} style={{padding:12,border:"1px solid var(--line-2)",borderRadius:8,marginTop:16}}>
  <h4 style={{marginTop:0}}>{tr("Editorial calendar · existing immutable scopes")}</h4>
  <p style={{fontSize:12}}>{tr("Shows the current approval schedule and same-destination timing conflicts. Suggestions are separate proposals, not changes or engagement forecasts. Any new slot requires a new exact human approval.")}</p>
  <label>{tr("Brand")}<select className="ui-select" value={brand} disabled={busy||!brands.data?.length}
   onChange={event=>{setBrand(event.target.value);setReport(null);}}>
   <option value="">{brands.data?tr("Select a brand"):tr("Loading brands…")}</option>
   {brands.data?.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
  </select></label>
  {brands.error&&<p role="alert">{brands.error}</p>}
  {brands.data?.length===0&&<p className="ui-empty">{tr("No active brands are available.")}</p>}
  <label>{tr("Calendar horizon")}<select style={field} value={days} disabled={busy} onChange={e=>{setDays(Number(e.target.value));setReport(null);}}><option value={7}>{tr("7 days")}</option><option value={14}>{tr("14 days")}</option><option value={30}>{tr("30 days")}</option></select></label>
  <label>{tr("Minimum same-destination spacing")}<select style={field} value={gap} disabled={busy} onChange={e=>{setGap(Number(e.target.value));setReport(null);}}>{[15,30,60,120,240,720,1440].map(n=><option key={n} value={n}>{n} {tr("minutes")}</option>)}</select></label>
  <label>{tr("Calendar display time zone")}<select style={field} value={zone} onChange={e=>setZone(e.target.value)}>{["Africa/Cairo","UTC","Asia/Dubai","Europe/Berlin","America/New_York"].map(z=><option key={z}>{z}</option>)}</select></label>
  <button type="button" style={{...button,marginTop:8}} disabled={busy||!brand.trim()} onClick={()=>void load()}>{tr("Load editorial calendar and conflicts")}</button>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {report&&<div style={{fontSize:12,marginTop:10}}>
   <p>{report.entries.length} {tr("schedule entries ·")} {report.conflicts.length} {tr("conflicts ·")} {zone} {tr("display · as of")} {fmt(report.asOf)}</p>
   {report.entries.map(e=><article key={e.approvalId} style={{borderTop:"1px solid var(--line-2)",padding:"8px 0"}}>
    <strong>{fmt(e.scheduledAt)} · {e.channel} · {e.approvalDecision}</strong>
    <p>{e.assetName??tr("Approved creative")}{e.campaignName&&" · "+e.campaignName} · {e.publicationStatus??tr("No publication intent")} · {e.current?tr("Current scope"):tr("Stale scope")}</p>
    <p>{tr("Destination")} {e.destinationRef}</p>
    {report.suggestions.filter(s=>s.approvalId===e.approvalId).map(s=><p key={s.approvalId}>{tr("Suggested later slot:")} {s.proposedScheduledAt?fmt(s.proposedScheduledAt):tr("No free slot in window")} {tr("· new exact approval required")}
     {s.proposedScheduledAt&&e.approvalDecision==="APPROVED"&&!report.pendingMoves?.some(m=>m.fromApprovalId===e.approvalId)&&<button type="button" style={{...button,marginInlineStart:8,padding:"4px 8px"}} disabled={busy} onClick={()=>move(e.approvalId,s.proposedScheduledAt!)}>{tr("Move to this slot")}</button>}</p>)}
    {report.pendingMoves?.filter(m=>m.fromApprovalId===e.approvalId).map(m=><p key={m.id}><strong>{tr("Move waiting for approval")}</strong> {tr("to")} {fmt(m.toScheduledAt)}{m.source==="CONFLICT_SUGGESTION"?" "+tr("(proposed to fix a conflict)"):""}</p>)}
   </article>)}
   {report.conflicts.map(c=><p key={c.approvalId+":"+c.conflictingApprovalId}>{tr("Conflict ·")} {[c.approvalId,c.conflictingApprovalId].map(id=>{const entry=report.entries.find(row=>row.approvalId===id);return [entry?.campaignName,entry?.assetName].filter(Boolean).join(" · ")||tr("Approved creative");}).join(" / ")} · {c.distanceMinutes} {tr("minutes apart")}</p>)}
   {report.conflicts.length>0&&<button type="button" style={button} disabled={busy} onClick={()=>void post("reschedules/propose",window_(),v=>{const n=(v.results as {outcome:string}[]|undefined)?.filter(r=>r.outcome==="MOVE_REQUESTED").length??0;
    return n+" move request(s) created. Each needs an independent approval before the calendar changes.";})}>{tr("Propose moves for all conflicts")}</button>}
   <small>{tr("A slot changes only after an independent reviewer approves its new time. No provider delivery, platform timing rule or audience optimization is verified.")}</small>
  </div>}
 </section>;
}
