import WorkspaceShell from "../workspace-shell";
export default async function WorkspaceTabPage({params}:{params:Promise<{tab:string}>}){
 const {tab}=await params;
 return <WorkspaceShell tabId={/^[a-z][a-z0-9-]{0,40}$/.test(tab)?tab:"home"}/>;
}
