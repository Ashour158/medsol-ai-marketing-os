import {notFound,redirect} from "next/navigation";
import {resolveWorkspaceRoute} from "../../../lib/workspace-hubs";
import WorkspaceShell from "../workspace-shell";

export default async function WorkspaceHubPage({params,searchParams}:{
 params:Promise<{hub:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>;
}){
 const {hub}=await params;
 const route=resolveWorkspaceRoute(hub,await searchParams);
 if(!route)notFound();
 if("redirectTo" in route)redirect(route.redirectTo);
 return <WorkspaceShell key={route.hub.id} hub={route.hub} section={route.section}/>;
}
