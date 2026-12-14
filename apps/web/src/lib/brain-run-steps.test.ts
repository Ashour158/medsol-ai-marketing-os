import {describe,expect,it} from "vitest";
import {stepLabel} from "./brain-run-steps";

const names={"MKT-CMO-001":"AI CMO"};

describe("brain run step labels",()=>{
 it("names the agent and its stage",()=>{
  expect(stepLabel({agentId:"MKT-CMO-001",stage:"STRATEGY"},0,names)).toBe("AI CMO · Strategy");
 });
 it("falls back to the agent id when the roster has no name for it",()=>{
  expect(stepLabel({agentId:"MKT-NEW-009",stage:"PLANNING"},1,names)).toBe("MKT-NEW-009 · Planning");
 });
 it("prefers an explicit name, and numbers a step that has nothing else",()=>{
  expect(stepLabel({name:"Brand check",agentId:"MKT-CMO-001"},0,names)).toBe("Brand check");
  expect(stepLabel({},2,names)).toBe("Step 3");
 });
 it("still labels a step that has only a stage or only an agent",()=>{
  expect(stepLabel({stage:"MEASUREMENT"},0,names)).toBe("Measurement");
  expect(stepLabel({agentId:"MKT-CMO-001"},0,names)).toBe("AI CMO");
 });
});
