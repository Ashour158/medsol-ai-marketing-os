import {describe,expect,it} from "vitest";
import {educationJourneyPayload,journeyActions} from "./education-journeys";
import type {WorkspaceSession} from "./workspace-session";

const manager:WorkspaceSession={userId:"maker",organizationId:"tenant",email:"maker@example.invalid",role:"MANAGER",permissions:["email:manage"]};
const checker:WorkspaceSession={...manager,userId:"checker",permissions:["email:manage","email:release"]};

describe("education journeys",()=>{
 it("keeps the selected step order and sends delays as integers",()=>{
  const form=new FormData();
  form.set("name"," Welcome ");
  form.set("segment"," Clinics ");
  form.set("startsOn","2026-12-08");
  form.append("contentRef","welcome");
  form.append("delayDays","0");
  form.append("contentRef","guide");
  form.append("delayDays","7");
  expect(educationJourneyPayload(form)).toEqual({
   name:"Welcome",segment:"Clinics",startsOn:"2026-12-08",
   steps:[{contentRef:"welcome",delayDays:0},{contentRef:"guide",delayDays:7}],
  });
 });

 it("offers decisions only to a permitted independent reviewer",()=>{
  const review={status:"IN_REVIEW",submittedBy:"maker"} as const;
  expect(journeyActions(review,checker)).toEqual(["APPROVE","REJECT","RETIRE"]);
  expect(journeyActions(review,{...checker,userId:"maker"})).toEqual(["RETIRE"]);
  expect(journeyActions(review,{...manager,userId:"other"})).toEqual(["RETIRE"]);
  expect(journeyActions(review,{...manager,permissions:["email:view"]})).toEqual([]);
 });

 it("matches the lifecycle for drafts, active, paused and retired journeys",()=>{
  expect(journeyActions({status:"DRAFT",submittedBy:null},manager)).toEqual(["SUBMIT","RETIRE"]);
  expect(journeyActions({status:"ACTIVE",submittedBy:"maker"},manager)).toEqual(["PAUSE","RETIRE"]);
  expect(journeyActions({status:"PAUSED",submittedBy:"maker"},manager)).toEqual(["RETIRE"]);
  expect(journeyActions({status:"RETIRED",submittedBy:"maker"},manager)).toEqual([]);
 });
});
