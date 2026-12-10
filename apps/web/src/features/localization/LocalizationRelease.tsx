"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ContentLifecyclePanel from "../repurposing/ContentLifecyclePanel";
export default function LocalizationRelease({session}:{session:WorkspaceSession}){
 return <ContentLifecyclePanel session={session} kind="localization"/>;
}
