import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {WORKSPACE_TABS} from "@medsol/contracts";

/** Source-level wiring checks (vitest cannot render the TSX here). */
const read=(path:string)=>readFileSync(fileURLToPath(new URL("../"+path,import.meta.url)),"utf8");
const featureTabs=read("app/app/feature-tabs.tsx"),tabContent=read("app/app/tab-content.tsx");
const registry=/export const FEATURE_TABS[^=]*=\{([\s\S]*?)\n\};/.exec(featureTabs)?.[1]??"";
const featureKeys=[...registry.matchAll(/^\s*"?([a-z][a-z0-9-]*)"?:/gm)].map(m=>m[1]!);
const cases=[...tabContent.matchAll(/case "([a-z0-9-]+)":/g)].map(m=>m[1]!);

describe("workspace tab wiring",()=>{
 it("mounts the acceptance tab through FEATURE_TABS",()=>{
  expect(WORKSPACE_TABS.some(t=>t.id==="acceptance")).toBe(true);
  // Mounted either as a feature tab or as a tab-content case (the redesigned shell uses ReleaseAcceptanceView).
  expect(featureKeys.includes("acceptance")||cases.includes("acceptance")).toBe(true);
 });
 it("has no unreachable tab-content case shadowed by FEATURE_TABS",()=>{
  expect(cases.filter(c=>featureKeys.includes(c))).toEqual([]);
  expect(cases).not.toContain("calendar");
 });
 it("mounts the new governed screens beside their owners",()=>{
  expect(read("features/company/CompanyWorkspace.tsx")).toMatch(/<AgencyGrants session=\{session\}\/>/);
  expect(read("features/integrations/ConnectionsCenter.tsx")).toMatch(/<MeasurementSyncCard session=\{session\}\/>/);
  expect(read("features/planning/PlansAndBudget.tsx")).toMatch(/<CloseoutArchiveLessons session=\{session\} closeout=\{c\}/);
  const conflicts=read("features/knowledge-docs/KnowledgeConflicts.tsx");
  expect(conflicts).toMatch(/"\/resolve"/);expect(conflicts).toMatch(/"\/decide"/);
  expect(read("features/motion/MotionStudio.tsx")).toMatch(/"motion\/jobs\/"/);
 });
 it("labels the advertising monitor as a simulation",()=>{
  expect(read("features/ads/AdvertisingMonitor.tsx")).toMatch(/className="ui-badge ui-badge-sim">\{tr\("Simulation"\)\}/);
 });
});
describe("authorization-consistent loading and app icon",()=>{
 it("degrades READ_AUDIT-gated data with the shared access helpers instead of raw errors",()=>{
  expect(read("features/wiring/BrainRuns.tsx")).toMatch(/isAccessDenied\(reason\)/);
  expect(read("features/wiring/BrainRuns.tsx")).not.toMatch(/String\(reason\)/);
  expect(read("features/knowledge-docs/KnowledgeDocuments.tsx")).toMatch(/<AccessDeniedPanel/);
  expect(read("app/editorial-calendar-studio.tsx")).toMatch(/isAccessDenied\(brands\.error\)/);
  expect(read("app/offline-campaign-journey-studio.tsx")).toMatch(/setBrandPolicyDenied\(isAccessDenied\(e\)\)/);
  expect(read("lib/workspace-session.ts")).toMatch(/new ApiError\(friendlyApiMessage\(res\.status/);
 });
 it("shows an explanatory empty state when no regulated industry pack is on",()=>{
  const src=read("features/engagements/ProfessionalEngagement.tsx");
  expect(src).toMatch(/needsRegulatedPack\(x\.error\)/);expect(src).toMatch(/href="\/app\/company"/);
 });
 it("ships an App Router icon (no favicon 404)",()=>{
  expect(read("app/icon.svg")).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
 });
});
