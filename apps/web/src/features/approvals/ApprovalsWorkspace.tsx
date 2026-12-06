"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import ApprovalsInbox from "./ApprovalsInbox";
import {ApprovalCover} from "../organization";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function ApprovalsWorkspace({session}:{session:WorkspaceSession}){
 const approver=!session.brandScoped&&(can(session,"campaign:approve")||can(session,"creative:approve")||can(session,"approvals:decide"));
 return <SectionTabs tone="coral" ariaLabel="Approval views" sections={[
  {id:"queue",label:"Queue",render:()=><ApprovalsInbox session={session}/>},
  {id:"cover",label:"Cover",visible:approver,render:()=><ApprovalCover session={session}/>},
 ]}/>;
}
