import {describe,expect,it} from "vitest";
import {canDecide,canLaunch,canReverse,isSimulated,metricLabel,moveSummary,newRequestKey,ruleCandidates,type AdLaunchRow,type BudgetMoveRow} from "./ads-launch";

const l=(o:Partial<AdLaunchRow>):AdLaunchRow=>({id:"a",version:1,status:"SIMULATED",mode:"SIMULATION",provider:"META",accountRef:"123456",headline:"H",dailyBudgetMinor:100,
 currentDailyBudgetMinor:100,currency:"EGP",createdBy:"u1",requestKey:null,providerAdRef:null,simulated:true,failure:null,...o});
const m=(o:Partial<BudgetMoveRow>):BudgetMoveRow=>({id:"m",version:1,ruleId:"r",kind:"REALLOCATE",status:"APPLIED",mode:"SIMULATION",currency:"EGP",amountMinor:30,
 budgets:[{launchId:"a",beforeMinor:100,afterMinor:70},{launchId:"b",beforeMinor:100,afterMinor:130}],proposedBy:"u1",reversesMoveId:null,reversedByMoveId:null,simulated:true,createdAt:"",...o});

describe("WF92 ads view logic",()=>{
 it("enforces maker ≠ checker in the UI",()=>{
  expect(canDecide({status:"IN_REVIEW",createdBy:"u1"},"u1","IN_REVIEW")).toBe(false);
  expect(canDecide({status:"IN_REVIEW",createdBy:"u1"},"u2","IN_REVIEW")).toBe(true);
  expect(canDecide({status:"PROPOSED",proposedBy:"u2"},"u2","PROPOSED")).toBe(false);
  expect(canDecide({status:"APPLIED",proposedBy:"u2"},"u1","PROPOSED")).toBe(false);
 });
 it("launches once and reverses once",()=>{
  expect(canLaunch(l({status:"APPROVED"}))).toBe(true);
  expect(canLaunch(l({status:"APPROVED",requestKey:"k"}))).toBe(false);
  expect(canReverse(m({}))).toBe(true);
  expect(canReverse(m({reversedByMoveId:"x"}))).toBe(false);
  expect(canReverse(m({kind:"REVERSAL"}))).toBe(false);
 });
 it("only offers same provider, account and currency for a rule",()=>{
  const rows=[l({id:"a"}),l({id:"b",currency:"USD"}),l({id:"c",status:"APPROVED"}),l({id:"d",accountRef:"999"})];
  expect(ruleCandidates(rows,"META","act_123456","EGP").map(r=>r.id)).toEqual(["a"]);
 });
 it("labels simulation and formats moves",()=>{
  expect(isSimulated({mode:null})).toBe(true);expect(isSimulated({mode:"LIVE"})).toBe(false);
  expect(moveSummary(m({}),id=>id.toUpperCase())).toBe("A: 100 → 70 · B: 100 → 130");
  expect(newRequestKey("abc",0)).toBe("launch-abc-0");
  expect(metricLabel("ROAS")).toBe("Return on ad spend");
 });
});
