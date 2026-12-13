"use client";
import {useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {loopHref} from "../../lib/daily-loop";
import {personalCopies,type Copy} from "../../lib/desk";
import {usePilotMessages} from "../../lib/pilot-messages";
export default function CreatorDesk({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [rows,setRows]=useState<Copy[]|null>(),[attempt,retry]=useState(0);
 useEffect(()=>{
  let live=true;
  setRows(undefined);
  void apiJson<{items:Copy[]}>("copy-variants").then(r=>{if(live)setRows(r.items);}).catch(()=>{if(live)setRows(null);});
  return()=>{live=false;};
 },[session.userId,session.organizationId,attempt]);
 const mine=personalCopies(rows??[],session.userId);
 return <section className="ui-card">
  <h2>{tr("My drafts")}</h2>
  {session.permissions.includes("creative:edit")&&<a className="ui-btn ui-btn-primary" href={loopHref("content",new URLSearchParams(window.location.search).get("campaign")??"")}>{tr("Create from brief")}</a>}
  {rows===undefined?<p role="status">{tr("Loading…")}</p>:rows===null?<p role="alert">{tr("Some priorities could not load. Try again.")} <button onClick={()=>retry(n=>n+1)}>{tr("Try again")}</button></p>:
   <>{!mine.drafts.length&&!mine.returned.length&&<p>{tr("No pending work here. Start with your daily brief.")}</p>}
   {[...mine.returned,...mine.drafts].map(i=><div key={i.id} className="daily-actions">
    <a href={loopHref("content",i.campaignId,i.id)}><bdi>{i.content.headline}</bdi></a>
    {i.status==="REJECTED"?<><strong>{tr("Returned for changes")}</strong><span>{tr("Ask the reviewer for details. The decision note is unavailable here.")}</span></>:<span>{tr("Draft")}</span>}
   </div>)}</>}
 </section>;
}
