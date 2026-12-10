import {afterEach,describe,expect,it,vi} from "vitest";
import {apiJson} from "./workspace-session";
import {ACCESS_DENIED_TEXT,ApiError,friendlyApiMessage,isAccessDenied,loadErrorMessage,needsRegulatedPack} from "./access-denied";

describe("access denial mapping",()=>{
 it("maps raw permission refusals to the standard sentence and keeps other 403 reasons",()=>{
  expect(friendlyApiMessage(403,"Marketing permission denied: READ_AUDIT")).toBe(ACCESS_DENIED_TEXT);
  expect(friendlyApiMessage(403,"Settings viewing permission required")).toBe(ACCESS_DENIED_TEXT);
  expect(friendlyApiMessage(403,"Independent reviewer required: you cannot approve your own submission")).toBe("Independent reviewer required: you cannot approve your own submission");
  expect(friendlyApiMessage(409,"Marketing permission denied: READ_AUDIT")).toBe("Marketing permission denied: READ_AUDIT");
 });
 it("recognises refusals from errors, stringified errors and mapped text",()=>{
  expect(isAccessDenied(new ApiError(ACCESS_DENIED_TEXT,403))).toBe(true);
  expect(isAccessDenied("Error: Marketing permission denied: READ_AUDIT")).toBe(true);
  expect(isAccessDenied(new Error("Project changed since you opened it; reload"))).toBe(false);
  expect(isAccessDenied(new Error("Independent reviewer required: you cannot approve your own submission"))).toBe(false);
 });
 it("never returns the raw refusal text",()=>{
  expect(loadErrorMessage(String(new Error("Marketing permission denied: READ_AUDIT")))).toBe(ACCESS_DENIED_TEXT);
  expect(loadErrorMessage(new Error("Calendar unavailable"))).toBe("Calendar unavailable");
  expect(loadErrorMessage(null,"Could not load")).toBe("Could not load");
 });
});
describe("apiJson",()=>{
 afterEach(()=>vi.unstubAllGlobals());
 it("throws ApiError with the status and never the raw refusal text",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({message:"Marketing permission denied: READ_AUDIT"}),{status:403})));
  const e=await apiJson("brain/runs").catch((x:unknown)=>x) as ApiError;
  expect(e).toBeInstanceOf(ApiError);expect(e.status).toBe(403);expect(e.message).toBe(ACCESS_DENIED_TEXT);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({message:"Approval is already decided"}),{status:409})));
  const c=await apiJson("approvals/decide",{method:"POST",body:{}}).catch((x:unknown)=>x) as ApiError;
  expect(c.status).toBe(409);expect(c.message).toBe("Approval is already decided");
 });
});
describe("regulated industry gate",()=>{
 it("recognises the engagement pack refusal and nothing else",()=>{
  expect(needsRegulatedPack("Professional engagement requires an active regulated industry pack")).toBe(true);
  expect(needsRegulatedPack(new ApiError("Professional engagement requires an active regulated industry pack",403))).toBe(true);
  expect(needsRegulatedPack(ACCESS_DENIED_TEXT)).toBe(false);
  expect(isAccessDenied("Professional engagement requires an active regulated industry pack")).toBe(false);
 });
});
