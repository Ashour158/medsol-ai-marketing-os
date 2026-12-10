import {describe,expect,it} from "vitest";
import {minutesFromClock,minutesOnClock,previewLabel,readJsonValue,recordValue,retrievalCaseRows,rowValue} from "./structured-form";

describe("guided data forms",()=>{
 it("keeps numbers, booleans and arrays as distinct values",()=>{
  const value=readJsonValue('{"enabled":false,"limit":0,"rows":["Reference"]}',null);
  expect(recordValue(value)).toEqual({enabled:false,limit:0,rows:["Reference"]});
  expect(rowValue(value)).toEqual([]);
  expect(readJsonValue("broken",[])).toEqual([]);
  expect(previewLabel("expectedVersion")).toBe("Expected version");
  expect(retrievalCaseRows([{query:"What is approved?",relevantDocumentIds:["reviewed-id"]}])).toEqual([
   {id:"case-0001",query:"What is approved?",relevantDocumentIds:["reviewed-id"]},
  ]);
 });
 it("converts clock times without rolling invalid times into another day",()=>{
  expect(minutesOnClock(540)).toBe("09:00");
  expect(minutesFromClock("09:00")).toBe(540);
  expect(minutesFromClock("24:00")).toBe(1440);
  expect(minutesFromClock("24:01")).toBeNull();
 });
});
