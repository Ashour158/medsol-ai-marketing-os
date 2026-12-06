"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import {IntegrationsOverview} from "../settings";
import ConnectionsCenter from "./ConnectionsCenter";
import IntegrationGovernanceStudio from "../../app/integration-governance-studio";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function IntegrationsWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <SectionTabs tone="plum" ariaLabel="Integration views" sections={[
  {id:"overview",label:"Overview",render:()=><IntegrationsOverview session={session}/>},
  {id:"connections",label:"Connections",render:()=><ConnectionsCenter session={session}/>},
  {id:"governance",label:"Governance",render:()=><IntegrationGovernanceStudio identity={identity}/>},
 ]}/>;
}
