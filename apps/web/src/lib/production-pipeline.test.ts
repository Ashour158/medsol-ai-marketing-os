import {describe,expect,it} from "vitest";
import {canHandOff,pipelinePath,pipelineProgress,safeWorkspaceLink,stateTone,type PipelineStageView} from "./production-pipeline";

const v=(stage:PipelineStageView["stage"],state:PipelineStageView["state"],handoffRecorded=false):PipelineStageView=>
 ({stage,owner:"o",workspace:"/app/strategy",state,blocker:null,nextAction:"",approvedRef:state==="APPROVED"?"r":null,handoffRecorded});
describe("production pipeline view helpers",()=>{
 it("maps states to tones and keeps links in-app",()=>{
  expect(stateTone("APPROVED")).toBe("ok");expect(stateTone("BLOCKED")).toBe("danger");expect(stateTone("IN_REVIEW")).toBe("warn");
  expect(safeWorkspaceLink("/app/content")).toBe("/app/content");expect(safeWorkspaceLink("https://evil.example")).toBe("/app/campaigns");
  expect(pipelinePath("c 1")).toBe("campaigns/c%201/production-pipeline");
 });
 it("allows handoff only for approved, unhanded, non-final stages with edit rights",()=>{
  expect(canHandOff(v("strategy","APPROVED"),true)).toBe(true);
  expect(canHandOff(v("strategy","APPROVED"),false)).toBe(false);
  expect(canHandOff(v("strategy","APPROVED",true),true)).toBe(false);
  expect(canHandOff(v("brief","IN_REVIEW"),true)).toBe(false);
  expect(canHandOff(v("publication","APPROVED"),true)).toBe(false);
 });
 it("reports progress and the current stage",()=>{
  expect(pipelineProgress([v("strategy","APPROVED"),v("brief","DRAFT"),v("copy","BLOCKED")])).toEqual({done:1,total:3,current:"brief"});
 });
});
