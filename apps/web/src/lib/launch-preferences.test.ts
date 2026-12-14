import {afterEach,describe,expect,it,vi} from "vitest";
import {ApiError} from "./access-denied";
import {canAddObjective,objectiveError,saveLanguage} from "./launch-preferences";
import type {WorkspaceSession} from "./workspace-session";

const manager:WorkspaceSession={userId:"me",organizationId:"org",email:"m@example.invalid",permissions:["campaign:edit","notifications:view"],role:"MARKETING_MANAGER"};
const doc={organizationId:"org",scope:"USER",scopeRef:"me",version:3,values:{"user.locale":"en"}};
afterEach(()=>{vi.unstubAllGlobals();});
describe("first campaign and personal language",()=>{
 it("requires the manager permission and a role allowed to plan across brands",()=>{
  expect(canAddObjective(manager)).toBe(true);
  expect(canAddObjective({...manager,permissions:[]})).toBe(false);
  expect(canAddObjective({...manager,brandScoped:true})).toBe(false);
  expect(canAddObjective({...manager,role:"MARKETING_SPECIALIST"})).toBe(false);
 });
 it("explains denied and invalid requests without leaking policy details",()=>{
  expect(objectiveError(new ApiError("PRIVATE",403))).toContain("manager");
  expect(objectiveError(new ApiError("PRIVATE",400))).toContain("3–160");
  expect(objectiveError(Error("PRIVATE"))).not.toContain("PRIVATE");
 });
 it("only patches the current user's locale with the version just read",async()=>{
  const request=vi.fn().mockResolvedValueOnce(Response.json(doc)).mockResolvedValueOnce(Response.json({...doc,version:4,values:{"user.locale":"ar"}}));
  vi.stubGlobal("fetch",request);
  await saveLanguage(manager,"ar");
  expect(request.mock.calls[0]?.[0]).toBe("/api/marketing/admin/settings?scope=USER&ref=me");
  expect(JSON.parse(request.mock.calls[1]?.[1].body)).toEqual({scope:"USER",ref:"me",expectedVersion:3,patch:{"user.locale":"ar"}});
 });
 it.each([{scopeRef:"other"},{organizationId:"other"},{scope:"ORGANIZATION"},{version:-1}])("refuses a mismatched settings response %o",async change=>{
  const request=vi.fn().mockResolvedValueOnce(Response.json({...doc,...change}));
  vi.stubGlobal("fetch",request);
  await expect(saveLanguage(manager,"ar")).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(1);
 });
 it("does not retry over a conflicting revision",async()=>{
  const request=vi.fn().mockResolvedValueOnce(Response.json(doc)).mockResolvedValueOnce(Response.json({message:"Conflict"},{status:409}));
  vi.stubGlobal("fetch",request);
  await expect(saveLanguage(manager,"ar")).rejects.toMatchObject({status:409});
  expect(request).toHaveBeenCalledTimes(2);
 });
});
