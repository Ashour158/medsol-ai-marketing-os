"use client";
// Blueprint: WF114 (Part XVIII). "My targets": what this role must deliver in the current period, from the approved yearly plan.
// Counts come from real content drafts; channels with no draft output are shown as not measured, never as progress.
import {useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {CADENCE_LABEL,ROLE_LABEL} from "../../lib/annual-plan-form";
import {CHANNEL_LABEL,PERIOD_LABEL,STATE_LABEL,approvedPercent,byAttention,targetState,type TargetProgress} from "../../lib/my-targets";

type Data={year:number;planStatus:string|null;seesAll:boolean;targets:TargetProgress[]};
export default function MyTargets({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),allowed=can(session,"tasks:view");
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState("");
 useEffect(()=>{if(!allowed)return;let live=true;
  apiJson<Data>("annual-plan/my-targets").then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e instanceof Error?e.message:"Could not load your targets.");});
  return()=>{live=false;};},[allowed]);
 if(!allowed)return null;
 if(error)return <section className="alpha-card"><h3>{tr("My targets")}</h3><p role="alert">{tr(error)}</p></section>;
 if(!data)return <section className="alpha-card" aria-busy="true"><h3>{tr("My targets")}</h3><p>{tr("Loading your targets…")}</p></section>;
 if(!data.targets.length)return <section className="alpha-card"><h3>{tr("My targets")}</h3>
  <p className="ui-empty">{data.planStatus==="APPROVED"?tr("The approved plan has no targets for your role."):tr("Targets appear here once the yearly plan is approved.")}</p></section>;
 return <section className="alpha-card"><h3>{tr("My targets")} — {data.year}</h3>
  <p className="ui-help">{tr("Counted from content drafts. Channels without drafts are not measured.")}</p>
  <ul className="ui-list">{byAttention(data.targets).map(p=>{const s=targetState(p),pct=approvedPercent(p),t=p.target;
   return <li key={t.roleKey+t.channel+t.deliverable}>
    <strong>{tr(CHANNEL_LABEL[t.channel]??t.channel)}</strong> — {t.count} {tr(CADENCE_LABEL[t.cadence])} · {tr(PERIOD_LABEL[t.cadence])}
    {data.seesAll&&<> · {tr(ROLE_LABEL[t.roleKey]??t.roleKey)}</>}
    <span> — {tr(STATE_LABEL[s])}</span>
    {p.measured&&<span> ({p.approved} {tr("approved")}, {p.drafted} {tr("drafted")}, {p.remaining} {tr("to go")+(pct!==null?" · "+pct+"%":"")})</span>}
   </li>;})}</ul></section>;
}
