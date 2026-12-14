"use client";
import {useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val} from "../../lib/x2-events-field";
import {approvedMessage,loopError,type Copy} from "../../lib/desk";
import {searchItem,loopHref} from "../../lib/daily-loop";
import {humanize} from "../../lib/ui-format";
import {Feedback,Form,Field,Area} from "../events/X2Fields";
import type {StrategyState} from "../../lib/campaign-strategy";

type Data={campaigns:{id:string;name:string}[];items:Copy[]};
function Brief({id,apply}:{id:string;apply:(text:string)=>void}){
 const tr=usePilotMessages(),[text,setText]=useState<string|null>(),[attempt,retry]=useState(0);
 useEffect(()=>{
  let live=true;
  setText(undefined);
  void apiJson<StrategyState>("campaigns/"+encodeURIComponent(id)+"/strategy").then(r=>{
   if(live)setText(r.campaign.id===id?approvedMessage(r.approved?.content):"");
  }).catch(()=>{if(live)setText(null);});
  return()=>{live=false;};
 },[id,attempt]);
 if(text===undefined)return <p role="status">{tr("Loading…")}</p>;
 if(text===null)return <button type="button" onClick={()=>retry(n=>n+1)}>{tr("Could not load the approved brief. Try again.")}</button>;
 return text?<aside><strong>{tr("Approved key messages")}</strong><p dir="auto">{text}</p>
  <button className="ui-btn" type="button" onClick={()=>apply(text)}>{tr("Use in draft")}</button></aside>:<p>{tr("No approved key messages yet. Check the campaign strategy.")}</p>;
}

