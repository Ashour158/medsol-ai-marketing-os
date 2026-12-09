import {describe,expect,it} from "vitest";
import {ROLE_TEMPLATES} from "./access-catalog.js";
import {validateSetting} from "./launch-settings.js";
import {WORKSPACE_HUBS,WORKSPACE_TABS} from "./workspace-tabs.js";

describe("workspace hubs",()=>{
 it("organizes all 56 workspaces into eight hubs with no duplicated or unknown sections",()=>{
  expect(WORKSPACE_HUBS.map(hub=>hub.id)).toEqual(["home","plan","create","review","publish","insights","knowledge","settings"]);
  const owners=WORKSPACE_TABS.map(tab=>tab.id).sort();
  const sections=WORKSPACE_HUBS.flatMap(({sections})=>sections).sort();
  expect(owners).toHaveLength(56);
  expect(sections).toEqual(owners);
  for(const hub of WORKSPACE_HUBS)expect([hub.label,hub.labelAr,hub.icon].every(Boolean)).toBe(true);
 });
 it("uses the approved Settings owners, including the current preferences and navigation controls",()=>{
  const settings=WORKSPACE_HUBS.find(hub=>hub.id==="settings");
  expect(settings?.automation).toMatchObject({id:"automation",after:"rules"});
  expect(settings?.sections).toEqual([
   "company","users","settings","rules","tab-management","integrations","configuration","audit","quality","operations","acceptance",
  ]);
 });
 it("gives each template an ordered hub preference and up to four unique queue cards",()=>{
  const hubs:readonly string[]=WORKSPACE_HUBS.map(hub=>hub.id);
  for(const role of ROLE_TEMPLATES){
   expect(role.workspace.hubOrder[0],role.key).toBe("home");
   expect(role.workspace.hubOrder.every(id=>hubs.includes(id)),role.key).toBe(true);
   expect(new Set(role.workspace.hubOrder).size,role.key).toBe(role.workspace.hubOrder.length);
   expect(role.workspace.queue.length,role.key).toBeGreaterThan(0);
   expect(role.workspace.queue.length,role.key).toBeLessThanOrEqual(4);
   expect(new Set(role.workspace.queue).size,role.key).toBe(role.workspace.queue.length);
  }
 });
 it("validates the audited company order and personal pins against the workspace catalog",()=>{
  expect(validateSetting("org.workspaceHubOrder",["review","plan"])).toEqual({ok:true,value:["review","plan"]});
  expect(validateSetting("org.workspaceHubOrder",["review","review"]).ok).toBe(false);
  expect(validateSetting("user.pinnedWorkspaceSections",["brand","calendar"]).ok).toBe(true);
  expect(validateSetting("user.pinnedWorkspaceSections",["fake"]).ok).toBe(false);
 });
});
