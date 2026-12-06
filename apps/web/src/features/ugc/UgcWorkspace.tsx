"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import UgcRights from "./UgcRights";
import RightsUsage from "../rendering/RightsUsage";

export default function UgcWorkspace({session}:{session:WorkspaceSession}){
 return <><UgcRights session={session}/><RightsUsage session={session}/></>;
}
