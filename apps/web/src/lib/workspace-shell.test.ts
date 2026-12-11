import {describe,expect,it} from "vitest";
import {defaultTabLayout,validateTabLayout,ROLE_TEMPLATES} from "@medsol/contracts";
import {buildSession,groupTabs,tabAccess,firstTab,moveTab,setTabEnabled,renameTab,setRolePins,parseLayoutResponse,isMe} from "./workspace-shell";
import {visibleTabs} from "@medsol/contracts";

const me={userId:"u1",organizationId:"org-a",email:"a@example.com",role:"MARKETING_MANAGER"};
describe("K1 workspace shell",()=>{
 it("uses server permissions only for the same user and tenant, and never invents them",()=>{
  const server=buildSession(me,{userId:"u1",organizationId:"org-a",permissions:["calendar:view","made:up"],roleKey:"custom"});
  expect([server.permissionSource,server.permissions,server.roleKey]).toEqual(["SERVER",["calendar:view"],"custom"]);
  // No answer and an unusable answer yield no permissions and are reported as no answer.
  for(const answer of [null,{} as never,{userId:"u1",organizationId:"org-a",permissions:"nope"} as never]){
   const session=buildSession(me,answer as never);
   expect([session.permissionSource,session.permissions,session.roleKey]).toEqual(["NO_ANSWER",[],undefined]);
   expect(session.brandScoped).toBeUndefined();
  }
  // An answer about somebody else is a different fact and says so, in either direction.
  for(const answer of [{userId:"u1",organizationId:"org-b",permissions:["users:manage"]},{userId:"u2",organizationId:"org-a",permissions:["users:manage"]}]){
   const session=buildSession(me,answer);
   expect([session.permissionSource,session.permissions]).toEqual(["WRONG_SUBJECT",[]]);
  }
  // A role string is not an authorization decision: an ADMIN gets nothing without a server answer.
  expect(buildSession({...me,role:"ADMIN"},null).permissions).toEqual([]);
  expect(isMe({...me,userId:"bad id!"})).toBe(false);
 });
 it("keeps a brand-scoped session distinct from an unverified one",()=>{
  const scoped=buildSession(me,{userId:"u1",organizationId:"org-a",permissions:["calendar:view"],roleKey:"custom",brandScope:["brand-1"]});
  expect([scoped.permissionSource,scoped.brandScoped]).toEqual(["SERVER",true]);
  const unverified=buildSession(me,null);
  expect([unverified.permissionSource,unverified.brandScoped]).toEqual(["NO_ANSWER",undefined]);
 });
 it("explains forbidden, disabled and unknown tabs and picks a first tab",()=>{
  const viewer=buildSession(me,{userId:"u1",organizationId:"org-a",permissions:[...ROLE_TEMPLATES.find(r=>r.key==="viewer")!.permissions]});
  expect(tabAccess("settings",viewer,defaultTabLayout())).toEqual({state:"FORBIDDEN",permission:"settings:view",label:"Settings"});
  expect(tabAccess("nope",viewer,defaultTabLayout()).state).toBe("UNKNOWN");
  const off=setTabEnabled(defaultTabLayout(),"calendar",false);
  expect(tabAccess("calendar",viewer,off).state).toBe("DISABLED");
  expect(tabAccess("calendar",viewer,defaultTabLayout()).state).toBe("OK");
  expect(firstTab(viewer,defaultTabLayout())).toBe("home");
 });
 it("groups tabs in product order with pinned tabs first",()=>{
  const admin=ROLE_TEMPLATES.find(r=>r.key==="org-admin")!.permissions;
  const layout=setRolePins(defaultTabLayout(),"org-admin",["reports"]);
  const groups=groupTabs(visibleTabs(admin,layout,"org-admin"));
  expect(groups[0]).toMatchObject({group:"Pinned"});
  expect(groups[0]!.tabs.map(t=>t.id)).toEqual(["reports"]);
  expect(groups.map(g=>g.group).slice(1,3)).toEqual(["Home","Plan"]);
 });
 it("editor operations always produce a valid layout and never disable locked tabs",()=>{
  let l=defaultTabLayout();
  l=moveTab(l,"strategy",-1);
  const plan=l.entries.filter(e=>["calendar","campaigns","strategy","budget"].includes(e.tabId)).map(e=>e.tabId);
  expect(plan.indexOf("strategy")).toBeLessThan(plan.indexOf("campaigns"));
  l=setTabEnabled(l,"settings",false);
  expect(l.entries.find(e=>e.tabId==="settings")!.enabled).toBe(true);
  l=renameTab(l,"calendar","Moments");
  expect(l.entries.find(e=>e.tabId==="calendar")!.label).toBe("Moments");
  l=renameTab(l,"calendar","");
  expect(l.entries.find(e=>e.tabId==="calendar")!.label).toBeUndefined();
  expect(validateTabLayout(l).ok).toBe(true);
 });
 it("rejects layout responses for another tenant or claiming permissions",()=>{
  expect(parseLayoutResponse({organizationId:"org-b",layout:defaultTabLayout(),version:3,grantsPermissions:false},"org-a").version).toBe(0);
  expect(parseLayoutResponse({organizationId:"org-a",layout:defaultTabLayout(),version:3,grantsPermissions:true},"org-a").version).toBe(0);
  expect(parseLayoutResponse({organizationId:"org-a",layout:defaultTabLayout(),version:3,grantsPermissions:false},"org-a").version).toBe(3);
 });
});
