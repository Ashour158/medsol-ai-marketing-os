"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import {IntegrationsOverview} from "../settings";
import ConnectionsCenter from "./ConnectionsCenter";
import IntegrationGovernanceStudio from "../../app/integration-governance-studio";

export default function IntegrationsWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><IntegrationsOverview session={session}/><ConnectionsCenter session={session}/><IntegrationGovernanceStudio identity={identity}/></div>;
}
