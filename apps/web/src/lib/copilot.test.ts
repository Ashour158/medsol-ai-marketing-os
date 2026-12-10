import {describe,expect,it} from "vitest";
import {commentCounts,draftRows,fieldAnchor,latestDraftMessage,saveRequirement,severityTone,sortComments,splitModePrefix,type CopilotDraft,type CopilotMessage,type ReviewComment} from "./copilot";

const c=(severity:ReviewComment["severity"],field:string):ReviewComment=>({code:"X",severity,field,message:"m",source:"RULE"});
describe("WF96 co-pilot web helpers",()=>{
 it("orders and counts comments by severity",()=>{
  const s=sortComments([c("INFO","a"),c("WARNING","b"),c("BLOCKER","z"),c("BLOCKER","c")]);
  expect(s.map(x=>x.severity+x.field)).toEqual(["BLOCKERc","BLOCKERz","WARNINGb","INFOa"]);
  expect(commentCounts(s)).toEqual({blockers:2,warnings:1,info:1});
  expect(severityTone("BLOCKER")).toBe("danger");expect(severityTone("INFO")).toBe("neutral");
 });
 it("builds safe anchors for field links",()=>{
  expect(fieldAnchor("m:1","shots[0].fields.title")).toBe("copilot-m1-shots-0-fields-title");
 });
 it("flattens drafts for preview",()=>{
  const d:CopilotDraft={kind:"STRATEGY",objectives:["Grow"],audience:"A",messages:["M"],currency:"EGP",budgetMinor:150000,startDate:"2027-01-01",endDate:"2027-01-31",
   tactics:[{name:"t",channel:"SOCIAL",objective:"o",budgetMinor:150000}],budgetSplit:[{channel:"SOCIAL",percent:100,amountMinor:150000}]};
  const rows=draftRows(d);
  expect(rows.find(r=>r.field==="budgetMinor")?.value).toBe("1,500 EGP");
  expect(rows.at(-1)).toEqual({field:"tactics[0]",label:"Split: SOCIAL",value:"1,500 EGP (100%)"});
  expect(draftRows({kind:"COPY",channel:"SOCIAL",headline:"H",body:"B",cta:"C",link:null}).map(r=>r.value)).toEqual(["SOCIAL","H","B","C",""]);
  expect(draftRows({kind:"STORYBOARD",title:"T",locale:"en",scenes:[{id:"s",template:"FEATURE_LIST",seconds:5,fields:{heading:"H",items:["a","b"]}}],totalSeconds:5})[2]?.value).toBe("H — a, b");
 });
 it("says what saving needs",()=>{
  const copy:CopilotDraft={kind:"COPY",channel:"SOCIAL",headline:"H",body:"B",cta:"C",link:null};
  expect(saveRequirement(copy,{campaignId:null})).toBe("CAMPAIGN");
  expect(saveRequirement(copy,{campaignId:"c1"})).toBe("NONE");
  expect(saveRequirement({kind:"BRIEF",title:"t",fields:{}},{campaignId:"c1"})).toBe("SERVICE");
  expect(saveRequirement({kind:"STORYBOARD",title:"t",locale:"en",scenes:[],totalSeconds:0},{campaignId:null})).toBe("BRAND");
 });
 it("splits the honest mode prefix from the reply",()=>{
  expect(splitModePrefix("[Guided mode (no AI provider)] What next?")).toEqual({prefix:"Guided mode (no AI provider)",text:"What next?"});
  expect(splitModePrefix("Plain")).toEqual({prefix:null,text:"Plain"});
 });
 it("finds the latest draft",()=>{
  const m=(id:string,draft:boolean):CopilotMessage=>({id,role:"ASSISTANT",skill:null,content:"x",source:"GUIDED",createdAt:"",payload:draft?{draft:{kind:"BRIEF",title:"t",fields:{}}}:null});
  expect(latestDraftMessage([m("a",true),m("b",false),m("c",true),m("d",false)])?.id).toBe("c");
  expect(latestDraftMessage([])).toBeNull();
 });
});
