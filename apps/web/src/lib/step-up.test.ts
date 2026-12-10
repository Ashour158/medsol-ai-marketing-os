import {describe,expect,it} from "vitest";
import {isStepUpDenial,workspaceReturnPath} from "./step-up";

describe("workspace step-up",()=>{
 it("recognizes only the API's fresh-session denial",()=>{
  expect(isStepUpDenial(403,'{"message":"Re-authentication required: sign in again"}')).toBe(true);
  expect(isStepUpDenial(403,'{"message":"Permission denied"}')).toBe(false);
  expect(isStepUpDenial(401,'{"message":"Re-authentication required"}')).toBe(false);
  expect(isStepUpDenial(403,"Re-authentication required")).toBe(false);
 });
 it("accepts only a workspace tab as a post-login destination",()=>{
  expect(workspaceReturnPath("/app/settings?panel=rules")).toBe("/app/settings?panel=rules");
  expect(workspaceReturnPath("/app/settings?panel=rules&next=https://example.invalid")).toBeNull();
  expect(workspaceReturnPath("/app/create?section=email&view=journeys")).toBe("/app/create?section=email&view=journeys");
  expect(workspaceReturnPath("/app/create?section=email&view=journeys&next=https://example.invalid")).toBeNull();
  expect(workspaceReturnPath("/app/approval-rules")).toBe("/app/approval-rules");
  for(const value of ["//example.com","https://example.com/app","/app/../admin","/app/%2Fbad","/app/settings?next=//example.com"])
   expect(workspaceReturnPath(value)).toBeNull();
 });
});
