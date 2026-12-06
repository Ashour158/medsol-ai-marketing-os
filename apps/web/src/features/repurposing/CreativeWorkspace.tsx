"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CreativeGovernanceStudio from "../../app/creative-governance-studio";
import RepurposingBoard from "./RepurposingBoard";

export default function CreativeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><CreativeGovernanceStudio identity={identity} managed/><RepurposingBoard session={session}/></div>;
}
