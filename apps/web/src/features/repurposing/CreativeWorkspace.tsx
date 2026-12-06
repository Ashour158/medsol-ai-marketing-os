"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CreativeGovernanceStudio from "../../app/creative-governance-studio";
import RepurposingBoard from "./RepurposingBoard";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function CreativeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><SectionTabs tone="teal" ariaLabel="Creative views" sections={[
  {id:"studio",label:"Studio",render:()=><CreativeGovernanceStudio identity={identity} managed/>},
  {id:"repurpose",label:"Repurpose",render:()=><RepurposingBoard session={session}/>},
 ]}/></div>;
}
