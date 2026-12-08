"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CampaignReadinessBoard from "../../app/campaign-readiness-board";

const NATIVE_WORKSPACES:Readonly<Record<string,string>>={
 portfolio:"campaigns",journey:"journey",creative:"creative",social:"social",email:"email",
 "agent-brain":"agents","workflow-studio":"workflows","moments-calendar":"calendar",
 approvals:"approvals",strategy:"strategy",performance:"performance","readiness-board":"readiness",
 operations:"operations",integrations:"integrations",
};

export default function ReadinessWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <CampaignReadinessBoard identity={identity} onNavigate={id=>{window.location.assign("/app/"+(NATIVE_WORKSPACES[id]??"journey"));}} onOpenCampaign={id=>{window.location.assign("/app/journey?campaign="+encodeURIComponent(id));}}/>;
}
