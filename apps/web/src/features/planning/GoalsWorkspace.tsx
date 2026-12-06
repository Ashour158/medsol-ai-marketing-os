"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import GoalsAndKpis from "./GoalsAndKpis";
import CustomKpis from "../configuration-k10/CustomKpis";

export default function GoalsWorkspace({session}:{session:WorkspaceSession}){
 return <><GoalsAndKpis session={session}/><CustomKpis session={session}/></>;
}
