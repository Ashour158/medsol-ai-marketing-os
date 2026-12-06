"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import OperationsConsole from "../../app/operations-console";

export default function OperationsWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <OperationsConsole identity={identity} onRunSelected={id=>{window.location.assign("/app/agents?run="+encodeURIComponent(id));}}/>;
}
