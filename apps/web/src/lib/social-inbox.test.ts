import {describe,expect,it} from "vitest";
import {canDecideTemplate,canSubmitTemplate,filterThreads,inboxCounts,replyBody,type InboxThread,type ReplyTemplate} from "./social-inbox";

const th=(p:Partial<InboxThread>):InboxThread=>({id:"t",channel:"INSTAGRAM",kind:"COMMENT",authorHandle:"a",lastMessageAt:"",buyerTag:"GENERAL",buyerTagSource:"CLASSIFIER",
 buyerSignals:[],leadCandidate:false,simulated:true,version:1,messages:[],suggestedReply:{text:"",templateId:null,source:"BUILT_IN_SUGGESTION",advisory:true},...p});
const tpl=(p:Partial<ReplyTemplate>):ReplyTemplate=>({id:"x",name:"n",body:"b",intent:"GENERAL",autoSend:false,status:"IN_REVIEW",approvalId:"a",createdBy:"maker",version:2,includesLeadLink:false,updatedAt:"",...p});
describe("social inbox view logic",()=>{
 const list=[th({id:"1",buyerTag:"BUYER_INTENT",leadCandidate:true}),th({id:"2",channel:"TIKTOK"})];
 it("filters and counts",()=>{
  expect(filterThreads(list,"BUYER").map(t=>t.id)).toEqual(["1"]);
  expect(filterThreads(list,"TIKTOK").map(t=>t.id)).toEqual(["2"]);
  expect(inboxCounts(list)).toEqual({total:2,buyers:1,leads:1,simulated:2});
 });
 it("keeps maker and checker apart",()=>{
  expect(canDecideTemplate(tpl({}),"maker",["approvals:decide"])).toBe(false);
  expect(canDecideTemplate(tpl({}),"checker",["approvals:decide"])).toBe(true);
  expect(canDecideTemplate(tpl({}),"checker",[])).toBe(false);
  expect(canSubmitTemplate(tpl({status:"DRAFT"}),"maker")).toBe(true);
  expect(canSubmitTemplate(tpl({status:"DRAFT"}),"other")).toBe(false);
 });
 it("refuses free-text links",()=>{
  expect(replyBody(" hi ",null)).toEqual({text:"hi"});
  expect(replyBody("see https://x",null)).toBeNull();
  expect(replyBody("{{leadLink}}",null)).toBeNull();
  expect(replyBody("",  "t1")).toEqual({templateId:"t1"});
 });
});
