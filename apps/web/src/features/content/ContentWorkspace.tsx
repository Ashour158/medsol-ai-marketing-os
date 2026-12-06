"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ContentStudio from "./ContentStudio";
import CopyVariants from "./CopyVariants";

export default function ContentWorkspace({session}:{session:WorkspaceSession}){
 return <><ContentStudio session={session}/><CopyVariants session={session}/></>;
}
