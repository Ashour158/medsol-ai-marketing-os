"use client";
import {useRef,useState} from "react";
import {apiJson} from "../../lib/workspace-session";
import {loopHref} from "../../lib/daily-loop";
import {handoffFailure,handoffMove,handoffNotice,type Handoff} from "../../lib/launch-handoff";
import {usePilotMessages} from "../../lib/pilot-messages";

export default function CampaignHandoff({state,visible,canEdit}:{state:Handoff;visible:Set<string>;canEdit:boolean}){
 const tr=usePilotMessages(),id=state.campaignId;
 const move=handoffMove(state,canEdit),notice=handoffNotice(state);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const pending=useRef<{key:string;commandId:string}|null>(null);
 const tab=state.nextAction?.tab;
 const link=tab&&visible.has(tab)?tab:visible.has("campaigns")?"campaigns":null;
 async function submit(){
  if(!move||busy)return;
  setBusy(true);setMessage("");
  try{
   const key=id+"/"+move.route+"/"+(move.to??"");
   if(pending.current?.key!==key)pending.current={key,commandId:crypto.randomUUID()};
   const result=await apiJson<Handoff>("launch-spine/"+id+"/"+move.route,{
    method:"POST",body:{commandId:pending.current.commandId,...(move.to?{to:move.to}:{})}
   });
   if(result.campaignId!==id||result.simulated!==true)throw Error();
   pending.current=null;
  }catch(error){
   setMessage(handoffFailure(error,id));
  }finally{
   window.dispatchEvent(new Event("loop-change"));
   window.dispatchEvent(new Event("campaign-handoff"));
   setBusy(false);
  }
 }
 return <>
  <strong>{tr(state.statusLabel)}</strong>
  <span className="loop-hint">{tr("Simulated only. Nothing is published or sent.")}</span>
  {notice&&<span role="status">{tr(notice)}</span>}
  {!notice&&canEdit&&state.nextAction&&<span>{tr(state.nextAction.text)}</span>}
  {link&&state.status!=="ARCHIVED"&&<a className="ui-btn" href={loopHref(link,id,link==="approvals"?state.approval?.id:"")}>{tr(link==="approvals"?"Open approvals":"Open workspace")}</a>}
  {move&&<button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void submit()}>{tr(move.label)}</button>}
  {message&&<span role="alert">{tr(message)}</span>}
 </>;
}
