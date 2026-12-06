"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import GoalsAndKpis from "./GoalsAndKpis";
import CustomKpis from "../configuration-k10/CustomKpis";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function GoalsWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="ochre" ariaLabel="Goal views" sections={[
  {id:"goals",label:"Goals",render:()=><GoalsAndKpis session={session}/>},
  {id:"custom",label:"Custom KPIs",render:()=><CustomKpis session={session}/>},
 ]}/>;
}
