import {describe,expect,it} from "vitest";
import {describeTarget,emptyPlanForm,nextPlanYear,parseGoals,parseStrategies,planRequest,setTargetCount,type PlanTarget} from "./annual-plan-form";
const t:PlanTarget={roleKey:"social-manager",channel:"FACEBOOK",deliverable:"POST",cadence:"DAY",count:10,budgetMinor:100};
describe("E54 annual plan form",()=>{
 it("plans for next year by default",()=>{expect(nextPlanYear(new Date("2026-12-15T00:00:00Z"))).toBe("2027");expect(emptyPlanForm(new Date("2026-12-15T00:00:00Z")).year).toBe("2027");});
 it("parses goals line by line and names the broken line",()=>{
  expect(parseGoals("Grow leads | leads | +30%\nCut cost | CPL | -10%")).toMatchObject({ok:true,goals:[{metric:"leads"},{metric:"CPL"}]});
  expect(parseGoals("Grow leads | leads")).toEqual({ok:false,error:"Goal line 1 needs three parts: goal | metric | target"});
  expect(parseGoals("  \n")).toEqual({ok:false,error:"Add at least one goal"});
 });
 it("parses strategies and uses the title when there is no detail",()=>{
  expect(parseStrategies("Local first | Win nearby\nVideo")).toEqual([{title:"Local first",detail:"Win nearby"},{title:"Video",detail:"Video"}]);
 });
 it("builds a request in minor units and catches bad input",()=>{
  const f={...emptyPlanForm(new Date("2026-12-15T00:00:00Z")),budget:"250000",goals:"Grow leads | leads | +30%"};
  const r=planRequest(f);expect(r.ok&&r.body).toMatchObject({year:2027,budgetMinor:25000000,currency:"EGP",channels:["FACEBOOK","LINKEDIN","EMAIL"]});
  expect(planRequest({...f,budget:"abc"})).toEqual({ok:false,error:"Enter the yearly budget as a number"});
  expect(planRequest({...f,year:"27"})).toEqual({ok:false,error:"Enter a year such as 2027"});
  expect(planRequest({...f,channels:[]})).toEqual({ok:false,error:"Choose at least one channel"});
  const withT=planRequest(f,[t]);expect(withT.ok&&withT.body.targets).toEqual([t]);
 });
 it("describes a target in plain words",()=>{expect(describeTarget(t)).toBe("10 posts per day · 3650 a year");expect(describeTarget({...t,count:1,cadence:"MONTH",deliverable:"AD_CAMPAIGN"})).toBe("1 ad campaign per month · 12 a year");});
 it("keeps edited counts inside the allowed range",()=>{
  expect(setTargetCount([t],0,50)[0]?.count).toBe(50);expect(setTargetCount([t],0,0)[0]?.count).toBe(1);expect(setTargetCount([t],0,99999)[0]?.count).toBe(1000);expect(setTargetCount([t],0,NaN)[0]?.count).toBe(1);
 });
});
