"use client";
import {useEffect,useState} from "react";
import {loopHref,loopIndex,nextStage,searchItem,stages} from "../../lib/daily-loop";
import {apiJson} from "../../lib/workspace-session";
import type {Handoff} from "../../lib/launch-handoff";
import CampaignHandoff from "./campaign-handoff";
import type {PermissionId} from "@medsol/contracts";
import {actionLabel} from "../../lib/loop-access";
import {guideHref} from "../../lib/loop-help";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";

type Choice={id:string;name:string};
export default function DailyLoop({id,visible,permissions}:{id:string;visible:Set<string>;permissions:readonly PermissionId[]}){
 const language=usePilotLanguage();
 const tr=usePilotMessages(),index=loopIndex(id);
 const [choices,setChoices]=useState<Choice[]>([]),[campaign,setCampaign]=useState(""),[view,setView]=useState<Handoff>();
 const [status,setStatus]=useState("loading"),[revision,retry]=useState(0);
 const allowed=visible.has("campaigns");
 useEffect(()=>{
  let live=true;
  async function load(){
   setStatus("loading");
   const all=allowed?await apiJson<Choice[]>("campaigns"):[];
   if(!live)return;
   const selected=all.find(c=>c.id===searchItem());
   setChoices(all);setCampaign(selected?.id??"");
   if(selected){
    const v=await apiJson<Handoff>("launch-spine/"+selected.id+"/next");
    if(!live)return;
    if(v.campaignId!==selected.id||v.simulated!==true)throw Error();
    setView(v);
   }else setView(undefined);
   setStatus("ready");
  }
  const refresh=()=>retry(n=>n+1);
  void load().catch(()=>{if(live)setStatus("error");});
  window.addEventListener("loop-change",refresh);
  return()=>{live=false;window.removeEventListener("loop-change",refresh);};
 },[allowed,revision]);
 const next=nextStage(index,visible);
 return <nav className="daily-loop ws-no-print" aria-label={tr("Daily campaign loop")}>
  <ol>{stages.map(([tab,label],i)=><li key={tab} aria-current={index===i?"step":undefined}>
   {visible.has(tab)?<a href={loopHref(tab,campaign)}>{tr(label)}</a>:<span>{tr(label)}</span>}
  </li>)}</ol>
  <div className="daily-actions">
   <a className="ui-btn ui-btn-ghost" target="_blank" rel="noopener noreferrer" href={guideHref(id,language)}>{tr("Get help")}</a>
   {id==="social"&&visible.has("calendar")&&<a href={loopHref("calendar",campaign)}>{tr("Posting schedule")}</a>}
   {!!choices.length&&<select aria-label={tr("Loop campaign")} value={campaign} onChange={e=>{window.location.href=loopHref(id,e.target.value);}}>
    <option value="">{tr("Choose a campaign")}</option>{choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
   </select>}
   {view&&view.campaignId===campaign?<CampaignHandoff key={campaign} state={view} visible={visible} canEdit={status==="ready"&&permissions.includes("campaign:edit")}/>:status==="loading"?<span role="status">{tr("Loading…")}</span>:status==="error"?<button className="ui-btn" onClick={()=>retry(n=>n+1)}>{tr("Campaign progress unavailable. Try again.")}</button>:
    <>{!!choices.length&&!campaign&&<span className="loop-hint">{tr("Select a campaign to see progress.")}</span>}
    {next&&<a className="ui-btn ui-btn-primary" href={loopHref(next[0],campaign)}>{tr(actionLabel(next,permissions))}</a>}</>}
   {view&&status==="error"&&<button className="ui-btn" onClick={()=>retry(n=>n+1)}>{tr("Campaign progress unavailable. Try again.")}</button>}
  </div>
 </nav>;
}
