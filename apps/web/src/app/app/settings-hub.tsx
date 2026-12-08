"use client";
import type {ReactNode} from "react";
import type {VisibleTab} from "@medsol/contracts";
import {automationLinks,settingsSections,workspaceHref} from "../../lib/workspace-experience";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import type {WorkspaceSession} from "../../lib/workspace-session";

export default function SettingsHub({tabs,session,active,children}:{
 tabs:readonly VisibleTab[];session:WorkspaceSession;active:string;children:ReactNode;
}){
 const tr=usePilotMessages(),ar=usePilotLanguage()==="ar";
 const links=automationLinks(tabs,session);
 return <div className="ws-settings-hub">
  <nav className="ws-settings-nav ws-no-print" aria-label={tr("Settings sections")}>
   {settingsSections(tabs).map(section=><div key={section.label}>
    <h2>{tr(section.label)}</h2>
    {section.tabs.map(tab=><a className="ws-area-link" key={tab.id} href={workspaceHref(tab)}
     aria-current={active===tab.id?"page":undefined}>{ar?tab.labelAr:tab.label}</a>)}
   </div>)}
   {links.length>0&&<div>
    <h2>{tr("Automation")}</h2>
    <a className="ws-area-link" href="/app/settings?panel=automation"
     aria-current={active==="automation"?"page":undefined}>{tr("Rules and schedules")}</a>
   </div>}
  </nav>
  <div className="ws-settings-main">
   {active==="automation"?<section aria-labelledby="automation-heading">
    <h2 id="automation-heading">{tr("Rules and schedules")}</h2>
    <p>{tr("Open the control you need to review or change.")}</p>
    <ul className="ws-automation-grid">
     {links.map(link=><li className="alpha-card" key={link.tab}>
      <h3><a href={link.href}>{tr(link.label)}</a></h3>
      <p>{tr(link.description)}</p>
     </li>)}
    </ul>
   </section>:children}
  </div>
 </div>;
}
