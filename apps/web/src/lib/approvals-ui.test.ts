import {describe,expect,it} from "vitest";
import {decisionWorkspace,formatDateTime,humanError,riskLabel,summarizeOutcomes,validReason} from "./approvals-ui";
describe("approvals-ui",()=>{
 it("never leaks permission keys or ids",()=>{
  expect(humanError(new Error("Permission denied: approval:decide"))).not.toMatch(/approval:decide/);
  expect(humanError(new Error("APPROVAL_NOT_FOUND"))).toBe("Something went wrong. Try again.");
  expect(humanError(new Error("version mismatch"))).toMatch(/Refresh/);
  expect(humanError(undefined)).toBe("Something went wrong. Try again.");
  expect(humanError(new Error("Reason is too short."))).toBe("Reason is too short.");
 });
 it("formats dates per locale with the product's numeral system",()=>{
  expect(formatDateTime("2026-12-02T10:00:00Z","en")).toMatch(/2026/);
  // Arabic keeps Arabic month names and Western digits: the numeral system is
  // decided once in lib/ui-format.ts, not per formatter.
  expect(formatDateTime("2026-12-02T10:00:00Z","ar")).toMatch(/2026/);
  expect(formatDateTime("2026-12-02T10:00:00Z","ar")).not.toMatch(/[٠-٩]/);
  expect(formatDateTime("bad")).toBe("");expect(formatDateTime(null)).toBe("");
 });
 it("summarizes outcomes",()=>{
  const s=summarizeOutcomes([{result:"APPROVED"},{result:"ERROR"},{result:"PENDING"}]);
  expect(s).toMatchObject({APPROVED:1,ERROR:1,PENDING:1,total:3,allOk:false});
 });
 it("labels risk in words",()=>{expect(riskLabel("R3")).toBe("High risk");expect(riskLabel("X")).toBe("Risk X");});
});
describe("approvals inbox decision helpers",()=>{
 it("links to the owning workspace tab and names it in the viewer's language",()=>{
  expect(decisionWorkspace("/app/goals#quarterly-objectives")).toEqual({href:"/app/goals#quarterly-objectives",label:"Goals & KPIs"});
  expect(decisionWorkspace("/app/content","ar")).toEqual({href:"/app/content",label:"استوديو المحتوى"});
  expect(decisionWorkspace("https://evil.example/app").href).toBe("/app/approvals");
  expect(decisionWorkspace("/app/unknown-tab").label).toBe("its workspace");
 });
 it("requires a reason of at least three characters",()=>{
  expect(validReason("ok")).toBe(false);expect(validReason("  ok  ")).toBe(false);expect(validReason("Fine")).toBe(true);expect(validReason(undefined)).toBe(false);
 });
});

describe("decision workspace deep links",()=>{
 it("keeps a safe ?section= sub-view link and names the tab",()=>{
  expect(decisionWorkspace("/app/content?section=variants","en")).toMatchObject({href:"/app/content?section=variants"});
  expect(decisionWorkspace("/app/content?section=variants","en").label).not.toBe("its workspace");
  expect(decisionWorkspace("/app/content?section=../x","en").href).toBe("/app/approvals");
  expect(decisionWorkspace("https://evil.example/app/content","en").href).toBe("/app/approvals");
 });
});
