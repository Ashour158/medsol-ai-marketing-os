import {describe,expect,it} from "vitest";
import {WORKSPACE_TABS} from "@medsol/contracts";
import {shellPreferences,SHELL_MESSAGES} from "./workspace-language";
describe("workspace language",()=>{
 it("selects Arabic from the verified preference and keeps English as the fallback",()=>{
  expect(shellPreferences({locale:"ar",helpEnabled:false,usageEnabled:true})).toEqual({language:"ar",helpEnabled:false,usageEnabled:true,hubOrder:[],pinnedSections:[]});
  expect(shellPreferences({locale:"fr"}).language).toBe("en");
  expect(SHELL_MESSAGES.ar.menu).toBe("القائمة");
 });
 it("provides Arabic labels and context-specific help for every tab",()=>{
  expect(WORKSPACE_TABS.every(tab=>tab.labelAr.length>0&&tab.helpHref.endsWith("from="+tab.id))).toBe(true);
 });
});
