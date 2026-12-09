import {describe,expect,it} from "vitest";
import {visibleTabs,type PermissionId} from "@medsol/contracts";
import {automationLinks,homeFlow} from "./workspace-experience";

const session=(permissions:PermissionId[])=>({userId:"user",organizationId:"org",email:"user@example.invalid",role:"VIEWER",permissions});

describe("workspace experience",()=>{
 it("limits working actions and automation controls to the current role's permissions",()=>{
  const viewer=session(["dashboard:view","company:view","workflow:view","reports:view"]);
  const tabs=visibleTabs(viewer.permissions);
  expect(homeFlow("marketing-director",tabs).actions.map(tab=>tab.id)).toEqual(["cmo","reports"]);
  expect(automationLinks(tabs,viewer)).toEqual([]);
  const planner=session(["tasks:view","tasks:manage","reports:view","reports:manage"]);
  expect(automationLinks(visibleTabs(planner.permissions),planner).map(link=>link.href)).toEqual([
   "/app/plan?section=tasks&view=plan","/app/insights?section=reports",
  ]);
 });
});
