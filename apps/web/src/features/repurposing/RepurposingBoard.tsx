"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ContentLifecyclePanel from "./ContentLifecyclePanel";
export default function RepurposingBoard({session}:{session:WorkspaceSession}){
 return <ContentLifecyclePanel session={session} kind="repurposing"/>;
}
