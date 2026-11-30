import {describe,expect,it} from "vitest";
import {approvalKind,formatMoney,humanize,initials,relativeTime,stageOf} from "./ui-format";
describe("shared display helpers",()=>{
 it("formats money from minor units",()=>{expect(formatMoney(350000,"EGP")).toMatch(/3,500\.00/);expect(formatMoney(NaN)).toBe("—");});
 it("turns codes into plain words",()=>{expect(humanize("IN_REVIEW")).toBe("In review");expect(humanize("")).toBe("");});
 it("shows relative times",()=>{const now=new Date("2026-11-30T12:00:00Z");expect(relativeTime("2026-11-30T11:00:00Z",now)).toBe("1 hour ago");});
 it("makes initials",()=>{expect(initials("sara.ali@x.com")).toBe("SA");expect(initials("admin@x.com")).toBe("A");});
 it("groups campaign statuses into stages",()=>{expect(stageOf("LIVE")).toBe("live");expect(stageOf("PLANNING")).toBe("plan");});
 it("names approvals and where to decide them",()=>{expect(approvalKind("Governed:RegulatedMaterial")).toEqual({label:"Regulated material",tab:"compliance"});
  expect(approvalKind("Campaign").tab).toBeNull();expect(approvalKind("Governed:SomethingNew")).toEqual({label:"Something new",tab:"tasks"});});
});
