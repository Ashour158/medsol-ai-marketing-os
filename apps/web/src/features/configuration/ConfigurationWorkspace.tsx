"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ConfigurationCenter from "./ConfigurationCenter";
import KitLifecycle from "./KitLifecycle";
import ImportWizard from "./ImportWizard";
import ConfigReleaseControls from "../configuration-k10/ConfigReleaseControls";
import CustomFieldValues from "../configuration-k10/CustomFieldValues";

export default function ConfigurationWorkspace({session}:{session:WorkspaceSession}){
 return <><ConfigurationCenter session={session}/><KitLifecycle session={session}/><ImportWizard session={session}/><ConfigReleaseControls session={session}/><CustomFieldValues session={session}/></>;
}
