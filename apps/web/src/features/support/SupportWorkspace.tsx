"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SupportDesk from "./SupportDesk";
import SupportDepth from "./SupportDepth";

export default function SupportWorkspace({session}:{session:WorkspaceSession}){
 return <><SupportDesk session={session}/><SupportDepth session={session}/></>;
}
