import {describe,expect,it} from "vitest";
import {move,templateActions,templateIdFromSearch,templateRunPath,toggle} from "./report-templates";
describe("report templates",()=>{
 it("shows decide buttons only to a second person with manage rights",()=>{
  expect(templateActions({status:"DRAFT",submittedBy:null},"u1",true)).toEqual(["SUBMIT","RETIRE"]);
  expect(templateActions({status:"IN_REVIEW",submittedBy:"u1"},"u1",true)).toEqual(["RETIRE"]);
  expect(templateActions({status:"IN_REVIEW",submittedBy:"u1"},"u2",true)).toEqual(["APPROVE","REJECT","RETIRE"]);
  expect(templateActions({status:"IN_REVIEW",submittedBy:"u1"},"u2",false)).toEqual([]);
  expect(templateActions({status:"RETIRED",submittedBy:null},"u2",true)).toEqual([]);
 });
 it("orders columns and builds paths",()=>{
  expect(toggle(["a"],"b")).toEqual(["a","b"]);expect(toggle(["a","b"],"a")).toEqual(["b"]);
  expect(move(["a","b","c"],"c",-1)).toEqual(["a","c","b"]);expect(move(["a","b"],"a",-1)).toEqual(["a","b"]);
  expect(templateRunPath("t 1","2026-12-01","2026-12-07")).toBe("reports/templates/t%201/run?from=2026-12-01&to=2026-12-07");
  expect(templateIdFromSearch("?report=x&templateId=abc")).toBe("abc");expect(templateIdFromSearch("?templateId=a/b")).toBeNull();
 });
});
