"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import UgcRights from "./UgcRights";
import RightsUsage from "../rendering/RightsUsage";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function UgcWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="teal" ariaLabel="UGC views" sections={[
  {id:"rights",label:"Rights",render:()=><UgcRights session={session}/>},
  {id:"usage",label:"Usage",render:()=><RightsUsage session={session}/>},
 ]}/>;
}
