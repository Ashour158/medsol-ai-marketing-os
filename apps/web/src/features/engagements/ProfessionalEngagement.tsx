"use client";
import {formatMoney} from "../../lib/ui-format";
import MoneyInput from "../shared/MoneyInput";
// Close-out Z5b
import OwnerRecordFields from "../configuration-k10/OwnerRecordFields";
import HandoffPanel from "../events/HandoffPanel";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,label,val,num,utc,dayStart,type Engagement} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Select,Area,Review} from "../events/X2Fields";
import {needsRegulatedPack} from "../../lib/access-denied";
import {usePilotMessages} from "../../lib/pilot-messages";
export default function ProfessionalEngagement({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const allowed=can(session,"engagements:view"),manage=can(session,"engagements:manage"),x=useX2<{currency:string;engagements:Engagement[]}>("engagements",allowed),[exportError,setExportError]=useState(""),[exporting,setExporting]=useState(false);
 if(!allowed)return <section className="alpha-card"><h2>{tr("Professional engagements")}</h2><p role="alert">{tr("You need engagements:view.")}</p></section>;
 if(!x.data&&needsRegulatedPack(x.error))return <section className="ui-card"><h2>{tr("Professional engagement")}</h2>
  <p className="ui-empty">{tr("Professional engagement is for regulated industries. Turn on an industry pack in Company setup → Industries.")}</p>
  <p><a className="ui-btn" href="/app/company">{tr("Open Company setup")}</a></p></section>;
 const post=(p:string,v:unknown)=>void x.post(p,v);
 async function download(f:FormData){setExporting(true);setExportError("");try{const result=await apiJson<{filename:string;csv:string}>("engagements/disclosure",{method:"POST",body:{from:dayStart(val(f,"from")),to:dayStart(val(f,"to"))}});const u=URL.createObjectURL(new Blob([result.csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download=result.filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}catch(e){setExportError(e instanceof Error?e.message:"Export failed");}finally{setExporting(false);}}
 return <section><h2>{tr("Professional engagement & compliance")}</h2><p>{tr("Available only for a regulated industry pack. Independent approval before recording a contract. Disclosure drafts are for compliance review, not proof of payment.")}</p><Feedback {...x}/>{x.data&&<>{manage&&<div className="alpha-card"><h3>{tr("Draft engagement")}</h3><Form busy={x.busy} button={tr("Create engagement")} onSubmit={f=>post("engagements",{engagementType:val(f,"type"),professional:{name:val(f,"name"),specialty:val(f,"specialty"),institution:val(f,"institution"),country:val(f,"country")},purpose:val(f,"purpose"),deliverables:val(f,"deliverables"),fmvRef:val(f,"fmv"),compensationMinor:num(f,"amount"),plannedDate:utc(val(f,"date"))})}><Select name="type" title={tr("Type")} options={["ADVISORY_BOARD","SPEAKER_PROGRAMME","CONGRESS_SPONSORSHIP","CONSULTANCY"]}/>{["name","specialty","institution"].map(k=><Field key={k} name={k} title={label(k)}/>)}<Field name="country" title={tr("ISO country code")} value="EG"/><Area name="purpose" title={tr("Legitimate purpose")}/><Area name="deliverables" title={tr("Deliverables")}/><Field name="fmv" title={tr("Fair market value evidence reference")}/><MoneyInput name="amount" label={tr("Compensation")} currency={x.data.currency}/><Field name="date" title={tr("Planned date and time")} type="datetime-local"/></Form></div>}
 {!x.data.engagements.length&&<p className="ui-empty">{tr("No professional engagements.")}</p>}{x.data.engagements.map(e=><article className="alpha-card" key={e.id}><h3>{e.professional.name} — {label(e.engagementType)}</h3><p>{e.professional.specialty} · {e.professional.institution} · {e.professional.country}</p><p>{label(e.status)} · {e.plannedDate} · {formatMoney(e.compensationMinor,e.currency)}</p><p>{e.purpose} · {e.deliverables} · {tr("FMV:")} {e.fmvRef}</p>
 <OwnerRecordFields session={session} objectType="ENGAGEMENT" objectId={e.id}/>
 {manage&&<Review row={e} path={"engagements/"+e.id} post={post} busy={x.busy}/>}{manage&&["APPROVED","CONTRACT_RECORDED"].includes(e.status)&&<Form busy={x.busy} button={e.status==="APPROVED"?tr("Record existing contract"):tr("Record independent delivery evidence")} onSubmit={f=>post("engagements/"+e.id+"/"+(e.status==="APPROVED"?"contract":"delivery"),{expectedVersion:e.version,evidence:val(f,"evidence")})}><Area name="evidence" title={tr("Evidence reference")}/></Form>}{e.deliveryEvidence&&<p>{e.deliveryEvidence}</p>}</article>)}
 {manage&&<div className="alpha-card"><h3>{tr("Transfer of value draft")}</h3><Form busy={exporting} button={tr("Download disclosure draft CSV")} onSubmit={f=>void download(f)}><Field name="from" title={tr("From (inclusive UTC)")} type="date"/><Field name="to" title={tr("To (exclusive UTC)")} type="date"/></Form>{exportError&&<p role="alert">{exportError}</p>}</div>}</>}{x.data&&<HandoffPanel session={session} scope="engagements" sources={x.data.engagements.map(e=>({id:e.id,version:e.version,kind:"ENGAGEMENT",name:e.engagementType+" "+e.professional.name}))}/>}</section>;
}
