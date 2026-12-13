import {describe,it,expect} from "vitest";
import {loopHref,loopIndex,nextStage,priorities,progress} from "./daily-loop";
import type {PipelineView} from "./production-pipeline";
describe("WF98",()=>{
 it("keeps the selected campaign inside the variants view",()=>{
  expect(loopHref("content","a&b")).toBe("/app/create?section=content&view=variants&campaign=a%26b");
  expect(loopIndex("journey")).toBe(1);
  expect(nextStage(1,new Set(["home","social"]))?.[0]).toBe("home");
 });
 it("does not treat review as publication",()=>{
  expect(progress({stages:[{stage:"copy",state:"IN_REVIEW"}]} as PipelineView)).toBe(3);
 });
 it("excludes own, expired and nonvoting requests",()=>{
  const row={id:"r",title:"Review",canVote:true,requestedBy:"them",expired:false,scopeExpiresAt:null};
  expect(priorities("me",Date.now(),[],[row,{...row,requestedBy:"me"},{...row,expired:true},{...row,canVote:false}],[])).toHaveLength(1);
 });
});
