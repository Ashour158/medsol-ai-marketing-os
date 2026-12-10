import {describe,expect,it} from "vitest";
import {defaultTabLayout,visibleTabs} from "@medsol/contracts";
import {defaultHubSection,hubForSection,resolveWorkspaceRoute,visibleWorkspaceHubs,workspaceSectionHref} from "./workspace-hubs";

describe("workspace hub navigation",()=>{
 it("routes legacy links with an inner view and preserves other parameters",()=>{
  expect(resolveWorkspaceRoute("email",{section:"journeys",filter:["one","two"]})).toEqual({
   redirectTo:"/app/create?section=email&view=journeys&filter=one&filter=two",
  });
  expect(resolveWorkspaceRoute("settings",{panel:"company"})).toEqual({redirectTo:"/app/settings?section=company"});
  expect(resolveWorkspaceRoute("company",{panel:"address"})).toEqual({redirectTo:"/app/settings?section=company&panel=address"});
  expect(resolveWorkspaceRoute("settings",{panel:"automation"})).toEqual({redirectTo:"/app/settings?section=automation"});
  expect(resolveWorkspaceRoute("knowledge",{section:"library"})).toEqual({redirectTo:"/app/knowledge?section=knowledge&view=library"});
  expect(resolveWorkspaceRoute("settings",{section:"users"})).toMatchObject({hub:{id:"settings"},section:"users"});
  expect(resolveWorkspaceRoute("plan",{section:"approvals"})).toEqual({hub:hubForSection("campaigns")});
  expect(resolveWorkspaceRoute("unknown",{})).toBeNull();
  expect(workspaceSectionHref("tasks","plan")).toBe("/app/plan?section=tasks&view=plan");
 });
 it("keeps disabled and forbidden sections out of hubs and keeps Settings controls permission-filtered",()=>{
  const layout=defaultTabLayout();
  const campaigns=layout.entries.find(entry=>entry.tabId==="campaigns")!;
  campaigns.enabled=false;
  const tabs=visibleTabs(["dashboard:view","company:view","campaign:view"],layout);
  const visible=visibleWorkspaceHubs(tabs,false);
  expect(visible.map(({hub})=>hub.id)).toEqual(["home","plan","insights","settings"]);
  expect(visible.find(({hub})=>hub.id==="plan")?.sections.map(s=>s.id)).toEqual(["readiness","journey"]);
  const settings=visible.find(({hub})=>hub.id==="settings")!;
  expect(settings.sections.map(s=>s.id)).toEqual(["company"]);
  expect(defaultHubSection(settings.hub,settings.sections)).toBe("company");
  expect(visibleWorkspaceHubs([],true)[0]?.sections.map(s=>s.id)).toEqual(["automation"]);
 });
});
