import {describe,expect,it} from "vitest";
import {decodeSignedKit,rolloutActions,teachingRetentionLabel,type SkillRollout,type TeachingRetention} from "./z7b-runtime";

describe("Agent Studio runtime and signed kit controls",()=>{
 const rollout:SkillRollout={id:"rollout",agentId:"MKT-CMO-001",skillKey:"ASSESS_OBJECTIVE",canaryPercent:10,createdBy:"maker",version:1,status:"IN_REVIEW"};
 it("shows eligible independent decisions and allows an authorized operator to roll back",()=>{
  expect(rolloutActions(rollout,"maker",true)).toEqual([]);
  expect(rolloutActions(rollout,"reviewer",false)).toEqual([]);
  expect(rolloutActions(rollout,"reviewer",true)).toEqual(["DECIDE"]);
  expect(rolloutActions({...rollout,status:"CANARY"},"reviewer",true)).toEqual(["PROMOTE","ROLLBACK"]);
  expect(rolloutActions({...rollout,status:"CANARY"},"maker",true)).toEqual(["ROLLBACK"]);
 });
 it("uses the retention expiry and explicit retirement state",()=>{
  const row:TeachingRetention={id:"example",profileId:"profile",label:"NEGATIVE",split:"HELD_OUT",version:1,status:"APPROVED",
   retentionUntil:"2025-01-01T00:00:00.000Z",retentionState:"RETAINED"};
  expect(teachingRetentionLabel(row,Date.parse("2024-12-31"))).toBe("Retained until 2025-01-01");
  expect(teachingRetentionLabel(row,Date.parse("2025-01-01"))).toBe("Expired");
  expect(teachingRetentionLabel({...row,retentionState:"RETIRED"},Date.parse("2024-12-31"))).toBe("Retired");
 });
 it("reads the original signed fields without treating an unsigned manifest as a package",()=>{
  const envelope={manifest:{format:1},signature:"signature",signerKeyId:"reviewed-signer"};
  expect(decodeSignedKit(JSON.stringify(envelope))).toEqual(envelope);
  expect(()=>decodeSignedKit(JSON.stringify(envelope.manifest))).toThrow("signature");
  expect(()=>decodeSignedKit("draft text")).toThrow("valid signed");
 });
});
