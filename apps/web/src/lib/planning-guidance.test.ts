import {describe,expect,it} from "vitest";
import {pilotMessage} from "@medsol/contracts";
import {activeObjectives,campaignFollowUps,campaignObjectiveHint,copyDraftError,goalsEmptyState,moveBlocker,objectiveApproverRoles,objectiveNextStep,pendingObjectives} from "./planning-guidance";

const en=(s:string)=>s,ar=(s:string)=>pilotMessage("ar",s);
const draft={id:"o1",name:"Grow clinic bookings",status:"DRAFT"},review={id:"o2",name:"Launch physio",status:"IN_REVIEW"},
 active={id:"o3",name:"Retain patients",status:"ACTIVE"},done={id:"o4",name:"Old",status:"COMPLETED"};

describe("objective choices for a new campaign",()=>{
 it("lists only ACTIVE objectives in the campaign dropdown",()=>{
  expect(activeObjectives([draft,review,active,done])).toEqual([active]);
  expect(pendingObjectives([draft,review,active,done])).toEqual([draft,review]);
 });
 it("explains a draft or in-review objective by name instead of offering it",()=>{
  expect(campaignObjectiveHint([draft],en)).toBe("Your objective “Grow clinic bookings” must be submitted and approved by a second person before you can create campaigns for it.");
  expect(campaignObjectiveHint([draft,review],en)).toBe("Your 2 objectives must be submitted and approved by a second person before you can create campaigns for them.");
  expect(campaignObjectiveHint([draft,active],en)).toBeNull();
  expect(campaignObjectiveHint([],en)).toBeNull();
  expect(campaignObjectiveHint([done],en)).toBeNull();
  expect(campaignObjectiveHint([draft],ar)).toContain("Grow clinic bookings");
  expect(campaignObjectiveHint([draft],ar)).not.toContain("{name}");
 });
});

describe("Goals & KPIs empty state",()=>{
 it("counts objectives waiting for approval instead of saying none exist",()=>{
  expect(goalsEmptyState([],en)).toBe("No objectives yet.");
  expect(goalsEmptyState([review],en)).toBe("1 objective is waiting for approval.");
  expect(goalsEmptyState([draft,review],en)).toBe("2 objectives are waiting for approval.");
  expect(goalsEmptyState([draft,active],en)).toBeNull();
  expect(goalsEmptyState([draft,review],ar)).toContain("2");
 });
});

describe("quarterly objective next step",()=>{
 it("tells the creator to submit, then wait for a second person",()=>{
  expect(objectiveNextStep({status:"DRAFT",createdBy:"u1"},"u1","Ana",en)).toEqual(["Next: Submit objective → a second person approves it → then create campaigns."]);
 });
 it("names who can approve and that the requester cannot",()=>{
  expect(objectiveApproverRoles()).toEqual(expect.arrayContaining(["Organization administrator","Marketing director"]));
  expect(objectiveApproverRoles()).not.toContain("Marketing manager");
  const mine=objectiveNextStep({status:"IN_REVIEW",createdBy:"u1"},"u1","Ana",en);
  expect(mine[0]).toContain("Organization administrator, Marketing director");
  expect(mine[1]).toBe("You submitted this objective, so you can't approve it. Ask another approver.");
  expect(objectiveNextStep({status:"IN_REVIEW",createdBy:"u1"},"u2","Ana",en)[1]).toBe("Ana submitted this objective and can't approve it.");
  expect(objectiveNextStep({status:"IN_REVIEW",createdBy:"u1"},"u2","Ana",ar).join(" ")).not.toMatch(/\{(roles|name)\}/);
 });
 it("says campaigns can be created once active",()=>{
  expect(objectiveNextStep({status:"ACTIVE",createdBy:"u1"},"u1","Ana",en)[0]).toMatch(/create campaigns/);
  expect(objectiveNextStep({status:"COMPLETED",createdBy:"u1"},"u1","Ana",en)).toEqual([]);
 });
});

describe("campaign card guidance",()=>{
 it("points an approved campaign to Strategy & briefs and Content studio",()=>{
  expect(campaignFollowUps("APPROVED",en)).toEqual([{label:"Strategy & briefs",href:"/app/strategy"},{label:"Content studio",href:"/app/content"}]);
  expect(campaignFollowUps("IDEA",en)).toEqual([]);
 });
 it("explains every unavailable move",()=>{
  const gates=[{label:"Strategy plan approved",ok:false,blocking:true},{label:"Audience set",ok:false,blocking:false},{label:"Objective",ok:true,blocking:true}];
  expect(moveBlocker({ready:false,gates},true,en)).toBe("Blocked until: Strategy plan approved");
  expect(moveBlocker({ready:true,gates:[]},true,en)).toBeNull();
  expect(moveBlocker({ready:false,gates:[]},true,en)).toMatch(/Refresh/);
  expect(moveBlocker({ready:true,gates:[]},false,en)).toMatch(/campaign edit permission/);
 });
});

describe("copy variant draft validation",()=>{
 it("requires a campaign",()=>{
  expect(copyDraftError("",en)).toBe("Choose a campaign first");
  expect(copyDraftError(" ",en)).toBe("Choose a campaign first");
  expect(copyDraftError("c1",en)).toBeNull();
 });
});
