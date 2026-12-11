import {WORKSPACE_TABS,defaultTabLayout,isPermissionId,validateTabLayout,visibleTabs,
 type PermissionId,type TabGroup,type TabLayout,type VisibleTab} from "@medsol/contracts";
import type {WorkspaceSession} from "./workspace-session";

/** K1 shell logic (pure, tested). The shell only decides what to SHOW; the API decides what is allowed. */
export type Me={userId:string;organizationId:string;email:string;role:string};
export type PermissionsResponse={userId?:unknown;organizationId?:unknown;permissions?:unknown;roleKey?:unknown;brandScope?:unknown};
export type PermissionSource="SERVER"|"NO_ANSWER"|"WRONG_SUBJECT";
export interface ResolvedSession extends WorkspaceSession{permissionSource:PermissionSource}

const SAFE_ID=/^[A-Za-z0-9_@.:-]{1,320}$/;
export function isMe(v:unknown):v is Me{
 const m=v as Me;
 return !!m&&typeof m==="object"&&[m.userId,m.organizationId,m.email,m.role].every(x=>typeof x==="string"&&x.length>0&&x.length<=320)&&SAFE_ID.test(m.userId)&&SAFE_ID.test(m.organizationId);
}
/**
 * Server permissions are used only when they belong to the same verified user and tenant.
 * Otherwise the session carries no permissions at all and says so. The shell must never
 * build a role's template from a role string: a role name is not an authorization decision,
 * and rendering a template here shows screens the API will refuse.
 */
export function buildSession(me:Me,server:PermissionsResponse|null):ResolvedSession{
 const base={userId:me.userId,organizationId:me.organizationId,email:me.email,role:me.role};
 if(server&&server.userId===me.userId&&server.organizationId===me.organizationId&&Array.isArray(server.permissions)){
  const permissions=[...new Set(server.permissions.filter(isPermissionId))];
  return{...base,permissions,...(typeof server.roleKey==="string"?{roleKey:server.roleKey}:{}),...(Array.isArray(server.brandScope)?{brandScoped:true}:{}),permissionSource:"SERVER"};
 }
 // An answer about somebody else is a different fact from no answer at all, and the two
 // must not share a sentence: one is "we could not check", the other is "we checked and the
 // answer was not about you", which a user should be able to report.
 const about=server&&typeof server==="object"?server:null;
 const answeredAboutSomeoneElse=!!about&&(
  (typeof about.userId==="string"&&about.userId!==me.userId)||
  (typeof about.organizationId==="string"&&about.organizationId!==me.organizationId));
 return{...base,permissions:[],permissionSource:answeredAboutSomeoneElse?"WRONG_SUBJECT":"NO_ANSWER"};
}
export const GROUP_ORDER:readonly TabGroup[]=["Home","Plan","Create","Publish","Measure","Intelligence","Admin","Operate"];
export function groupTabs(tabs:readonly VisibleTab[]):{group:TabGroup|"Pinned";tabs:VisibleTab[]}[]{
 const pinned=tabs.filter(t=>t.pinned);
 const groups=GROUP_ORDER.map(group=>({group,tabs:tabs.filter(t=>!t.pinned&&t.group===group)})).filter(g=>g.tabs.length);
 return pinned.length?[{group:"Pinned",tabs:pinned},...groups]:groups;
}
export type TabAccess={state:"OK";tab:VisibleTab}|{state:"UNKNOWN"}|{state:"FORBIDDEN";permission:PermissionId;label:string}|{state:"DISABLED";label:string};
/** Explains why a direct URL to a tab is not shown, without leaking anything beyond the tab name. */
export function tabAccess(tabId:string,session:WorkspaceSession,layout:TabLayout,roleKey?:string):TabAccess{
 const def=WORKSPACE_TABS.find(t=>t.id===tabId);
 if(!def)return{state:"UNKNOWN"};
 if(!session.permissions.includes(def.requiredPermission))return{state:"FORBIDDEN",permission:def.requiredPermission,label:def.label};
 const tab=visibleTabs(session.permissions,layout,roleKey,session.brandScoped===true).find(t=>t.id===tabId);
 return tab?{state:"OK",tab}:{state:"DISABLED",label:def.label};
}
export function firstTab(session:WorkspaceSession,layout:TabLayout,roleKey?:string):string{
 return visibleTabs(session.permissions,layout,roleKey,session.brandScoped===true)[0]?.id??"home";
}

// ── Tab management editor operations (pure; result must still pass validateTabLayout) ──
export function completeLayout(layout:TabLayout):TabLayout{
 const have=new Map(layout.entries.map(e=>[e.tabId,e]));
 const entries=WORKSPACE_TABS.map(t=>have.get(t.id)??{tabId:t.id,enabled:t.defaultEnabled,order:t.defaultOrder});
 return{...layout,entries:entries.sort((a,b)=>a.order-b.order)};
}
export function moveTab(layout:TabLayout,tabId:string,direction:-1|1):TabLayout{
 const full=completeLayout(layout);
 const group=WORKSPACE_TABS.find(t=>t.id===tabId)?.group;
 const peers=full.entries.filter(e=>WORKSPACE_TABS.find(t=>t.id===e.tabId)?.group===group);
 const i=peers.findIndex(e=>e.tabId===tabId),j=i+direction;
 if(i<0||j<0||j>=peers.length)return full;
 const a=peers[i]!,b=peers[j]!;
 const entries=full.entries.map(e=>e.tabId===a.tabId?{...e,order:b.order}:e.tabId===b.tabId?{...e,order:a.order}:e);
 return{...full,entries:entries.sort((x,y)=>x.order-y.order)};
}
export function setTabEnabled(layout:TabLayout,tabId:string,enabled:boolean):TabLayout{
 const def=WORKSPACE_TABS.find(t=>t.id===tabId);
 if(!def||(def.locked&&!enabled))return completeLayout(layout);
 return{...completeLayout(layout),entries:completeLayout(layout).entries.map(e=>e.tabId===tabId?{...e,enabled}:e)};
}
export function renameTab(layout:TabLayout,tabId:string,label:string):TabLayout{
 const clean=label.trim();
 return{...completeLayout(layout),entries:completeLayout(layout).entries.map(e=>{
  if(e.tabId!==tabId)return e;
  const {label:_old,...rest}=e;
  return clean&&clean!==WORKSPACE_TABS.find(t=>t.id===tabId)?.label?{...rest,label:clean.slice(0,40)}:rest;
 })};
}
export function setRolePins(layout:TabLayout,roleKey:string,tabIds:readonly string[]):TabLayout{
 const pins={...(layout.rolePins??{})};
 const clean=[...new Set(tabIds)].filter(id=>WORKSPACE_TABS.some(t=>t.id===id)).slice(0,8);
 if(clean.length)pins[roleKey]=clean;else delete pins[roleKey];
 return{...completeLayout(layout),rolePins:pins};
}
export function parseLayoutResponse(v:unknown,organizationId:string):{layout:TabLayout;version:number}{
 const r=v as {organizationId?:unknown;layout?:unknown;version?:unknown;grantsPermissions?:unknown};
 if(!r||r.organizationId!==organizationId||r.grantsPermissions!==false||!Number.isInteger(r.version))return{layout:defaultTabLayout(),version:0};
 const checked=validateTabLayout(r.layout);
 return checked.ok?{layout:checked.layout,version:r.version as number}:{layout:defaultTabLayout(),version:r.version as number};
}
