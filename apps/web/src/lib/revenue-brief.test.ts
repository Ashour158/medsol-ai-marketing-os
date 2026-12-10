import {describe,it,expect} from "vitest";
import {briefTotals,cplText,formatMicros,spendText,type RevenueRow} from "./revenue-brief";
const row=(p:Partial<RevenueRow>):RevenueRow=>({key:"k",level:"CAMPAIGN",campaignId:"c",channel:null,publicationId:null,adRef:null,visits:0,leads:0,simulatedLeads:0,qualified:0,opportunities:0,customers:0,spend:[],costPerLead:[],nextSpendSuggestion:null,labels:[],...p});
describe("revenue brief formatting",()=>{
 it("formats micros per currency without conversion",()=>{
  expect(formatMicros("1234567890","USD")).toBe("USD 1,234.57");
  expect(spendText([{currency:"USD",micros:"5000000",reviewed:true,simulated:false},{currency:"EGP",micros:"900000000",reviewed:false,simulated:false},{currency:"EUR",micros:"1000000",reviewed:true,simulated:true}]))
   .toBe("USD 5.00 · EGP 900.00 (unreviewed) · EUR 1.00 (simulated)");
 });
 it("explains missing cost per lead and totals campaign rows only",()=>{
  expect(cplText({leads:0,costPerLead:[]})).toBe("No leads yet");
  expect(cplText({leads:2,costPerLead:[]})).toBe("No reviewed spend");
  expect(briefTotals([row({visits:5,leads:2}),row({level:"SOURCE",visits:5,leads:2})])).toEqual({visits:5,leads:2,qualified:0,customers:0});
 });
});
