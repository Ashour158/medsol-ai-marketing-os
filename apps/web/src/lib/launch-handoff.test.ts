import {describe,expect,it} from "vitest";
import {ApiError} from "./access-denied";
import {handoffFailure,handoffMove,handoffNotice,type Handoff} from "./launch-handoff";

const state:Handoff={campaignId:"c",status:"APPROVED",statusLabel:"Approved",simulated:true,nextAction:null,stuck:false,returnedForChanges:false,degraded:null,approval:null};
describe("guided campaign handoff",()=>{
 it("only offers the next governed move to editors",()=>{
  for(const [status,route] of Object.entries({IDEA:"advance",ASSESSMENT:"advance",PROPOSED:"advance",APPROVED:"production",PLANNING:"production",IN_PRODUCTION:"review",REVIEW:"schedule",READY:"report"})){
   expect(handoffMove({...state,status},true)?.route).toBe(route);
   expect(handoffMove({...state,status},false)).toBeNull();
  }
  expect(handoffMove({...state,status:"PROPOSED"},true)?.to).toBe("APPROVAL_PENDING");
  for(const status of ["APPROVAL_PENDING","LIVE","ARCHIVED","invalid"])expect(handoffMove({...state,status},true)).toBeNull();
 });
 it("explains exceptions and offers no automatic move",()=>{
  expect(handoffNotice(state)).toBeNull();
  for(const change of [{stuck:true},{returnedForChanges:true},{degraded:"UNKNOWN_CODE"}]){
   const row={...state,...change};
   expect(handoffNotice(row)).toBeTruthy();
   expect(handoffMove(row,true)).toBeNull();
  }
 });
 it("scopes partial progress and suppresses raw errors",()=>{
  const error=new ApiError("PRIVATE",400,{campaignId:"c",movedSteps:1,currentStatus:"PLANNING",refusedStep:"IN_PRODUCTION"});
  expect(handoffFailure(error,"c")).toContain("Planning saved");
  expect(handoffFailure(error,"other")).not.toContain("Planning saved");
  expect(handoffFailure(new ApiError("PRIVATE",403),"c")).toContain("manager");
  expect(handoffFailure(Error("PRIVATE"),"c")).not.toContain("PRIVATE");
 });
});
