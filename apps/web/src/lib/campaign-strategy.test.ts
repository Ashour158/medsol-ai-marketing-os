import {describe,expect,it} from "vitest";
import {formatMinor,parseStrategyText,strategyTemplate} from "./campaign-strategy";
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
