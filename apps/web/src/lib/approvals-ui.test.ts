import {describe,expect,it} from "vitest";
import {formatDateTime,humanError,riskLabel,summarizeOutcomes} from "./approvals-ui";
describe("approvals-ui",()=>{
 it("never leaks permission keys or ids",()=>{
  expect(humanError(new Error("Permission denied: approval:decide"))).not.toMatch(/approval:decide/);
  expect(humanError(new Error("APPROVAL_NOT_FOUND"))).toBe("Something went wrong. Try again.");
  expect(humanError(new Error("version mismatch"))).toMatch(/Refresh/);
  expect(humanError(undefined)).toBe("Something went wrong. Try again.");
  expect(humanError(new Error("Reason is too short."))).toBe("Reason is too short.");
 });
 it("formats dates per locale",()=>{
  expect(formatDateTime("2026-12-02T10:00:00Z","en")).toMatch(/2026/);
  expect(formatDateTime("2026-12-02T10:00:00Z","ar")).toMatch(/[٠-٩]/);
  expect(formatDateTime("bad")).toBe("");expect(formatDateTime(null)).toBe("");
 });
 it("summarizes outcomes",()=>{
  const s=summarizeOutcomes([{result:"APPROVED"},{result:"ERROR"},{result:"PENDING"}]);
  expect(s).toMatchObject({APPROVED:1,ERROR:1,PENDING:1,total:3,allOk:false});
 });
 it("labels risk in words",()=>{expect(riskLabel("R3")).toBe("High risk");expect(riskLabel("X")).toBe("Risk X");});
});
