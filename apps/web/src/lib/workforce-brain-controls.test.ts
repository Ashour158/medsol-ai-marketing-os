import {describe,expect,it} from "vitest";
import {brainRunActions} from "./workforce-runtime";
describe("Close-out round 2 WF83 brain-run controls",()=>{
 it("offers only safe actions per state",()=>{
  expect(brainRunActions("PENDING")).toContain("PAUSE");
  expect(brainRunActions("RUNNING")).toEqual(["TERMINATE"]);
  expect(brainRunActions("NEEDS_INTERVENTION")).toEqual(expect.arrayContaining(["RETRY_STEP","RECONCILE"]));
  expect(brainRunActions("REVIEW_REQUIRED")).toEqual([]);
  expect(brainRunActions("CANCELLED")).toEqual([]);
 });
});
