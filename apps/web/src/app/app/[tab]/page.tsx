import WorkspaceShell from "../workspace-shell";
import {isSettingsTab} from "../../../lib/workspace-experience";

export default async function WorkspaceTabPage({params,searchParams}:{
 params:Promise<{tab:string}>;searchParams:Promise<{panel?:string|string[]}>;
}){
 const {tab}=await params;
 const {panel}=await searchParams;
 const resolved=tab==="settings"&&typeof panel==="string"&&(isSettingsTab(panel)||panel==="automation")?panel:tab;
 return <WorkspaceShell tabId={/^[a-z][a-z0-9-]{0,40}$/.test(resolved)?resolved:"home"}/>;
}
