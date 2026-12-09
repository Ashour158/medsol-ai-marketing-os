import {describe,expect,it} from "vitest";
import {CAMPAIGN_JOURNEY_STEPS,campaignJourney,journeyStepComplete} from "./campaign-journey";
import type {PipelineStage,PipelineStageView,StageState} from "./production-pipeline";

const stage=(id:PipelineStage,state:StageState):PipelineStageView=>({
 stage:id,state,owner:"Owner",workspace:"/app/home",blocker:null,nextAction:"Continue",approvedRef:null,handoffRecorded:false,
});

describe("campaign journey",()=>{
 it("reports the six steps in journey order and uses approved evidence for each completion",()=>{
  const stages=[stage("brief","APPROVED"),stage("strategy","APPROVED"),stage("copy","APPROVED"),
   stage("creative","APPROVED"),stage("approval","APPROVED"),stage("publication","PREPARED")];
  const result=campaignJourney({stages,journey:{scheduleStatus:"SIMULATED",reportStatus:"REVIEW_ACCEPTED"}});
  expect(result.map(item=>item.id)).toEqual(CAMPAIGN_JOURNEY_STEPS.map(item=>item.id));
  expect(result.map(item=>item.state)).toEqual(["READY","READY","READY","READY","SIMULATED","READY"]);
  expect(result.every(item=>journeyStepComplete(item.state))).toBe(true);
  expect(result.every(item=>item.owner&&item.ownerAr&&item.tab)).toBe(true);
 });
 it("shows blocked, returned and in-review steps and never marks cancelled or uncertain delivery complete",()=>{
  const stages=[stage("brief","BLOCKED"),stage("strategy","IN_REVIEW"),stage("copy","REJECTED"),
   stage("creative","BLOCKED"),stage("approval","BLOCKED"),stage("publication","PREPARED")];
  const result=campaignJourney({stages,journey:{scheduleStatus:"CANCELLED",reportStatus:"CHANGES_REQUESTED"}});
  expect(result.map(item=>item.state)).toEqual(["BLOCKED","REVIEW","REJECTED","BLOCKED","BLOCKED","REJECTED"]);
  expect(result.filter(item=>item.state==="BLOCKED").every(item=>item.reason&&item.reasonAr)).toBe(true);
  expect(campaignJourney({stages,journey:{scheduleStatus:"OUTCOME_UNKNOWN"}}).at(-2)?.state).toBe("BLOCKED");
 });
 it("distinguishes absent evidence, restricted report data and verified delivery",()=>{
  expect(campaignJourney({stages:[],journey:{scheduleStatus:null,reportStatus:null}}).map(item=>item.state))
   .toEqual(["WAITING","WAITING","WAITING","WAITING","WAITING","WAITING"]);
  const result=campaignJourney({stages:[],journey:{scheduleStatus:"PUBLISHED_VERIFIED"}});
  expect(result.at(-2)?.state).toBe("VERIFIED");
  expect(result.at(-1)?.state).toBe("UNAVAILABLE");
 });
});
