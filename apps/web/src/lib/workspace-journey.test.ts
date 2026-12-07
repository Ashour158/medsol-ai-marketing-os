import {describe,expect,it} from "vitest";
import {ROLE_TEMPLATES,WORKSPACE_TABS,defaultTabLayout,visibleTabs} from "@medsol/contracts";
import {
 JOURNEY_STAGES,
 LIFECYCLE_STEPS,
 TAB_HANDOFFS,
 groupTabsByJourney,
 journeyForTab,
 nextContextualStep,
 nextLifecycleStep,
 resolveThemeMode,
 searchWorkspaces,
 subGroupForTab,
 subGroupsForJourney,
 unmappedWorkspaceTabIds,
} from "./workspace-journey";
import {moveTab,setRolePins} from "./workspace-shell";

const adminPerms=ROLE_TEMPLATES.find(r=>r.key==="org-admin")!.permissions;

describe("Sanctuary workspace journey mapping",()=>{
 it("maps every single tab in WORKSPACE_TABS into exactly one of the six business areas",()=>{
  expect(unmappedWorkspaceTabIds()).toEqual([]);
  const allMapped=JOURNEY_STAGES.flatMap(s=>s.tabIds);
  expect(new Set(allMapped).size).toBe(allMapped.length);
  expect(allMapped.length).toBe(WORKSPACE_TABS.length);
 });

 it("places rebalanced tabs cleanly and maintains 100% sub-group bijection",()=>{
  const counts=Object.fromEntries(JOURNEY_STAGES.map(s=>[s.id,s.tabIds.length]));
  expect(counts).toEqual({setup:14,brand:6,marketing:16,offline:4,online:10,studios:4});

  expect(journeyForTab("users").id).toBe("setup");
  expect(journeyForTab("brand").id).toBe("brand");
  expect(journeyForTab("budget").id).toBe("marketing");
  expect(journeyForTab("approvals").id).toBe("marketing");
  expect(journeyForTab("events").id).toBe("offline");
  expect(journeyForTab("integrations").id).toBe("online");
  expect(journeyForTab("calendar").id).toBe("online");
  expect(journeyForTab("motion").id).toBe("studios");

  for(const stage of JOURNEY_STAGES){
   if(!stage.subGroups)continue;
   const flat=stage.subGroups.flatMap(sg=>sg.tabIds);
   expect(flat).toEqual([...stage.tabIds]);
   expect(new Set(flat).size).toBe(flat.length);
   for(const sg of stage.subGroups){
    expect(sg.label.trim().length).toBeGreaterThan(0);
    expect(sg.labelAr.trim().length).toBeGreaterThan(0);
   }
  }

  const layout=setRolePins(defaultTabLayout(),"org-admin",["dashboards"]);
  const groups=groupTabsByJourney(visibleTabs(adminPerms,layout,"org-admin"));
  const pinnedGroup=groups.find(g=>g.id==="pinned")!;
  const planGroup=groups.find(g=>g.id==="marketing")!;
  expect(subGroupsForJourney(pinnedGroup)).toEqual([]);
  expect(subGroupsForJourney(planGroup).map(sg=>sg.id)).toEqual(["overview","strategy-budget","approvals","insights","workflows-ai"]);

  // Empty sub-groups are omitted for restricted tab subsets
  const subsetPlan={...planGroup,tabs:planGroup.tabs.filter(t=>t.id==="budget")};
  expect(subGroupsForJourney(subsetPlan).map(sg=>sg.id)).toEqual(["strategy-budget"]);
  expect(subGroupForTab("company")?.id).toBe("company-people");
  expect(subGroupForTab("unknown")).toBeNull();
 });

 it("groups visible tabs by journey with pinned tabs first and omits empty journeys",()=>{
  const layout=setRolePins(defaultTabLayout(),"org-admin",["dashboards"]);
  const tabs=visibleTabs(adminPerms,layout,"org-admin");
  const groups=groupTabsByJourney(tabs);
  expect(groups[0]?.id).toBe("pinned");
  expect(groups[0]?.tabs.map(t=>t.id)).toEqual(["dashboards"]);
  expect(groups.slice(1).map(g=>g.id)).toEqual(["setup","brand","marketing","offline","online","studios"]);

  const scoped=visibleTabs(adminPerms,defaultTabLayout(),"org-admin",true);
  const scopedGroups=groupTabsByJourney(scoped);
  expect(scopedGroups.every(g=>g.tabs.length>0)).toBe(true);
  expect(scopedGroups.flatMap(g=>g.tabs.map(t=>t.id)).sort()).toEqual(["approvals","campaigns","content","inbox"]);
 });

 it("honors custom admin tab ordering while preserving curated default order",()=>{
  const defaultTabs=visibleTabs(adminPerms,defaultTabLayout(),"org-admin");
  const defaultPlan=groupTabsByJourney(defaultTabs).find(g=>g.id==="marketing")!;
  expect(defaultPlan.tabs.findIndex(t=>t.id==="strategy")).toBeLessThan(defaultPlan.tabs.findIndex(t=>t.id==="campaigns"));

  const customLayout=moveTab(defaultTabLayout(),"campaigns",-1);
  const customTabs=visibleTabs(adminPerms,customLayout,"org-admin");
  const customPlan=groupTabsByJourney(customTabs).find(g=>g.id==="marketing")!;
  expect(customPlan.tabs.findIndex(t=>t.id==="campaigns")).toBeLessThan(customPlan.tabs.findIndex(t=>t.id==="strategy"));

  const campaignsSub=subGroupsForJourney(customPlan).find(sg=>sg.id==="strategy-budget")!;
  expect(campaignsSub.tabs.findIndex(t=>t.id==="campaigns")).toBeLessThan(campaignsSub.tabs.findIndex(t=>t.id==="strategy"));
 });

 it("computes the next accessible lifecycle step without exposing forbidden workspaces",()=>{
  const all=visibleTabs(adminPerms,defaultTabLayout(),"org-admin");
  expect(LIFECYCLE_STEPS).toHaveLength(7);
  expect(nextLifecycleStep("company",all)?.id).toBe("brand");
  expect(nextLifecycleStep("brand",all)?.id).toBe("campaigns");
  expect(nextLifecycleStep("campaigns",all)?.id).toBe("content");
  expect(nextLifecycleStep("content",all)?.id).toBe("approvals");
  expect(nextLifecycleStep("dashboards",all)).toBeNull();

  const limited=all.filter(t=>t.id!=="social");
  expect(nextLifecycleStep("approvals",limited)?.id).toBe("dashboards");
 });

 it("covers all 52 tabs in TAB_HANDOFFS and keeps nextContextualStep strictly permission-safe",()=>{
  const canonicalIds=new Set(WORKSPACE_TABS.map(t=>t.id));
  expect(Object.keys(TAB_HANDOFFS).sort()).toEqual([...canonicalIds].sort());

  for(const [id,handoff] of Object.entries(TAB_HANDOFFS)){
   expect(canonicalIds.has(handoff.nextTabId)).toBe(true);
   expect(handoff.nextTabId).not.toBe(id);
   expect(handoff.nextLabel.trim().length).toBeGreaterThan(0);
   expect(handoff.nextLabelAr.trim().length).toBeGreaterThan(0);
   for(const rel of handoff.relatedTabIds??[]){
    expect(canonicalIds.has(rel)).toBe(true);
    expect(rel).not.toBe(id);
   }
  }

  const all=visibleTabs(adminPerms,defaultTabLayout(),"org-admin");
  const nextApprovals=nextContextualStep("approvals",all);
  expect(nextApprovals?.id).toBe("readiness");
  expect(nextApprovals?.tone).toBe("ochre");

  // Falls back safely when handoff target is hidden/forbidden
  const withoutReadiness=all.filter(t=>t.id!=="readiness");
  expect(nextContextualStep("approvals",withoutReadiness)?.id).toBe("social");

  // Brand-scoped users never get handed off to forbidden workspaces
  const scoped=visibleTabs(adminPerms,defaultTabLayout(),"org-admin",true);
  expect(nextContextualStep("approvals",scoped)).toBeNull();

  // Default layout has acceptance disabled; operations must not return disabled tab
  const opsNext=nextContextualStep("operations",all);
  expect(opsNext?.id).not.toBe("acceptance");
  expect(opsNext?.id).toBe("company");

  // Prototype-safe on Object.prototype keys
  const protoStep=nextContextualStep("constructor",all);
  expect(protoStep===null||all.some(t=>t.id===protoStep.id)).toBe(true);
 });

 it("searches workspaces across English, Arabic, id, journey and sub-group names",()=>{
  const all=visibleTabs(adminPerms,defaultTabLayout(),"org-admin");
  expect(searchWorkspaces(all,"budget").some(t=>t.id==="budget")).toBe(true);
  expect(searchWorkspaces(all,"الموافقات").some(t=>t.id==="approvals")).toBe(true);
  expect(searchWorkspaces(all,"administration").some(t=>t.id==="audit")).toBe(true);
  expect(searchWorkspaces(all,"Marketing management").some(t=>t.id==="budget")).toBe(true);
  expect(searchWorkspaces(all,"الأدوار").some(t=>t.id==="users")).toBe(true);
  expect(searchWorkspaces(all,"x".repeat(81))).toEqual([]);
  expect(journeyForTab("acceptance").id).toBe("setup");
  expect(resolveThemeMode("dark")).toBe("dark");
  expect(resolveThemeMode("invalid")).toBe("system");
 });
});
