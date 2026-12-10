import {describe,expect,it} from "vitest";
import {formatWithZone,journeyStep,plainReason,preflightSummary} from "./publish-journey";
import {fieldIds} from "./x1-fields";
describe("publish journey",()=>{
 it("explains preflight in plain language and always states no live posting",()=>{
  const s=preflightSummary({internalReady:false,reasons:["CREATIVE_NOT_APPROVED"]});
  expect(s[0]).toMatch(/Not ready/);expect(s).toContain("Creative not approved.");
  expect(s.at(-1)).toMatch(/Nothing will be sent/);
  expect(preflightSummary({internalReady:true,reasons:[],integrationEvidence:{destinationRegistered:true,mediaBytesReadbackVerified:true}})).toHaveLength(2);
 });
 it("maps status to journey step",()=>{
  expect(journeyStep(undefined)).toBe(2);expect(journeyStep("PREPARED")).toBe(3);expect(journeyStep("PREPARED",1)).toBe(4);
 });
 it("formats with explicit zone",()=>{
  expect(formatWithZone("2026-01-01T00:00:00Z","UTC")).toMatch(/\(UTC\)$/);expect(formatWithZone("bad")).toBe("—");
  expect(plainReason("A_B")).toBe("A b.");
 });
 it("links field hints and errors",()=>{
  expect(fieldIds("x y").describedBy).toBeUndefined();
  expect(fieldIds("n","h","e").describedBy).toBe("x1-n-hint x1-n-error");
 });
});
import {actionError,motionStep} from "./publish-journey";
describe("motion journey",()=>{
 it("steps and errors",()=>{
  expect(motionStep(undefined,false)).toBe(0);expect(motionStep("DRAFT",true)).toBe(1);expect(motionStep("IN_REVIEW",true)).toBe(2);expect(motionStep("APPROVED",false)).toBe(3);
  expect(actionError("save",new Error("CODE_X"))).toBe("Could not save.");expect(actionError("save",new Error("Title is required."))).toBe("Could not save. Title is required.");
 });
});
