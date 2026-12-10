import {describe,expect,it} from "vitest";
import {occurrencesCsv} from "./observance-calendar-export";

describe("marketing moments CSV export",()=>{
 it("neutralises spreadsheet formulas and quotes every cell",()=>{
  const csv=occurrencesCsv([{observanceId:"x",name:"=HYPERLINK(\"bad\")",category:"COMMERCIAL",startDate:"2026-11-27",endDate:"2026-11-27",
   durationDays:1,countries:"GLOBAL",industries:["RETAIL_ECOMMERCE"],sensitivity:"CELEBRATORY",authority:"+cmd",dateCertainty:"EXACT",
   certaintyNote:null,prepStartDate:"2026-09-28",leadDays:60,relevance:1,matchedBecause:[],note:null,guidance:"",source:"PLATFORM_CATALOG"}]);
  const row=csv.trim().split("\n")[1]!;
  expect(row).toContain("\"'=HYPERLINK(\"\"bad\"\")\"");
  expect(row).toContain("\"'+cmd\"");
  expect(csv.startsWith("start,end,name")).toBe(true);
 });
});
