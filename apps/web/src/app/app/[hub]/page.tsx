import {notFound,redirect} from "next/navigation";
import {resolveWorkspaceRoute} from "../../../lib/workspace-hubs";
import WorkspaceShell from "../workspace-shell";

export default async function WorkspaceHubPage({params,searchParams}:{
 params:Promise<{hub:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>;
}){
 const {hub}=await params;
 const query=await searchParams;
 const route=resolveWorkspaceRoute(hub,query);
 if(!route)notFound();
 if("redirectTo" in route)redirect(route.redirectTo);
 // The OIDC callback redirects to /?auth_error=<code>; the root page forwards it here.
 // Nothing showed it until this page read it, so a failed sign-in explained itself to nobody.
 const raw=query.auth_error;
 const authError=typeof raw==="string"&&/^[a-z_]{1,40}$/.test(raw)?raw:null;
 return <WorkspaceShell key={route.hub.id} hub={route.hub} section={route.section} authError={authError}/>;
}
