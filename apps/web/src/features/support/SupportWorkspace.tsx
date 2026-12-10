"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SupportDesk from "./SupportDesk";
import SupportDepth from "./SupportDepth";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function SupportWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="emerald" ariaLabel="Support views" sections={[
  {id:"desk",label:"Help desk",render:()=><SupportDesk session={session}/>},
  {id:"diagnostics",label:"Diagnostics",render:()=><SupportDepth session={session}/>},
 ]}/>;
}