export default function CopyVariants({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),allowed=can(session,"creative:view"),edit=can(session,"creative:edit"),approve=can(session,"creative:approve");
 const x=useX2<Data>("copy-variants",allowed),d=x.data;
 const [campaign,setCampaign]=useState(""),[item,setItem]=useState(""),[body,setBody]=useState("");
 useEffect(()=>{setCampaign(searchItem());setItem(searchItem("item"));},[]);
 useEffect(()=>{if(x.notice)window.dispatchEvent(new Event("loop-change"));},[x.notice]);
 if(!allowed)return <p role="alert">{tr("You do not have access to copy variants. Ask an administrator for creative access.")}</p>;
 const selected=d?.campaigns.find(c=>c.id===campaign);
 const items=d?.items.filter(i=>!selected||i.campaignId===selected.id)??[];
 const focus=items.find(i=>i.id===item);
 const revise=focus&&focus.createdBy===session.userId&&["REJECTED","DRAFT","REVIEW_REQUIRED"].includes(focus.status)?focus:null;
 const channels=["SOCIAL","EMAIL","WEB","PRINT","INTERNAL"];
 return <section><h2>{tr("Campaign copy variants")}</h2><p>{tr("Internal variant approval never authorizes publication.")}</p>
  {edit&&<p className="ui-hint">{tr("Steps: save a draft, submit it for review, a different person approves it, then bind it in Social publishing.")}</p>}
  {(x.loading||x.error||x.notice)&&<Feedback {...x} notice={tr(x.notice)} error={x.error?tr(loopError(x.error)):""}/>}
  {d&&edit&&!d.campaigns.length&&<p>{tr("Copy variants belong to a campaign, and there are no campaigns yet.")} <a href={loopHref("campaigns")}>{tr("Create a campaign")}</a></p>}
  {d&&edit&&d.campaigns.length>0&&!focus?.status.includes("IN_REVIEW")&&<Form key={revise?.id??"new"} busy={x.busy} button={tr("Save draft")} onSubmit={f=>{
   void x.post("copy-variants",{...(revise?{id:revise.id}:{}),campaignId:val(f,"campaign"),channel:val(f,"channel"),
    content:{headline:val(f,"headline"),body:val(f,"body"),cta:val(f,"cta")},expectedVersion:revise?.version??0});
  }}>
   <label>{tr("Campaign")}<select name="campaign" required value={selected?.id??""} onChange={e=>{setCampaign(e.target.value);setItem("");}}>
    <option value="">{tr("Choose a campaign…")}</option>{d.campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   {selected&&can(session,"campaign:view")&&!revise&&<Brief key={selected.id} id={selected.id} apply={text=>setBody(previous=>[previous,text].filter(Boolean).join("\n").slice(0,4000))}/>}
   <label>{tr("Channel")}<select name="channel" required defaultValue={revise?.channel??""}><option value="">{tr("Select…")}</option>
    {channels.map(k=><option key={k} value={k}>{tr(humanize(k))}</option>)}</select></label>
   <Field value={revise?.content.headline??""} name="headline" title={tr("Headline")}/>
   {revise?<Area value={revise.content.body} name="body" title={tr("Body")}/>:<label>{tr("Body")}<textarea name="body" required maxLength={4000} value={body} onChange={e=>setBody(e.target.value)}/></label>}
   <Field value={revise?.content.cta??""} name="cta" title={tr("Call to action")}/>
  </Form>}
  {d&&!items.length&&<p className="ui-empty">{edit?tr("No copy variants. Choose a campaign to create a draft."):approve?tr("You can review submitted copy. Ask a content creator to submit a draft."):tr("You can read campaign copy. A content creator can save a draft and send it for review.")}</p>}
  {items.slice().sort((a,b)=>Number(b.id===item)-Number(a.id===item)).map(i=><article className="ui-card" key={i.id}>
   <h3 dir="auto">{i.content.headline}</h3><p dir="auto">{i.content.body}</p><p dir="auto">{i.content.cta}</p>
   <p>{d?.campaigns.find(c=>c.id===i.campaignId)?.name??tr("Historical campaign")} · {tr(humanize(i.status))} · {tr(humanize(i.channel))}</p>
   {i.reviewerDecision?.rationale&&<p role="note"><strong>{i.reviewerDecision.decision==="REJECTED"?tr("Returned with this note"):tr("Reviewer note")}:</strong> {i.reviewerDecision.rationale}</p>}
   {edit&&i.createdBy===session.userId&&["DRAFT","REVIEW_REQUIRED","REJECTED"].includes(i.status)&&<>
    <a className="ui-btn" href={loopHref("content",i.campaignId,i.id)}>{tr("Edit draft")}</a>
    <button type="button" className="ui-btn ui-btn-primary" disabled={x.busy} onClick={()=>void x.post("copy-variants/"+i.id+"/action",{expectedVersion:i.version,action:"SUBMIT",reason:"Request review"})}>{tr("Submit for review")}</button>
   </>}
   {i.status==="IN_REVIEW"&&i.createdBy===session.userId&&<p>{tr("You submitted this; another approver decides.")}</p>}
   {approve&&i.createdBy!==session.userId&&i.status==="IN_REVIEW"&&<Form busy={x.busy} button={tr("Record independent decision")} onSubmit={f=>void x.post("copy-variants/"+i.id+"/action",{
    expectedVersion:i.version,action:"DECIDE",decision:val(f,"decision"),reason:val(f,"reason")})}>
    <label>{tr("Decision")}<select name="decision" required defaultValue=""><option value="">{tr("Select…")}</option><option value="APPROVED">{tr("Approve")}</option><option value="REJECTED">{tr("Return for changes")}</option></select></label>
    <label>{tr("Rationale")}<textarea name="reason" required minLength={3} maxLength={2000}/></label>
   </Form>}
   {approve&&i.status!=="RETIRED"&&<details><summary>{tr("Retire copy")}</summary><Form busy={x.busy} button={tr("Retire copy")} onSubmit={f=>void x.post("copy-variants/"+i.id+"/action",{
    expectedVersion:i.version,action:"RETIRE",reason:val(f,"reason")})}><Field name="reason" title={tr("Rationale")}/></Form></details>}
  </article>)}
 </section>;
}
