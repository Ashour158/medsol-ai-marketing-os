// Blueprint: WF04
"use client";
import {friendlyError} from "../../lib/k6";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import CampaignStrategy from "../planning/CampaignStrategy";
import {CAMPAIGNS_LINK,PLANNING_LINK} from "../../lib/planning-guidance";

type Lesson={closeoutId:string;lessonIndex:number;campaignId:string;text:string;tags:string[]};

/** Strategy & briefs: the governed strategy plan for any campaign, in the new workspace. */
export default function StrategyWorkspace({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [campaigns,setCampaigns]=useState<{id:string;name:string}[]|null>(null);
 const [lessons,setLessons]=useState<Lesson[]>([]);
 useEffect(()=>{void apiJson<{id:string;name:string}[]>("campaigns").then(setCampaigns).catch(()=>setCampaigns([]));
  void apiJson<{lessons:Lesson[]}>("campaigns/portfolio").then(p=>setLessons(p.lessons)).catch(()=>setLessons([]));},[]);
 const [notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function proposeLesson(lesson:Lesson,shareWithDrafting:boolean){
  setBusy(true);setNotice("");setError("");
  try{await apiJson("learning/knowledge",{method:"POST",body:{closeoutLesson:{closeoutId:lesson.closeoutId,lessonIndex:lesson.lessonIndex,shareWithDrafting}}});setNotice("Lesson sent to Knowledge for independent review.");}
  catch(e){setError(friendlyError(e));}finally{setBusy(false);}
 }
 const nameOf=(id:string)=>(campaigns??[]).find(c=>c.id===id)?.name??"A past campaign";
 return <section className="ui-page">
  <header className="ui-page-head"><div><h2>{tr("Strategy & briefs")}</h2>
   <p className="ui-lead">{tr("Write the plan behind each campaign: audiences, messages, tactics, budget, scenarios and the decisions you made. Someone else approves it.")}</p></div></header>
  {lessons.length>0&&<details className="ui-card" open><summary><strong>{tr("Lessons from past campaigns")}</strong> <span className="ui-muted">({lessons.length}{tr(", from accepted close-outs)")}</span></summary>
   {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
   <ul className="ui-lessons">{lessons.map(l=><li key={l.closeoutId+":"+l.lessonIndex}>{l.text}<br/><span className="ui-muted">{nameOf(l.campaignId)}{l.tags.length?" · "+l.tags.join(", "):""}</span>
    {can(session,"knowledge:manage")&&<form onSubmit={e=>{e.preventDefault();void proposeLesson(l,new FormData(e.currentTarget).has("share"));}}>
     <label><input name="share" type="checkbox"/> Request access for the drafting agent after independent review</label>
     <button type="submit" className="ui-btn" disabled={busy}>Send lesson to Knowledge</button>
    </form>}</li>)}</ul></details>}
  {campaigns===null?<div className="ui-skeleton-list" aria-busy="true"><div/><div/></div>:
   !campaigns.length?<div className="ui-empty"><h3>{tr("No campaigns yet")}</h3>
    <p>{tr("A strategy plan always belongs to a campaign, so campaigns come first. Create a campaign (it needs an approved objective), then come back here to write its strategy.")}</p>
    <p><a className="ui-btn ui-btn-primary" href={CAMPAIGNS_LINK}>{tr("Create a campaign")}</a> <a href={PLANNING_LINK}>{tr("Open quarterly planning")}</a></p></div>:
   <CampaignStrategy session={session} campaigns={campaigns}/>}
 </section>;
}
