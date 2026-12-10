"use client";
import type {VisibleTab} from "@medsol/contracts";
import {automationLinks} from "../../lib/workspace-experience";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {WorkspaceSession} from "../../lib/workspace-session";

export default function SettingsHub({tabs,session}:{
 tabs:readonly VisibleTab[];session:WorkspaceSession;
}){
 const tr=usePilotMessages();
 return <section aria-labelledby="automation-heading">
  <h2 id="automation-heading">{tr("Rules and schedules")}</h2>
  <p>{tr("Open the control you need to review or change.")}</p>
  <ul className="ws-automation-grid">
   {automationLinks(tabs,session).map(link=><li className="alpha-card" key={link.tab}>
    <h3><a href={link.href}>{tr(link.label)}</a></h3>
    <p>{tr(link.description)}</p>
   </li>)}
  </ul>
 </section>;
}
