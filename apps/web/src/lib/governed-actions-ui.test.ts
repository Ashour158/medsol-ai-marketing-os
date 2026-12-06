import {describe,expect,it} from "vitest";
import {agencyGrantBody,archiveSummary,canSendLessons,conflictDecideBody,conflictResolveBody,defaultSyncPeriod,grantState,
 measurementAccountsFor,measurementSyncBody,renderRequestError,syncSummary} from "./governed-actions-ui";

describe("knowledge conflict resolution bodies",()=>{
 it("builds resolve and decide bodies and rejects short reasons",()=>{
  expect(conflictResolveBody("KEEP_FROM","  Newer label is authoritative ")).toEqual({ok:true,body:{outcome:"KEEP_FROM",reason:"Newer label is authoritative"}});
  expect(conflictResolveBody("DELETE","Newer label is authoritative").ok).toBe(false);
  expect(conflictResolveBody("BOTH_VALID","short").ok).toBe(false);
  expect(conflictDecideBody("APPROVED","Checked both sources")).toEqual({ok:true,body:{decision:"APPROVED",reason:"Checked both sources"}});
  expect(conflictDecideBody("APPROVE","Checked both sources").ok).toBe(false);
 });
});
describe("agency grants",()=>{
 const now=new Date(2026,11,6,10,0);
 it("builds a grant expiring at the end of the chosen local day within 90 days",()=>{
  const r=agencyGrantBody({agencyOrganizationId:" agency-1 ",brandId:"b1",actions:["CAMPAIGN_READ","CAMPAIGN_READ"],expiresOn:"2026-12-20"},now);
  expect(r).toEqual({ok:true,body:{agencyOrganizationId:"agency-1",brandId:"b1",actions:["CAMPAIGN_READ"],expiresAt:new Date(2026,11,20,23,59).toISOString()}});
 });
 it("refuses publishing actions, missing brand, bad ids and out-of-range expiry",()=>{
  const base={agencyOrganizationId:"agency-1",brandId:"b1",actions:["CAMPAIGN_READ"],expiresOn:"2026-12-20"};
  expect(agencyGrantBody({...base,actions:["PUBLISH"]},now).ok).toBe(false);
  expect(agencyGrantBody({...base,actions:[]},now).ok).toBe(false);
  expect(agencyGrantBody({...base,brandId:""},now).ok).toBe(false);
  expect(agencyGrantBody({...base,agencyOrganizationId:"a/b"},now).ok).toBe(false);
  expect(agencyGrantBody({...base,expiresOn:"2027-06-01"},now).ok).toBe(false);
  expect(agencyGrantBody({...base,expiresOn:"2026-12-05"},now).ok).toBe(false);
 });
 it("describes grant state",()=>{
  expect(grantState({status:"REVOKED",expiresAt:"2027-01-01T00:00:00Z",acceptance:null},now)).toBe("Revoked");
  expect(grantState({status:"ACTIVE",expiresAt:"2026-01-01T00:00:00Z",acceptance:null},now)).toBe("Expired");
  expect(grantState({status:"ACTIVE",expiresAt:"2027-01-01T00:00:00Z",acceptance:null},now)).toBe("Waiting for the agency to accept");
  expect(grantState({status:"ACTIVE",expiresAt:"2027-01-01T00:00:00Z",acceptance:{acceptedAt:"2026-12-01"}},now)).toBe("Active");
 });
});
describe("close-out archive and lessons",()=>{
 it("summarizes the archive bundle without claiming payment status",()=>{
  const lines=archiveSummary({openPurchases:[{}],openTasks:[],settlementEvidence:[{},{}],activeAssets:[],complete:false});
  expect(lines).toContain("Open purchases: 1");expect(lines).toContain("Approved settlement evidence: 2");
  expect(lines.join(" ")).toMatch(/not tracked here/);
 });
 it("offers lessons only for accepted close-outs with both permissions",()=>{
  expect(canSendLessons("REVIEW_ACCEPTED",["budget:manage","knowledge:manage"])).toBe(true);
  expect(canSendLessons("IN_REVIEW",["budget:manage","knowledge:manage"])).toBe(false);
  expect(canSendLessons("REVIEW_ACCEPTED",["budget:manage"])).toBe(false);
 });
});
describe("measurement sync",()=>{
 it("reads registered accounts per connector from the company setting",()=>{
  const setting=["analytics.ga4:123456","ads.meta:act_9","analytics.ga4:123456","analytics.ga4: ",7,"analytics.ga4x:1"];
  expect(measurementAccountsFor(setting,"analytics.ga4")).toEqual(["123456"]);
  expect(measurementAccountsFor(setting,"ads.meta")).toEqual(["act_9"]);
  expect(measurementAccountsFor(undefined,"ads.meta")).toEqual([]);
 });
 it("defaults to the 30 local days ending yesterday and validates the body",()=>{
  expect(defaultSyncPeriod(new Date(2026,2,1,0,30))).toEqual({periodStart:"2026-01-30",periodEnd:"2026-02-28"});
  expect(measurementSyncBody({connectorId:"analytics.ga4",periodStart:"2026-11-01",periodEnd:"2026-11-30",account:"123"}).ok).toBe(true);
  expect(measurementSyncBody({connectorId:"email.sendgrid",periodStart:"2026-11-01",periodEnd:"2026-11-30",account:"123"}).ok).toBe(false);
  expect(measurementSyncBody({connectorId:"analytics.ga4",periodStart:"2026-11-30",periodEnd:"2026-11-01",account:"123"}).ok).toBe(false);
  expect(measurementSyncBody({connectorId:"analytics.ga4",periodStart:"2026-11-01",periodEnd:"2026-11-30",account:" "}).ok).toBe(false);
 });
 it("shows block reasons plainly, and counts and unmatched codes when synced",()=>{
  expect(syncSummary({status:"BLOCKED",blockReasons:["Live connectors are switched off for this deployment."],recorded:0,replayed:0,conflicts:[],unmatched:[]}))
   .toEqual({blocked:true,lines:["Live connectors are switched off for this deployment."]});
  const s=syncSummary({status:"SYNCED",blockReasons:[],recorded:4,replayed:1,conflicts:[{campaignCode:"C1",metricKey:"clicks",currency:null}],unmatched:["SPRING","X9"]});
  expect(s.blocked).toBe(false);
  expect(s.lines[0]).toMatch(/^Recorded: 4/);
  expect(s.lines).toContain("No campaign with this code: SPRING, X9");
  expect(s.lines).toContain("Provider restatements not applied: 1");
 });
});
describe("motion render errors",()=>{
 it("shows the API's rendering-not-enabled message as is",()=>{
  expect(renderRequestError(new Error("Video rendering is not enabled on this server"))).toBe("Video rendering is not enabled on this server");
  expect(renderRequestError(new Error("Project changed since you opened it; reload"))).toBe("Could not queue the render. Project changed since you opened it; reload");
  expect(renderRequestError(new Error("CODE_X"))).toBe("Could not queue the render.");
 });
});
