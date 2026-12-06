"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import MediaEditor from "./MediaEditor";
import MediaRenders from "../rendering/MediaRenders";

export default function MediaWorkspace({session}:{session:WorkspaceSession}){
 return <><MediaEditor session={session}/><MediaRenders session={session}/></>;
}
