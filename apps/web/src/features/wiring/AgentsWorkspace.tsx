"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import BrainWiring from "./BrainWiring";
import TeamBuilder from "../studio/TeamBuilder";
import {AgentSla} from "../organization";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function AgentsWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="plum" ariaLabel="Agent views" sections={[
  {id:"brains",label:"Brains",render:()=><BrainWiring session={session}/>},
  {id:"teams",label:"Teams",render:()=><TeamBuilder session={session}/>},
  {id:"sla",label:"SLA",render:()=><AgentSla session={session}/>},
 ]}/>;
}
