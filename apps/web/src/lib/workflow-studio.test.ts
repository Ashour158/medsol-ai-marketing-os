import {describe,expect,it} from "vitest";
import {allowedControls,diffGraphs,diffIsEmpty,edgesToText,exportPackage,handoverProblems,linearGraph,parseEdgesText,parsePackage,runStatusLabel,connect,disconnect,layoutGraph,removeNode,withTypeDefaults} from "./workflow-studio";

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
 it("Close-out Z2 canvas: lays out by depth, connects safely and removes cleanly",()=>{
  const g={id:"w",version:1,nodes:[{id:"start",type:"TRIGGER"},{id:"a",type:"AGENT_TASK"},{id:"b",type:"HUMAN_TASK"},{id:"end",type:"END"}],
   edges:[{from:"start",to:"a"},{from:"a",to:"b"},{from:"b",to:"end"}]};
  const l=layoutGraph(g);
  expect(l.pos.start!.x).toBeLessThan(l.pos.a!.x);expect(l.pos.a!.x).toBeLessThan(l.pos.b!.x);
  expect(connect(g,"b","a").error).toContain("loop");
  expect(connect(g,"a","start").error).toContain("start");
  expect(connect(g,"end","a").error).toContain("end");
  expect(connect(g,"a","b").error).toBe("Already connected");
  expect(connect(g,"start","b").graph.edges).toHaveLength(4);
  expect(removeNode(g,"a").edges).toEqual([{from:"b",to:"end"}]);
  expect(disconnect(g,"a","b").edges).toHaveLength(2);
  expect(withTypeDefaults({id:"x",type:"HUMAN_TASK"},"DOMAIN_COMMAND")).toMatchObject({command:"CREATE_TASK",engineId:"E37",title:"Follow up"});
  expect(withTypeDefaults({id:"x",type:"HUMAN_TASK"},"SCHEDULE")).toEqual({id:"x",type:"SCHEDULE",delayMinutes:60});
 });
});
