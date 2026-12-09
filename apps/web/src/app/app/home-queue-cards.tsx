"use client";
import {useEffect,useState} from "react";
import type {HomeQueueId} from "@medsol/contracts";
import {HOME_QUEUES,briefQueueCount,type BriefQueueSection,type QueueCount} from "../../lib/workspace-queues";
import {usePilotLanguage} from "../../lib/pilot-messages";
import {workspaceSectionHref} from "../../lib/workspace-hubs";
import type {WorkspaceSession} from "../../lib/workspace-session";

export default function HomeQueueCards({ids,session,briefSections,briefFailed}:{
 ids:readonly HomeQueueId[];session:WorkspaceSession;briefSections:readonly BriefQueueSection[]|null;briefFailed:boolean;
}){
 const language=usePilotLanguage(),ar=language==="ar";
 const [stats,setStats]=useState<Partial<Record<HomeQueueId,QueueCount|null>>>({});
 useEffect(()=>{
  let active=true;
  setStats({});
  for(const id of ids){
   const queue=HOME_QUEUES[id];
   if("load" in queue)void queue.load(session).then(
    count=>{if(active)setStats(current=>({...current,[id]:count}));},
    ()=>{if(active)setStats(current=>({...current,[id]:null}));},
   );
  }
  return()=>{active=false;};
 },[ids,session]);
 if(!ids.length)return null;
 const number=new Intl.NumberFormat(language);
 const dates=new Intl.DateTimeFormat(language,{dateStyle:"medium"});
 const relative=new Intl.RelativeTimeFormat(language,{numeric:"auto"});
 return <ul className="ws-home-queues" aria-label={ar?"قائمة العمل":"Work queues"}>
  {ids.map(id=>{
   const queue=HOME_QUEUES[id];
   const count="briefSection" in queue?briefQueueCount(queue.briefSection,briefSections):stats[id];
   const loading="briefSection" in queue?!briefSections&&!briefFailed:count===undefined;
   const oldest=count?.oldest?relative.format(-Math.max(0,Math.floor((Date.now()-Date.parse(count.oldest))/86400000)),"day"):null;
   return <li key={id}><a className="sanc-kpi" href={workspaceSectionHref(queue.tab,queue.view)}>
    <span className="sanc-kpi-label">{ar?queue.labelAr:queue.label}</span>
    {count?<strong className="sanc-kpi-value">{number.format(count.count)}{count.capped?"+":""}</strong>:
     <span className="sanc-kpi-sub">{loading?(ar?"جارٍ التحميل…":"Loading…"):(ar?"غير متاح":"Unavailable")}</span>}
    {oldest&&<span className="sanc-kpi-sub">{ar?"الأقدم":"Oldest"} · {oldest}</span>}
    {count?.deadline&&<span className="sanc-kpi-sub">{ar?"الموعد الأقرب":"Earliest deadline"} · {dates.format(new Date(count.deadline))}</span>}
   </a></li>;
  })}
 </ul>;
}
