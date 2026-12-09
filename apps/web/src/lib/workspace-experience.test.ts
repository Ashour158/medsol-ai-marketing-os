import {describe,expect,it} from "vitest";
import {visibleTabs,type PermissionId} from "@medsol/contracts";
import {approvalQueue,briefQueueCount,visibleHomeQueues} from "./workspace-queues";
import {automationLinks,homeFlow} from "./workspace-experience";

const session=(permissions:PermissionId[])=>({userId:"user",organizationId:"org",email:"user@example.invalid",role:"VIEWER",permissions});

describe("workspace experience",()=>{
 it("limits working actions and automation controls to the current role's permissions",()=>{
  const viewer=session(["dashboard:view","company:view","workflow:view","reports:view"]);
  const tabs=visibleTabs(viewer.permissions);
  expect(homeFlow("marketing-director").title).toBe("Marketing leadership desk");
  expect(automationLinks(tabs,viewer)).toEqual([]);
  const planner=session(["tasks:view","tasks:manage","reports:view","reports:manage"]);
  expect(automationLinks(visibleTabs(planner.permissions),planner).map(link=>link.href)).toEqual([
   "/app/plan?section=tasks&view=plan","/app/insights?section=reports",
  ]);
 });
 it("preserves queue age, deadline and pagination and filters hidden destinations",()=>{
  expect(approvalQueue([
   {createdAt:"2026-12-07T11:00:00Z",scopeExpiresAt:"2026-12-10T11:00:00Z"},
   {createdAt:"2026-12-04T11:00:00Z",scopeExpiresAt:"2026-12-09T11:00:00Z"},
  ],"cursor")).toEqual({count:2,capped:true,oldest:"2026-12-04T11:00:00Z",deadline:"2026-12-09T11:00:00Z"});
  expect(visibleHomeQueues(["my-tasks","returned-drafts","kpi-alerts"],new Set(["inbox","goals"]))).toEqual(["returned-drafts","kpi-alerts"]);
  expect(briefQueueCount("setup",null)).toBeNull();
  expect(briefQueueCount("setup",[])).toMatchObject({count:0});
 });
});
