"use client";
import RecordSummary from "../shared/RecordSummary";
// Close-out Z6b
import TranslationMemory from "./TranslationMemory";
import ContentSeriesPlans from "./ContentSeriesPlans";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {useState} from "react";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,utc} from "../../lib/x2-events-field";
import {contentDirection,contentLabel,availableRights,lifecycleActions} from "../../lib/content-lifecycle";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Source={id:string;assetId:string;version:number;sourceRef:string;sourceKind:string;asset:{title:string;version:number}};
type Right={id:string;title:string;sourceRef:string};
type Item={id:string;version:number;status:string;createdBy:string;sourceRevisionId:string;market:string;locale:string;
 channel:string;format:string;reviewDueAt:string;proposedAction:string;sourceCurrent:boolean;
 content:{productId?:string|null;copy:{headline:string;body:string;claims?:{text:string;claimRefId:string|null}[]}};checks:{translationReview:{reviewerId:string}|null}};
type Data={items:Item[];revisions:Source[];rights:Right[]};
export default function ContentLifecyclePanel({session,kind}:{session:WorkspaceSession;kind:"repurposing"|"localization"}){
 const allowed=can(session,"creative:view")&&can(session,"ugc:view"),edit=can(session,"creative:edit");
 const approve=can(session,"creative:approve"),x=useX2<Data>(kind,allowed);
 const [source,setSource]=useState(""),[locale,setLocale]=useState(kind==="localization"?"ar-EG":"en-EG");
 const claims=useWorkspaceOptions(kind,allowed&&edit,"claims");
 const products=useWorkspaceOptions("products",allowed&&edit);
 const [claimRows,setClaimRows]=useState<{text:string;claimRefId:string|null}[]>([]);
 const [editing,setEditing]=useState<string|null>(null);
 if(!allowed)return <p role="alert">Requires creative:view and ugc:view.</p>;
 const reusable=x.data?.items.filter(i=>i.status==='APPROVED'&&i.sourceCurrent)
  .map(i=>({id:i.id,version:i.version,name:i.content.copy.headline}))??[];
 const d=x.data,selected=d?.revisions.find(r=>r.id===source),prior=d?.items.find(r=>r.id===editing);
 function save(f:FormData){
  const body={sourceRevisionId:source,rightsRecordId:val(f,"right"),market:val(f,"market"),channel:val(f,"channel"),
   locale,format:val(f,"format"),reviewDueAt:utc(val(f,"due")),expectedVersion:prior?.version??0,
   ...(prior?{id:prior.id}:{}),content:{productId:val(f,"product")||null,productType:val(f,"productType"),audience:val(f,"audience"),
    copy:{headline:val(f,"headline"),body:val(f,"body"),cta:val(f,"cta"),direction:contentDirection(locale),
     altText:val(f,"alt"),foreground:val(f,"foreground"),background:val(f,"background"),
     claims:claimRows.filter(row=>row.text.trim()).map(row=>({...row,text:row.text.trim()})),sections:{},links:[]}}};
  void x.post(kind,body);
 }
 return <section><h2>{kind==="repurposing"?"Evergreen and repurposing":"Regional localization"}</h2>
 <p>Regional quality and rights are checked for each internal draft.</p>
 {kind==="localization"&&<p>Translation review and regional approval require two reviewers independent of the draft author.</p>}
 <Feedback {...x}/>
 {d&&edit&&<div className="alpha-card"><h3>{prior?"Revise content":"Prepare a derivative"}</h3>
 <Form key={editing??"new"} busy={x.busy} button="Save draft and checks" onSubmit={save}>
 <label>Approved source revision<select value={source} required onChange={e=>setSource(e.target.value)}>
 <option value="">Select source</option>{d.revisions.map(r=><option key={r.id} value={r.id}>{r.asset.title} v{r.version}</option>)}</select></label>
 <Select name="right" title="Source rights grant" options={availableRights(d.rights,selected?.sourceRef??"").map(r=>({id:r.id,name:r.title}))}/>
 <Field name="market" title="Market code" value={prior?.market??"EG"}/>
 <label>Locale<input value={locale} onChange={e=>setLocale(e.target.value)} required/></label>
 <Select name="channel" title="Target channel" options={["SOCIAL","EMAIL","WEB","PRINT","INTERNAL"]} value={prior?.channel??"WEB"}/>
 <Select name="format" title="Format" options={["ARTICLE","SOCIAL_POST","LEAFLET","DECK","EMAIL","SQUARE","PORTRAIT"]}/>
 <Field name="headline" title="Headline" value={prior?.content.copy.headline??""}/>
 <Area name="body" title="Content" value={prior?.content.copy.body??""}/><Field name="cta" title="Call to action" required={false}/>
 <Field name="alt" title="Accessibility description"/><Field name="foreground" title="Text colour" value="#142c47"/>
 <Field name="background" title="Background colour" value="#ffffff"/><fieldset className="ui-fieldset"><legend>Claims and approved references</legend>
  {claims.error&&<p role="alert">{claims.error}</p>}
  {claimRows.map((row,index)=><div key={index} className="ui-form-stack">
   <label>Claim text<input required value={row.text} onChange={event=>setClaimRows(rows=>rows.map((item,i)=>i===index?{...item,text:event.target.value}:item))}/></label>
   <label>Approved reference<select className="ui-select" value={row.claimRefId??""}
    onChange={event=>setClaimRows(rows=>rows.map((item,i)=>i===index?{...item,claimRefId:event.target.value||null}:item))}>
    <option value="">No reference selected</option>
    {row.claimRefId&&!claims.data?.some(option=>option.id===row.claimRefId)&&<option value={row.claimRefId}>Previously selected reference</option>}
    {claims.data?.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
   </select></label>
   <button className="ui-btn" type="button" onClick={()=>setClaimRows(rows=>rows.filter((_,i)=>i!==index))}>Remove claim</button>
  </div>)}
  <button className="ui-btn" type="button" disabled={claimRows.length>=20} onClick={()=>setClaimRows(rows=>[...rows,{text:"",claimRefId:null}])}>Add claim</button>
 </fieldset>
 <Select name="product" title="Product (optional)" options={products.data??[]} value={prior?.content.productId??""} optional/>
 <Select name="productType" title="Product type" options={["GENERAL","RX_DRUG","OTC_DRUG","MEDICAL_DEVICE","SUPPLEMENT","COSMETIC"]} value="GENERAL"/>
 <Select name="audience" title="Audience" options={["GENERAL","PROFESSIONAL","PATIENT_CONSUMER","DISTRIBUTOR","TENDER","INTERNAL"]} value="INTERNAL"/>
 <Field name="due" title="Next review due" type="datetime-local"/>
 </Form>{prior&&<button type="button" className="ui-btn" onClick={()=>{setEditing(null);setClaimRows([]);}}>New draft</button>}</div>}
 {d&&!d.items.length&&<p className="ui-empty">No derivatives yet. Choose a current approved source and its rights grant.</p>}
 {d?.items.map(i=>{
 const actions=lifecycleActions({localization:kind==="localization",status:i.status,sourceCurrent:i.sourceCurrent,
  maker:i.createdBy===session.userId,canEdit:edit,canApprove:approve,
  translationReviewerId:i.checks.translationReview?.reviewerId??null,actorId:session.userId});
 return <article className="alpha-card" key={i.id}>
 <h3>{i.content.copy.headline}</h3><p dir={contentDirection(i.locale)}>{i.content.copy.body}</p>
 <p>{contentLabel(i.status)} · {i.locale} · {i.market} · {i.channel} · Review {new Date(i.reviewDueAt).toLocaleDateString()}</p>
 <p>Evergreen recommendation: {contentLabel(i.proposedAction)}. {i.sourceCurrent?"Source current":"Source requires review"}</p>
 <details><summary>Advisory quality evidence</summary><RecordSummary value={i.checks}/></details>
 {edit&&i.createdBy===session.userId&&i.status!=="RETIRED"&&<button type="button" className="ui-btn" onClick={()=>{setEditing(i.id);setSource(i.sourceRevisionId);setLocale(i.locale);setClaimRows(i.content.copy.claims??[]);}}>Revise</button>}
 {actions.length>0&&
 <Form busy={x.busy} button="Record lifecycle action" onSubmit={f=>void x.post(kind+"/"+i.id+"/action",{
  expectedVersion:i.version,action:val(f,"action"),reason:val(f,"reason"),...(val(f,"decision")?{decision:val(f,"decision")} :{}),
  ...(val(f,"due")?{reviewDueAt:utc(val(f,"due"))}:{})})}>
 <Select name="action" title="Action" options={actions}/>
 <Select name="decision" title="Decision (when deciding)" options={["APPROVED","REJECTED"]} optional/>
 <Field name="due" title="New review date (when keeping)" type="datetime-local" required={false}/>
 <Area name="reason" title="Review rationale"/></Form>}</article>})}
 {kind==="repurposing"&&approve&&d&&<Form busy={x.busy} button="Withdraw source and flag its derivatives" onSubmit={f=>{
  const src=d.revisions.find(r=>r.id===val(f,"revision"));if(src)void x.post("repurposing/source/"+src.assetId+"/withdraw",
   {expectedVersion:src.version,reason:val(f,"reason")});}}>
 <Select name="revision" title="Source to withdraw" options={d.revisions.map(r=>({id:r.id,name:r.asset.title+" v"+r.version}))}/>
 <Area name="reason" title="Withdrawal evidence"/></Form>}
 {kind==='localization'?<TranslationMemory session={session} sources={reusable}/>:<ContentSeriesPlans session={session} sources={reusable}/>}
 </section>;
}
