import {describe,expect,it} from "vitest";
import {GRID,moveNode,positionsFor,pruneLayout,linearGraph} from "./workflow-studio";
describe("Close-out round 2 S09 drag-to-position",()=>{
 const g=linearGraph("flow",1,[{type:"AGENT_TASK",agentId:"MKT-STR-001"},{type:"APPROVAL"}]);
 it("uses saved positions over the automatic layout and grows the canvas to fit",()=>{
  const auto=positionsFor(g,null);
  const moved=positionsFor(g,{"step-01":{x:1200,y:600}});
  expect(moved.pos["step-01"]).toEqual({x:1200,y:600});
  expect(moved.pos.start).toEqual(auto.pos.start);
  expect(moved.width).toBeGreaterThanOrEqual(1200+moved.box.w);
  expect(moved.height).toBeGreaterThanOrEqual(600+moved.box.h);
 });
 it("snaps to the grid and keeps steps on the canvas",()=>{
  expect(moveNode(null,"start",23,-40)).toEqual({start:{x:20,y:0}});
  expect(moveNode({end:{x:5,y:5}},"start",99999,14).start).toEqual({x:5000,y:10});
  expect(GRID).toBe(10);
 });
 it("drops positions of removed steps",()=>{
  expect(pruneLayout({start:{x:0,y:0},gone:{x:10,y:10}},g)).toEqual({start:{x:0,y:0}});
  expect(pruneLayout({gone:{x:10,y:10}},g)).toBeNull();
  expect(pruneLayout(null,g)).toBeNull();
 });
});
