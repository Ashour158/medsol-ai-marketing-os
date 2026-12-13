"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val} from "../../lib/x2-events-field";
import {contentLabel} from "../../lib/content-lifecycle";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
import {CAMPAIGNS_LINK,copyDraftError} from "../../lib/planning-guidance";
type Data={campaigns:{id:string;name:string}[];items:{id:string;version:number;createdBy:string;status:string;
 campaignId:string;channel:string;content:{headline:string;body:string;cta:string}}[]};
export default function CopyVariants({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const allowed=can(session,"creative:view"),edit=can(session,"creative:edit"),approve=can(session,"creative:approve");
 const x=useX2<Data>("copy-variants",allowed);if(!allowed)return <p role="alert">{tr("You do not have access to copy variants. Ask an administrator for creative access.")}</p>;
 const d=x.data;
 return <section><h2>{tr("Campaign copy variants")}</h2><p>Internal variant approval never authorizes publication.</p><p className="ui-hint">{tr("Steps: save a draft, submit it for review, a different person approves it, then bind it in Social publishing.")}</p><Feedback {...x}/>
 {d&&edit&&!d.campaigns.length&&<p className="ui-hint" role="note">{tr("Copy variants belong to a campaign, and there are no campaigns yet.")} <a href={CAMPAIGNS_LINK}>{tr("Create a campaign")}</a></p>}
 {d&&edit&&<Form busy={x.busy} button="Save draft" onSubmit={f=>{
  // A draft always belongs to a campaign: say so instead of sending a request the server would refuse.
  const invalid=copyDraftError(val(f,"campaign"),tr);if(invalid)throw new Error(invalid);
  void x.post("copy-variants",{
  campaignId:val(f,"campaign"),channel:val(f,"channel"),content:{headline:val(f,"headline"),body:val(f,"body"),cta:val(f,"cta")},
  expectedVersion:0});}}><label>{tr("Campaign")}<select name="campaign" defaultValue={d.campaigns.find(c=>c.id===new URLSearchParams(window.location.search).get("campaign"))?.id??""} aria-describedby="copy-campaign-hint">
  <option value="">{tr("Choose a campaign…")}</option>{d.campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
  <span id="copy-campaign-hint" className="ui-hint">{tr("Required. Choose the campaign this copy is for.")}</span></label>
 <Select name="channel" title="Channel" options={["SOCIAL","EMAIL","WEB","PRINT","INTERNAL"]}/>
 <Field name="headline" title="Headline"/><Area name="body" title="Body"/><Field name="cta" title="Call to action"/></Form>}
 {d&&!d.items.length&&<p className="ui-empty">No copy variants. Choose a campaign to create a draft.</p>}
 {d?.items.map(i=><article className="ui-card" key={i.id}><h3>{i.content.headline}</h3>
 {["DRAFT","REVIEW_REQUIRED"].includes(i.status)&&<p><span className="ui-badge">{tr("Draft")}</span> {tr("Needs review before it can be used.")}</p>}<p>{i.content.body}</p><p>{i.content.cta}</p>
 <p>{d.campaigns.find(c=>c.id===i.campaignId)?.name??"Historical campaign"} · {contentLabel(i.status)} · {i.channel}</p>
 {edit&&i.createdBy===session.userId&&["DRAFT","REVIEW_REQUIRED","REJECTED"].includes(i.status)&&
 <button type="button" className="ui-btn ui-btn-primary" disabled={x.busy} onClick={()=>void x.post("copy-variants/"+i.id+"/action",{expectedVersion:i.version,action:"SUBMIT",reason:"Request review"})}>Submit for review</button>}
 {approve&&i.createdBy!==session.userId&&i.status==="IN_REVIEW"&&<Form busy={x.busy} button="Record independent decision" onSubmit={f=>void x.post("copy-variants/"+i.id+"/action",{
  expectedVersion:i.version,action:"DECIDE",decision:val(f,"decision"),reason:val(f,"reason")})}>
  <Select name="decision" title="Decision" options={["APPROVED","REJECTED"]}/><Area name="reason" title={tr("Rationale")}/></Form>}
 {approve&&i.status!=="RETIRED"&&<Form busy={x.busy} button="Retire copy" onSubmit={f=>void x.post("copy-variants/"+i.id+"/action",{
  expectedVersion:i.version,action:"RETIRE",reason:val(f,"reason")})}><Field name="reason" title={tr("Rationale")}/></Form>}</article>)}</section>;
}
