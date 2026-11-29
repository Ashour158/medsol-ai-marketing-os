import {describe,expect,it} from "vitest";
import {allowedControls,diffGraphs,diffIsEmpty,edgesToText,exportPackage,handoverProblems,linearGraph,parseEdgesText,parsePackage,runStatusLabel} from "./workflow-studio";

describe("workflow studio helpers",()=>{
 it("builds a linear starter graph with numbered steps",()=>{
  const g=linearGraph("launch",1,[{type:"AGENT_TASK",agentId:"MKT-STR-001"},{type:"APPROVAL"}]);
  expect(g.nodes.map(n=>n.id)).toEqual(["start","step-01","step-02","end"]);
  expect(edgesToText(g.edges)).toBe("start -> step-01\nstep-01 -> step-02\nstep-02 -> end");
 });
 it("parses edge text and reports bad lines",()=>{
  expect(parseEdgesText("a -> b\n\n b->c ")).toEqual({edges:[{from:"a",to:"b"},{from:"b",to:"c"}],errors:[]});
  expect(parseEdgesText("a to b").errors).toEqual(['Line 1: use "from -> to"']);
 });
 it("diffs two versions by node and edge",()=>{
  const a=linearGraph("x",1,[{type:"AGENT_TASK",agentId:"MKT-STR-001"},{type:"APPROVAL"}]);
  const b={...a,version:2,nodes:[...a.nodes.map(n=>n.id==="step-01"?{...n,agentId:"MKT-CONT-001"}:n),{id:"extra",type:"HUMAN_TASK"}],
   edges:[...a.edges,{from:"step-02",to:"extra"}]};
  expect(diffGraphs(a,b)).toEqual({addedNodes:["extra"],removedNodes:[],changedNodes:["step-01"],addedEdges:["step-02 -> extra"],removedEdges:[]});
  expect(diffIsEmpty(diffGraphs(a,a))).toBe(true);
 });
 it("round-trips a package and refuses unknown formats",()=>{
  const g=linearGraph("pkg",3,[{type:"APPROVAL"}]);
  const text=exportPackage({kind:"WORKFLOW",blueprintId:"pkg",definitionVersion:3,title:"Package",description:"",graph:g,stepSettings:{},team:null,compiledDigest:null});
  const back=parsePackage(text);
  expect(back.ok&&back.value).toMatchObject({kind:"WORKFLOW",blueprintId:"pkg",definitionVersion:3,graph:g});
  expect(parsePackage('{"format":"other"}')).toEqual({ok:false,error:"Unsupported package format; expected medsol.blueprint-package/v1"});
  expect(parsePackage("nope")).toEqual({ok:false,error:"Not valid JSON"});
 });
 it("explains typed handover mismatches",()=>{
  expect(handoverProblems([{agentId:"A",roleLabel:"Analyst",input:"Brief.v1",output:"Research.v1"},{agentId:"B",roleLabel:"Writer",input:"Notes.v1",output:"Copy.v1"}]))
   .toEqual(["Analyst hands on Research.v1 but Writer expects Notes.v1"]);
 });
 it("offers only the supervision controls the server allows",()=>{
  expect(allowedControls({status:"RUNNING",paused:false})).toEqual(["PAUSE","TERMINATE","GUIDANCE"]);
  expect(allowedControls({status:"BLOCKED",paused:true})).toEqual(["RESUME","TERMINATE","GUIDANCE"]);
  expect(allowedControls({status:"BLOCKED",paused:false})).toEqual(["GUIDANCE"]);
  expect(allowedControls({status:"CANCELLED",paused:false})).toEqual([]);
  expect(runStatusLabel({status:"BLOCKED",paused:true,pausedFrom:"WAITING_APPROVAL"})).toBe("Paused by a supervisor (was waiting approval)");
 });
});
