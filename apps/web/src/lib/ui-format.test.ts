import {describe,expect,it} from "vitest";
import {approvalKind,formatMoney,moneyInputValue,parseMoneyToMinor,shiftCurrencyRate,humanize,initials,relativeTime,stageOf} from "./ui-format";
describe("shared display helpers",()=>{
 it("formats money from minor units",()=>{expect(formatMoney(350000,"EGP")).toMatch(/3,500\.00/);expect(formatMoney(NaN)).toBe("—");});
 it("parses decimal amounts exactly at the currency or API precision",()=>{
  expect(parseMoneyToMinor("0.29","EGP")).toBe(29);
  expect(parseMoneyToMinor("١٢٫٣٤","EGP")).toBe(1234);
  expect(parseMoneyToMinor("۱۲.۳","EGP")).toBe(1230);
  expect(parseMoneyToMinor("14","JPY")).toBe(14);
  expect(parseMoneyToMinor("14.1","JPY")).toBeNull();
  expect(parseMoneyToMinor("0.001","KWD")).toBe(1);
  expect(parseMoneyToMinor(".000001","EGP",6)).toBe(1);
  expect(parseMoneyToMinor("-1.20","EGP")).toBe(-120);
  expect(moneyInputValue(-120,"EGP")).toBe("-1.20");
  expect(formatMoney(55,"JPY")).toMatch(/55/);
  expect(formatMoney(1,"EGP","en-GB",6)).toContain("0.000001");
  for(const invalid of ["", "1e3", "12.345", "1,000", "9007199254740992","NaN"]){
   expect(parseMoneyToMinor(invalid,"EGP")).toBeNull();
  }
 });
 it("converts exchange rate scales without floating-point rounding",()=>{
  expect(shiftCurrencyRate("1.23456",-2)).toBe("0.0123456");
  expect(shiftCurrencyRate("0.0123456",2)).toBe("1.23456");
 });
 it("turns codes into plain words",()=>{expect(humanize("IN_REVIEW")).toBe("In review");expect(humanize("")).toBe("");});
 it("shows relative times",()=>{const now=new Date("2026-11-30T12:00:00Z");expect(relativeTime("2026-11-30T11:00:00Z",now)).toBe("1 hour ago");});
 it("makes initials",()=>{expect(initials("sara.ali@x.com")).toBe("SA");expect(initials("admin@x.com")).toBe("A");});
 it("groups campaign statuses into stages",()=>{expect(stageOf("LIVE")).toBe("live");expect(stageOf("PLANNING")).toBe("plan");});
 it("names approvals and where to decide them",()=>{expect(approvalKind("Governed:RegulatedMaterial")).toEqual({label:"Regulated material",tab:"compliance"});
  expect(approvalKind("Campaign").tab).toBeNull();expect(approvalKind("Governed:SomethingNew")).toEqual({label:"Something new",tab:"tasks"});});
});
