"use client";
import {useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {COORDINATION_PATH,type CoordinationPortfolio} from "../../lib/production-pipeline";
import type {WorkHomeData} from "../../lib/x1-work-planning";
import {priorities,type Vote,type Priority} from "../../lib/daily-loop";
import {usePilotMessages,usePilotLanguage} from "../../lib/pilot-messages";
import {formatDateTime} from "../../lib/approvals-ui";

export default function Priorities({session,visible}:{session:WorkspaceSession;visible:Set<string>}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [items,setItems]=useState<Priority[]>(),[failed,setFailed]=useState(false),[attempt,retry]=useState(0);
 const work=visible.has("tasks"),review=visible.has("approvals"),pipeline=visible.has("journey")&&visible.has("campaigns");
 useEffect(()=>{
  let live=true;
  setFailed(false);setItems(undefined);
  const fail=()=>{if(live)setFailed(true);};
  void Promise.all([
   work?apiJson<WorkHomeData>("work").catch(fail):null,
   review?apiJson<{items:Vote[]}>("approvals/pending?view=mine").catch(fail):null,
   pipeline?apiJson<CoordinationPortfolio>(COORDINATION_PATH).catch(fail):null
  ]).then(([tasks,votes,issues])=>{
   if(live)setItems(priorities(session.userId,Date.now(),tasks?.tasks??[],votes?.items??[],issues?.campaigns??[]));
  }).catch(()=>{fail();if(live)setItems([]);});
  return()=>{live=false;};
 },[attempt,work,review,pipeline,session.userId,session.organizationId]);
 if(!work&&!review&&!pipeline)return null;
 return <section className="ui-card">
  <h2>{tr("Your priorities today")}</h2>
  {failed&&<p role="alert">{tr("Some priorities could not load. Try again.")} <button className="ui-btn" onClick={()=>retry(n=>n+1)}>{tr("Try again")}</button></p>}
  {!items?<p role="status">{tr("Loading priorities…")}</p>:!items.length&&!failed?<p>{tr("No pending work here. Start with your daily brief.")}</p>:
   <ul className="ui-list">{items.map(i=><li className="daily-actions" key={i.href}>
    <strong><bdi>{i.title||tr("Review")}</bdi></strong><span className="ui-badge">{tr(i.label)}</span>
    {i.date&&<time dateTime={i.date}>{formatDateTime(i.date,locale)}</time>}
    <a className="ui-btn" href={i.href}>{tr(i.action)}</a>
   </li>)}</ul>}
 </section>;
}
