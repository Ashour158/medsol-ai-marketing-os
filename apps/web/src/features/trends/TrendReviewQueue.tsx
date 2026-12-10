"use client";

import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {label,useX2,val} from "../../lib/x2-events-field";
import {Area,Feedback,Form,Select} from "../events/X2Fields";

const route="work/trend-reviews";
type Review={
 id:string;version:number;title:string;decision:string;dueAt:string|null;current:boolean;overdue:boolean;canDecide:boolean;
 content:{headline?:string;body?:string;cta?:string}|null;
};

export default function TrendReviewQueue({session,draft}:{session:WorkspaceSession;draft:{id:string;version:number;title:string}|null}){
 const allowed=can(session,"trends:view");
 const queue=useX2<{reviewers:{id:string;name:string}[];reviews:Review[]}>(route,allowed);
 if(!allowed)return <p role="alert">Trend reviews require trends:view.</p>;
 return <section className="alpha-card">
  <h3>Expedited trend review</h3>
  <Feedback {...queue}/>
  {draft&&!!queue.data?.reviewers.length&&<Form busy={queue.busy} button="Request expedited review" onSubmit={form=>void queue.post(route,{
   draftId:draft.id,expectedVersion:draft.version,reviewerId:val(form,"reviewer"),
  })}>
   <p>{draft.title}</p>
   <Select name="reviewer" title="Independent creative reviewer" options={queue.data.reviewers}/>
  </Form>}
  {draft&&queue.data?.reviewers.length===0&&<p className="ui-empty">No independent creative reviewer is available.</p>}
  {queue.data?.reviews.length===0&&<p className="ui-empty">No expedited requests are assigned to you or submitted by you.</p>}
  {queue.data?.reviews.map(review=><article key={review.id}>
   <h4>{review.title}</h4>
   <p>{label(review.decision)}{review.dueAt&&" · Due "+new Date(review.dueAt).toLocaleString()}</p>
   {!review.current&&<p>The draft changed. Request review of the latest version.</p>}
   {review.overdue&&review.decision==="PENDING"&&<p>The expedited review window closed.</p>}
   {review.content&&<div>
    <strong>{review.content.headline}</strong>
    <p style={{whiteSpace:"pre-wrap"}}>{review.content.body}</p>
    {review.content.cta&&<p>{review.content.cta}</p>}
   </div>}
   {review.canDecide&&<Form busy={queue.busy} button="Record independent decision" onSubmit={form=>void queue.post(route+"/decide",{
    id:review.id,expectedVersion:review.version,decision:val(form,"decision"),rationale:val(form,"rationale"),
   })}>
    <Select name="decision" title="Decision" options={["APPROVED","REJECTED"]}/>
    <Area name="rationale" title="Review rationale"/>
   </Form>}
  </article>)}
 </section>;
}
