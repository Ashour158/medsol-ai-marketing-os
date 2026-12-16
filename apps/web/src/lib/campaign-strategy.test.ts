import {describe,expect,it} from "vitest";
import {canDraftProposal,plainStrategyError,strategyChannelLabel,formatMinor,parseStrategyText,resultsProposalPath,RESULTS_STATUS_LABELS,strategyTemplate,type ResultsProposal} from "./campaign-strategy";
describe("Close-out round 2 E06 strategy editor helpers",()=>{
 it("starts from a complete plan for next quarter",()=>{
  const t=strategyTemplate(new Date("2026-11-30T00:00:00Z"));
  expect(t.tactics[0]!.startDate).toBe("2027-01-01");
  expect(t.scenarios.map(s=>s.kind)).toEqual(["BASE","DOWNSIDE"]);
  expect(t.decisions[0]!.options).toContain(t.decisions[0]!.chosen);
 });
 it("formats minor units and parses edited JSON safely",()=>{
  expect(formatMinor(350000,"EGP")).toBe("3,500.00 EGP");
  expect(formatMinor(350000,"JPY")).toBe("350,000 JPY");
  expect(formatMinor(350000,"KWD")).toBe("350.000 KWD");
  expect(parseStrategyText("{").ok).toBe(false);
  expect(parseStrategyText("[]")).toEqual({ok:false,error:"The plan must be a JSON object"});
  expect(parseStrategyText('{"program":"x"}')).toEqual({ok:true,value:{program:"x"}});
 });
});

describe("results → strategy proposal (E23/WF11)",()=>{
 const p=(over:Partial<ResultsProposal>={}):ResultsProposal=>({status:"PROPOSED",reason:"r",evidence:[],changes:[],basedOnVersion:1,workingDraftExists:false,autoApplied:false,requiresHumanApproval:true,...over});
 it("only an editor can save a real proposal, and never over an open draft",()=>{
  expect(canDraftProposal(p(),true)).toBe(true);
  expect(canDraftProposal(p(),false)).toBe(false);
  expect(canDraftProposal(p({workingDraftExists:true}),true)).toBe(false);
  expect(canDraftProposal(p({status:"NO_CHANGE"}),true)).toBe(false);
  expect(canDraftProposal(null,true)).toBe(false);
 });
 it("builds the path and labels every status",()=>{
  expect(resultsProposalPath("c 1")).toBe("campaigns/c%201/strategy/results-proposal");
  expect(Object.keys(RESULTS_STATUS_LABELS).sort()).toEqual(["INSUFFICIENT_EVIDENCE","NO_APPROVED_STRATEGY","NO_CHANGE","PROPOSED"]);
 });
});

describe("G1-015 plain strategy wording",()=>{
 it("keeps PR as PR and title-cases the rest",()=>{expect(strategyChannelLabel("PR")).toBe("PR");expect(strategyChannelLabel("SEARCH")).toBe("Search");});
 it("turns field paths into words",()=>{
  expect(plainStrategyError("strategy.scenarios: a BASE scenario is required")).toBe("Scenarios: a BASE scenario is required");
  expect(plainStrategyError("decisions[0].options: 2-6 items")).toBe("Decision 1, options: 2-6 items");
  expect(plainStrategyError("Plan is empty")).toBe("Plan is empty");
 });
});
