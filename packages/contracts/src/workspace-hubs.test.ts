import {describe,expect,it} from "vitest";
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
});
