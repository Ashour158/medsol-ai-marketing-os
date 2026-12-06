"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import BrainWiring from "./BrainWiring";
import TeamBuilder from "../studio/TeamBuilder";
import {AgentSla} from "../organization";

export default function AgentsWorkspace({session}:{session:WorkspaceSession}){
 return <><BrainWiring session={session}/><TeamBuilder session={session}/><AgentSla session={session}/></>;
}
