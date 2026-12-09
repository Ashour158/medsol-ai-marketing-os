"use client";
import {useEffect,useState} from "react";
import {WORKSPACE_TABS} from "@medsol/contracts";
import {usePilotLanguage} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {pipelinePath,type PipelineView} from "../../lib/production-pipeline";
import {CAMPAIGN_JOURNEY_STATUS,campaignJourney,journeyStepComplete} from "../../lib/campaign-journey";
import {workspaceSectionHref} from "../../lib/workspace-hubs";

export type JourneyCampaign={id:string;name:string;version?:number};
type Result={id:string;view:PipelineView|null};

export default function CampaignJourney({session,campaigns}:{session:WorkspaceSession;campaigns?:readonly JourneyCampaign[]|undefined}){
 const ar=usePilotLanguage()==="ar",permission=can(session,"campaign:view");
 const [loaded,setLoaded]=useState<readonly JourneyCampaign[]|null>(null);
 const [listFailed,setListFailed]=useState(false);
 const [chosen,setChosen]=useState("");
 const [result,setResult]=useState<Result|null>(null);
 useEffect(()=>{
  if(campaigns||!permission)return;
  let active=true;
  void apiJson<JourneyCampaign[]>("campaigns").then(
   rows=>{if(active)setLoaded(rows);},
   ()=>{if(active)setListFailed(true);},
  );
  return()=>{active=false;};
 },[campaigns,permission,session.organizationId,session.userId]);
 const list=campaigns??loaded;
 const selected=list?.find(campaign=>campaign.id===chosen)??list?.[0];
 const selectedId=selected?.id,version=selected?.version;
 useEffect(()=>{
  if(!selectedId||!permission)return;
  let active=true;
  void apiJson<PipelineView>(pipelinePath(selectedId)).then(
   view=>{if(active)setResult({id:selectedId,view:view.campaign.id===selectedId?view:null});},
   ()=>{if(active)setResult({id:selectedId,view:null});},
  );
  return()=>{active=false;};
 },[selectedId,version,permission,session.organizationId,session.userId]);
 if(!permission)return null;
 const ready=result?.id===selectedId?result?.view:undefined;
 const steps=ready?campaignJourney(ready):[];
 const complete=steps.filter(step=>journeyStepComplete(step.state)).length;
 const next=steps.find(step=>!journeyStepComplete(step.state)&&step.state!=="UNAVAILABLE");
 const roleAction=can(session,"campaign:edit")?(ar?"خطّط لحملة":"Plan a campaign"):(ar?"افتح الحملات":"Open campaigns");
 const number=new Intl.NumberFormat(ar?"ar":"en");
 return <section className="ui-card ws-campaign-journey" aria-label={ar?"رحلة الحملة":"Campaign journey"}>
  <div className="ws-campaign-journey-heading">
   <h2>{ar?"رحلة الحملة":"Campaign journey"}</h2>
   {selected&&list&&list.length>1&&<label>{ar?"الحملة":"Campaign"}
    <select value={selectedId} onChange={event=>setChosen(event.target.value)}>
     {list.map(campaign=><option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
    </select>
   </label>}
  </div>
  {!list&&!listFailed&&<p role="status">{ar?"جارٍ تحميل الحملات…":"Loading campaigns…"}</p>}
  {listFailed&&<p role="alert">{ar?"تعذّر تحميل الحملات.":"Campaigns could not be loaded."}</p>}
  {list&&!selected&&<div className="ui-empty">
   <p>{ar?"تابع تقدم الحملة من الموجز حتى التقرير بعد اختيار حملة.":"Choose a campaign to follow its work from brief through report."}</p>
   <a className="ui-btn" href={workspaceSectionHref("campaigns")}>{roleAction}</a>
  </div>}
  {selected&&ready===undefined&&<p role="status">{ar?"جارٍ تحميل مراحل الحملة…":"Loading campaign stages…"}</p>}
  {selected&&ready===null&&<p role="alert">{ar?"تعذّر تحميل مراحل الحملة.":"Campaign stages could not be loaded."}</p>}
  {ready&&<>
   <p className="ui-hint">{ready.campaign.name} · {ar?"المراحل المكتملة":"Stages complete"} {number.format(complete)}/{number.format(steps.length)}</p>
   <progress value={complete} max={steps.length} aria-label={ar?"المراحل المكتملة":"Stages complete"}/>
   <ol className="ws-journey-steps">
    {steps.map(step=>{
     const label=ar?step.labelAr:step.label;
     const reportFallback=step.id==="report"&&!can(session,"budget:view");
     const tab=reportFallback?"reports":step.tab;
     const required=WORKSPACE_TABS.find(item=>item.id===tab)?.requiredPermission;
     const link=required&&can(session,required);
     const status=CAMPAIGN_JOURNEY_STATUS[step.state][ar?1:0];
     const reason=ar?step.reasonAr:step.reason;
     return <li key={step.id} aria-current={step.id===next?.id?"step":undefined} data-state={step.state}>
      {link?<a href={workspaceSectionHref(tab,reportFallback?undefined:"view" in step?step.view:undefined)}>{label}</a>:<strong>{label}</strong>}
      <span>{status}</span>
      <small>{ar?step.ownerAr:step.owner}</small>
      {reason&&<small>{reason}</small>}
     </li>;
    })}
   </ol>
  </>}
 </section>;
}
