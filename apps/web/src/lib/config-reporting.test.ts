import {describe,expect,it} from "vitest";
import {groupOwnerFields,releaseServiceInputs,changeSummary,fieldValues,formatKpiValue,kpiDefinition,kpiStatusLabel,releaseStatusLabel} from "./config-reporting";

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

it('keeps the canary entry first and pins current catalog versions',()=>{
 const options=[{id:'main',version:4,enabled:true},{id:'other',version:2,enabled:false}];
 const form=new FormData();
 form.set('canary','main');
 form.append('remaining','other');
 form.append('remaining','main');
 expect(releaseServiceInputs(options,form)).toEqual([
  {id:'main',expectedVersion:4,enabled:false},{id:'other',expectedVersion:2,enabled:true},
 ]);
});

it('orders configured sections and fields with compatible defaults for older definitions',()=>{
 const common={id:'field',label:'Label',fieldType:'TEXT' as const,required:false,options:[]};
 expect(groupOwnerFields([
  {...common,key:'later',sectionLabel:'Review',position:20},
  {...common,key:'legacy'},
  {...common,key:'early',sectionLabel:'Review',position:10},
 ]).map(([section,fields])=>[section,fields.map(field=>field.key)])).toEqual([
  ['Review',['early','later']],['Additional details',['legacy']],
 ]);
});

describe("Part XV WF75 ratio KPIs",()=>{
 const m=(id:string,unit:"count"|"minor_currency",filters:string[]=[])=>({id,label:id,unit,source:"s",permission:"p",filters,simulated:false,description:""});
 it("adds the divisor and keeps the target as a plain ratio",()=>{
  const r=kpiDefinition({name:"Cost per lead",description:"",metricId:"budget.actual_spend",windowDays:"30",direction:"DECREASE",target:"12.5",warnAt:"",currency:"USD"},
   m("budget.actual_spend","minor_currency",["currency"]),m("leads.created","count"));
  expect(r).toMatchObject({ok:true,value:{target:1250,filters:{currency:"USD"},per:{metricId:"leads.created",filters:{}}}});
 });
});
