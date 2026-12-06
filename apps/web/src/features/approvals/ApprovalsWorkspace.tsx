"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import ApprovalsInbox from "./ApprovalsInbox";
import {ApprovalCover} from "../organization";

export default function ApprovalsWorkspace({session}:{session:WorkspaceSession}){
 const approver=!session.brandScoped&&(can(session,"campaign:approve")||can(session,"creative:approve")||can(session,"approvals:decide"));
 return <><ApprovalsInbox session={session}/>{approver&&<ApprovalCover session={session}/>}</>;
}
