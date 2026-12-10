import {describe,it,expect} from "vitest";
import {ageTone,approvalHref,budgetBars,cmoDashboardPath,figureBadge,isAvailable,trendPoints,type BudgetRow} from "./cmo-dashboard";
const f=<T,>(value:T)=>({value,source:"s",reviewState:"APPROVED" as const,simulated:false});
const row=(bars:BudgetRow["bars"]):BudgetRow=>({currency:"USD",approvedPlanMinor:f(0),strategyPlannedMinor:f(0),strategyCapMinor:f(null),committedMinor:f(0),committedSimulatedMinor:f(0),
 actualReviewedMicros:f("0"),actualUnreviewedMicros:f("0"),actualSimulatedMicros:f("0"),bars,labels:[]});
describe("WF97 CMO dashboard view helpers",()=>{
 it("builds the API path and drops invalid filters",()=>{
  expect(cmoDashboardPath()).toBe("dashboards/cmo");
  expect(cmoDashboardPath({from:"2026-11-01",to:"2026-11-30",brandId:"b_1"})).toBe("dashboards/cmo?from=2026-11-01&to=2026-11-30&brandId=b_1");
  expect(cmoDashboardPath({from:"bad",brandId:"x&y"})).toBe("dashboards/cmo");
 });
 it("scales bars within one currency only",()=>{
  expect(budgetBars(row({plan:1000,committed:500,actualReviewed:250,actualUnreviewed:250}))).toEqual({plan:100,committed:50,actualReviewed:25,actualUnreviewed:25,utilisation:25});
  expect(budgetBars(row({plan:0,committed:0,actualReviewed:0,actualUnreviewed:0})).utilisation).toBeNull();
 });
 it("labels review state and simulation",()=>{
  expect(figureBadge({reviewState:"UNREVIEWED",simulated:false})).toBe("Unreviewed");
  expect(figureBadge({reviewState:"COMMITTED",simulated:true})).toBe("Committed · Simulated");
 });
 it("detects unavailable sections, ages and links",()=>{
  expect(isAvailable({available:false,reason:"Requires budget:view"})).toBe(false);expect(isAvailable({rows:[]})).toBe(true);
  expect([ageTone(1),ageTone(48),ageTone(100)]).toEqual(["ok","warn","danger"]);
  expect(approvalHref({workspacePath:"/app/content"})).toBe("/app/content");expect(approvalHref({workspacePath:"https://x"})).toBe("/app/approvals");
  expect(trendPoints([0,2])).toBe("0.0,60.0 240.0,0.0");
 });
});

describe("E26/WF63 AI quality labels",()=>{
 it("labels sources honestly and formats rates",async()=>{
  const {DRAFT_SOURCE_LABELS,pctLabel}=await import("./cmo-dashboard");
  expect(DRAFT_SOURCE_LABELS.TEMPLATE).toContain("not AI");
  expect(DRAFT_SOURCE_LABELS.SIMULATED_MODEL).toContain("not AI");
  expect(pctLabel(null)).toBe("—");expect(pctLabel(67)).toBe("67%");
 });
});
