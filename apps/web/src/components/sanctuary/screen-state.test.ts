import {describe,expect,it} from "vitest";
import {feedbackView,userFacingError} from "./screen-state";
import {ACCESS_DENIED_TEXT,ApiError} from "../../lib/access-denied";

const base={loading:false,error:"",notice:"",emptyText:"Nothing to report."};

describe("feedbackView",()=>{
 it("shows an error instead of a skeleton, so a slow failure cannot paint over the alert",()=>{
  expect(feedbackView({...base,loading:true,error:"Boom"})).toEqual({kind:"error",message:"Boom"});
 });
 it("shows the skeleton only while loading with nothing else to say",()=>{
  expect(feedbackView({...base,loading:true})).toEqual({kind:"loading"});
  expect(feedbackView({...base,loading:true,notice:"Saved"})).toEqual({kind:"loading"});
 });
 it("treats a permission refusal as a refusal, not as an error",()=>{
  expect(feedbackView({...base,error:"Marketing permission denied: workflow:view"})).toEqual({kind:"refused"});
  expect(feedbackView({...base,error:"You don't have access to this information. Ask your organization administrator if you need it."})).toEqual({kind:"refused"});
  expect(feedbackView({...base,error:"Maker cannot approve their own submission"})).toEqual({kind:"error",message:"Maker cannot approve their own submission"});
 });
 it("shows a notice",()=>{
  expect(feedbackView({...base,notice:"Saved"})).toEqual({kind:"notice",message:"Saved"});
 });
 it("says something honest when there is nothing to report",()=>{
  expect(feedbackView(base)).toEqual({kind:"empty",message:"Nothing to report."});
 });
 it("returns exactly one state for every combination of its inputs",()=>{
  for(const loading of [false,true])for(const error of ["","Boom"])for(const notice of ["","Saved"]){
   const view=feedbackView({...base,loading,error,notice});
   expect(["loading","refused","error","notice","empty"]).toContain(view.kind);
  }
 });
});

describe("userFacingError",()=>{
 it("keeps the message the API wrote",()=>{
  expect(userFacingError(new ApiError("Maker cannot approve their own submission",409),"Fallback"))
   .toBe("Maker cannot approve their own submission");
 });
 it("maps a permission refusal to the standard access sentence",()=>{
  expect(userFacingError(new ApiError("Marketing permission denied: workflow:view",403),"Fallback"))
   .toBe(ACCESS_DENIED_TEXT);
 });
 it("never prints anything that is not an ApiError",()=>{
  expect(userFacingError(new TypeError("fetch failed"),"Fallback")).toBe("Fallback");
  expect(userFacingError(new Error("NetworkError when attempting to fetch resource."),"Fallback")).toBe("Fallback");
  expect(userFacingError("fetch failed","Fallback")).toBe("Fallback");
  expect(userFacingError(null,"Fallback")).toBe("Fallback");
  expect(userFacingError(undefined,"Fallback")).toBe("Fallback");
 });
 it("falls back when an ApiError carries no message",()=>{
  expect(userFacingError(new ApiError("   ",500),"Fallback")).toBe("Fallback");
 });
});
