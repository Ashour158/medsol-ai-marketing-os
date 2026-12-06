"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CreativeGovernanceStudio from "../../app/creative-governance-studio";
import RepurposingBoard from "./RepurposingBoard";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";
import {usePilotMessages} from "../../lib/pilot-messages";

export default function CreativeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 const tr=usePilotMessages();
 return <div className="ui-page"><header className="ui-page-head"><div><h2>{tr("Creative studio")}</h2><p className="ui-lead">{tr("Creative assets with exact, version-bound approvals.")}</p></div></header><SectionTabs tone="teal" ariaLabel="Creative views" sections={[
  {id:"studio",label:"Studio",render:()=><CreativeGovernanceStudio identity={identity} managed/>},
  {id:"repurpose",label:"Repurpose",render:()=><RepurposingBoard session={session}/>},
 ]}/></div>;
}
