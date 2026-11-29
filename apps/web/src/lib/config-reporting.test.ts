import {describe,expect,it} from "vitest";
import {changeSummary,fieldValues,formatKpiValue,kpiDefinition,kpiStatusLabel,releaseStatusLabel} from "./config-reporting";

const metric={id:"budget.actual_spend",label:"Actual spend",unit:"minor_currency" as const,source:"MarketingPurchase",permission:"budget:view",filters:["currency"],simulated:false,description:""};
describe("configuration and reporting helpers",()=>{
 it("labels release states and summarises changes",()=>{
  expect(releaseStatusLabel("REVIEW_ACCEPTED_NOT_APPLIED")).toBe("Approved — not applied yet");
  expect(changeSummary({changes:{baseVersion:1,before:{"org.displayName":"Old"},patch:{"org.displayName":"New"}}})).toEqual(['displayName: "Old" → "New"']);
 });
 it("never shows missing data as zero",()=>{
  expect(formatKpiValue(null,"count")).toBe("No data");
  expect(formatKpiValue(0,"count")).toBe("0");
  expect(formatKpiValue(123456,"minor_currency","EGP")).toBe("1,234.56 EGP");
  expect(kpiStatusLabel("NO_DATA")).toBe("No data yet (not zero)");
 });
 it("builds a KPI definition, converting currency targets to minor units",()=>{
  const ok=kpiDefinition({name:"Spend",description:"",metricId:metric.id,windowDays:"30",direction:"DECREASE",target:"5000",warnAt:"4500",currency:"EGP"},metric);
  expect(ok).toEqual({ok:true,value:{name:"Spend",description:"",metricId:"budget.actual_spend",filters:{currency:"EGP"},windowDays:30,direction:"DECREASE",target:500000,warnAt:450000}});
  expect(kpiDefinition({name:"Spend",description:"",metricId:metric.id,windowDays:"30",direction:"DECREASE",target:"5",warnAt:"",currency:""},metric))
   .toEqual({ok:false,error:"This metric needs a currency such as USD"});
  expect(kpiDefinition({name:"x",description:"",metricId:"",windowDays:"30",direction:"INCREASE",target:"1",warnAt:"",currency:""},undefined)).toEqual({ok:false,error:"Choose a metric"});
 });
 it("types custom field values and drops empty optional ones",()=>{
  const defs=[{id:"1",key:"region",label:"Region",fieldType:"TEXT" as const,required:true,options:[]},{id:"2",key:"booth",label:"Booth",fieldType:"NUMBER" as const,required:false,options:[]},
   {id:"3",key:"vip",label:"VIP",fieldType:"BOOLEAN" as const,required:false,options:[]}];
  expect(fieldValues(defs,{region:" North ",booth:"",vip:"true"})).toEqual({region:"North",vip:true});
  expect(fieldValues(defs,{region:"N",booth:"12"})).toEqual({region:"N",booth:12});
 });
});
