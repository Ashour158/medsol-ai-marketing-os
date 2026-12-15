import {describe,expect,it} from "vitest";
import {approvedPercent,byAttention,targetState,type TargetProgress} from "./my-targets";
const p=(o:Partial<TargetProgress>={}):TargetProgress=>({target:{roleKey:"social-manager",channel:"FACEBOOK",deliverable:"POST",cadence:"DAY",count:10,budgetMinor:0},
 periodStart:"2027-03-17T00:00:00.000Z",periodEnd:"2027-03-18T00:00:00.000Z",required:10,paceNeeded:5,measured:true,drafted:6,approved:2,remaining:8,onTrack:true,...o});
describe("my targets display",()=>{
 it("classifies a target without ever showing an unmeasured one as progress",()=>{
  expect(targetState(p())).toBe("on-track");
  expect(targetState(p({onTrack:false}))).toBe("behind");
  expect(targetState(p({remaining:0,approved:10}))).toBe("done");
  expect(targetState(p({measured:false,onTrack:null,drafted:null,approved:null,remaining:null}))).toBe("unmeasured");
  expect(approvedPercent(p({measured:false,approved:null}))).toBeNull();
 });
 it("computes the approved share and caps it at 100",()=>{
  expect(approvedPercent(p())).toBe(20);
  expect(approvedPercent(p({approved:14}))).toBe(100);
 });
 it("puts what is behind first and unmeasured last",()=>{
  const list=[p({measured:false,onTrack:null,approved:null,drafted:null,remaining:null}),p({onTrack:false}),p({remaining:0,approved:10})];
  expect(byAttention(list).map(targetState)).toEqual(["behind","done","unmeasured"]);
 });
});
