"use client";
import {WORKSPACE_TABS} from "@medsol/contracts";
import {useX2} from "../../lib/x2-events-field";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {Feedback} from "../events/X2Fields";
import {usePilotMessages} from "../../lib/pilot-messages";

export default function WorkspaceUsageReport({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const stageLabels:Record<string,string>={
  onboarding:tr("Tenant onboarding"),campaign:tr("First campaign"),approval:tr("First approved campaign"),scheduled:tr("First scheduled post"),
 };
 const allowed=can(session,"reports:view");
 const data=useX2<{enabled:boolean;usage:{day:string;tabId:string;opens:number}[];funnel?:{id:string;reached:boolean;day:string|null}[]}>("workspace/usage",allowed);
 if(!allowed)return null;
 return <section className="alpha-card">
  <h3>{tr("Workspace usage")}</h3>
  <p>{tr("Internal tab opens by UTC day over the past 30 days.")}</p>
  <Feedback {...data}/>
  {data.data&&!data.data.enabled&&<p>{tr("Collection is off. An administrator can change it in Settings.")}</p>}
  {!!data.data?.funnel?.length&&<section>
   <h4>{tr("Pilot activation")}</h4><p>{tr("Tenant milestones recorded by the workspace. Scheduled posts remain internal plans.")}</p>
   <ol>{data.data.funnel.map(stage=><li key={stage.id}>{stageLabels[stage.id]} · {stage.reached?stage.day:tr("Not reached")}</li>)}</ol>
  </section>}
  {data.data?.usage.length===0&&<p className="ui-empty">{tr("No workspace opens recorded.")}</p>}
  {!!data.data?.usage.length&&<table className="alpha-table">
   <thead><tr><th>{tr("Day")}</th><th>{tr("Workspace")}</th><th>{tr("Opens")}</th></tr></thead>
   <tbody>{data.data.usage.map(row=><tr key={row.day+"-"+row.tabId}>
    <td>{row.day}</td><td>{WORKSPACE_TABS.find(tab=>tab.id===row.tabId)?.label??row.tabId}</td><td>{row.opens}</td>
   </tr>)}</tbody>
  </table>}
 </section>;
}
