import {describe,expect,it} from "vitest";
import {markVisited,resolveActiveSection,visibleSections} from "./section-tabs";

const S=[{id:"a",label:"A"},{id:"b",label:"B",visible:false},{id:"c",label:"C"}];

describe("section tabs",()=>{
 it("hides sections marked invisible",()=>{
  expect(visibleSections(S).map(s=>s.id)).toEqual(["a","c"]);
 });
 it("falls back to the first visible section",()=>{
  expect(resolveActiveSection(S,undefined)).toBe("a");
  expect(resolveActiveSection(S,"b")).toBe("a");
  expect(resolveActiveSection(S,"zzz")).toBe("a");
  expect(resolveActiveSection(S,"c")).toBe("c");
  expect(resolveActiveSection([{id:"x",label:"X",visible:false}],"x")).toBe("");
 });
 it("records visited sections once",()=>{
  expect(markVisited(["a"],"c")).toEqual(["a","c"]);
  expect(markVisited(["a","c"],"c")).toEqual(["a","c"]);
  expect(markVisited(["a"],"")).toEqual(["a"]);
 });
});
