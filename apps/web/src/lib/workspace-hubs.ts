import {WORKSPACE_HUBS,type VisibleTab,type WorkspaceHub,type WorkspaceHubId} from "@medsol/contracts";

const hubsById=new Map<string,WorkspaceHub>(WORKSPACE_HUBS.map(hub=>[hub.id,hub]));
const hubsBySection=new Map<string,WorkspaceHub>(
 WORKSPACE_HUBS.flatMap(hub=>hub.sections.map(section=>[section,hub] as const)),
);
const settingsHub=WORKSPACE_HUBS.find(hub=>hub.id==="settings")!;

export const hubForSection=(section:string)=>section===settingsHub.automation.id?settingsHub:hubsBySection.get(section);
export const workspaceHubHref=(hub:WorkspaceHubId)=>"/app/"+hub;

export function workspaceSectionHref(section:string,view?:string){
 const hub=hubForSection(section);
 if(!hub)return "/app/home";
 const query=new URLSearchParams({section});
 if(view)query.set("view",view);
 return workspaceHubHref(hub.id)+"?"+query;
}

export type HubSection=Pick<VisibleTab,"id"|"label"|"labelAr">;

export function visibleHubSections(hub:WorkspaceHub,tabs:readonly VisibleTab[],automationAllowed:boolean):HubSection[]{
 const visible=new Map(tabs.map(tab=>[tab.id,tab]));
 return hub.sections.flatMap((id):HubSection[]=>{
  const tab=visible.get(id);
  const sections:HubSection[]=tab?[tab]:[];
  if(hub.id==="settings"&&id===hub.automation.after&&automationAllowed){
   sections.push(hub.automation);
  }
  return sections;
 });
}

export function orderedWorkspaceHubs(preferred:readonly string[]){
 return [...new Set([...preferred,...WORKSPACE_HUBS.map(hub=>hub.id)])].flatMap(id=>hubsById.get(id)??[]);
}

export function visibleWorkspaceHubs(tabs:readonly VisibleTab[],automationAllowed:boolean,preferred:readonly string[]=[]){
 return orderedWorkspaceHubs(preferred).flatMap(hub=>{
  const sections=visibleHubSections(hub,tabs,automationAllowed);
  return sections.length?[{hub,sections}]:[];
 });
}

export function defaultHubSection(hub:WorkspaceHub,sections:readonly HubSection[]){
 return sections.find(section=>section.id===hub.id)?.id??sections[0]?.id;
}

type RouteQuery=Readonly<Record<string,string|string[]|undefined>>;
type WorkspaceRoute={hub:WorkspaceHub;section?:string}|{redirectTo:string};

const pathId=/^[a-z][a-z0-9-]{0,40}$/;

function legacyLink(hub:WorkspaceHub,section:string,query:RouteQuery){
 const params=new URLSearchParams({section});
 for(const [key,value] of Object.entries(query)){
  if(value===undefined)continue;
  const nextKey=key==="section"?"view":key;
  for(const item of Array.isArray(value)?value:[value])params.append(nextKey,item);
 }
 return workspaceHubHref(hub.id)+"?"+params;
}

export function resolveWorkspaceRoute(path:string,query:RouteQuery):WorkspaceRoute|null{
 const hub=hubsById.get(path);
 const legacyHub=hubForSection(path);
 if(!hub)return legacyHub?{redirectTo:legacyLink(legacyHub,path,query)}:null;
 const {panel,...queryWithoutPanel}=query;
 const section=query.section;
 if(hub.id==="settings"&&typeof panel==="string"&&hubForSection(panel)?.id===hub.id){
  return {redirectTo:legacyLink(hub,panel,queryWithoutPanel)};
 }
 if(typeof section!=="string"||!pathId.test(section))return {hub};
 if(hubForSection(section)?.id===hub.id)return {hub,section};
 if(path==="knowledge")return {redirectTo:legacyLink(hub,path,query)};
 return {hub};
}
