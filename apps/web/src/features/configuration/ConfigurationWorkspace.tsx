"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ConfigurationCenter from "./ConfigurationCenter";
import KitLifecycle from "./KitLifecycle";
import ImportWizard from "./ImportWizard";
import ConfigReleaseControls from "../configuration-k10/ConfigReleaseControls";
import CustomFieldValues from "../configuration-k10/CustomFieldValues";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function ConfigurationWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="plum" ariaLabel="Configuration views" sections={[
  {id:"center",label:"Overview",render:()=><ConfigurationCenter session={session}/>},
  {id:"kits",label:"Kits",render:()=><KitLifecycle session={session}/>},
  {id:"import",label:"Import",render:()=><ImportWizard session={session}/>},
  {id:"releases",label:"Releases",render:()=><ConfigReleaseControls session={session}/>},
  {id:"fields",label:"Custom fields",render:()=><CustomFieldValues session={session}/>},
 ]}/>;
}
