"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import PerformanceConsole from "../../app/performance-console";

export default function PerformanceWorkspace({session:_session}:{session:WorkspaceSession}){
 return <PerformanceConsole enabled={true}/>;
}
