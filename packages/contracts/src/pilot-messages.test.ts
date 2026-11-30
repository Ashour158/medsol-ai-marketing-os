import {describe,expect,it} from "vitest";
import {pilotHelpGuide,pilotMessage} from "./pilot-messages.js";

describe("Pilot workspace messages",()=>{
 it("retains English source and falls back for missing Arabic messages",()=>{
  expect(pilotMessage("en","Company setup")).toBe("Company setup");
  expect(pilotMessage("ar","Company setup")).toBe("إعداد الشركة");
  expect(pilotMessage("ar","Customer-owned title")).toBe("Customer-owned title");
 });
 it("supplies bilingual task guides for each pilot tab",()=>{
  for(const tab of ["home","company","campaigns","strategy","approvals","calendar","dashboards","inbox"]){
   expect(pilotHelpGuide(tab,"en")?.steps).toHaveLength(2);
   expect(pilotHelpGuide(tab,"ar")?.title).toMatch(/[\u0600-\u06ff]/);
  }
  expect(pilotHelpGuide("unknown","ar")).toBeUndefined();
 });
});
