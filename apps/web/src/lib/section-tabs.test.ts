import {describe,expect,it} from "vitest";
import {tabFocusIndex,markVisited,resolveActiveSection,visibleSections} from "./section-tabs";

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

describe("workspace keyboard navigation",()=>{
 it("mirrors horizontal focus movement and wraps at the boundaries",()=>{
  expect(tabFocusIndex("ArrowRight",0,3,false)).toBe(1);
  expect(tabFocusIndex("ArrowLeft",0,3,false)).toBe(2);
  expect(tabFocusIndex("ArrowRight",0,3,true)).toBe(2);
  expect(tabFocusIndex("ArrowLeft",2,3,true)).toBe(0);
 });
 it("leaves Tab, activation and invalid lists to the browser",()=>{
  expect(tabFocusIndex("Home",1,3,true)).toBe(0);
  expect(tabFocusIndex("End",1,3,false)).toBe(2);
  for(const key of ["Tab","Enter"," "])expect(tabFocusIndex(key,0,2,false)).toBeNull();
  expect(tabFocusIndex("Home",0,0,false)).toBeNull();
 });
});
