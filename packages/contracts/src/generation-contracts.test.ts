import {describe,expect,it} from "vitest";
import {
 APPROVAL_OBJECT_TYPES,
 openApprovalSteps,
 SETTINGS_SCHEMA,
 requiredApprovalSteps,
 validateSetting,
 type ApprovalRule,
} from "./launch-settings.js";
import {
 GENERATION_BUDGET_LEVELS,
 GENERATION_MODES,
 GENERATION_REFUSALS,
 GENERATION_UNITS,
 MICROS_PER_MINOR_UNIT,
 generationCostMicros,
 generationIntentIssues,
 generationScopePayload,
 type GenerationIntent,
} from "./generation.js";

/**
 * A1 contract gates. Each test here is a rule the build must not lose:
 * the approval list cannot grow without a floor, the cap is one setting in minor units,
 * and the scope digest covers what would render and nothing else.
 */

const imageIntent: GenerationIntent = {
 brandId: "brand-1",
 brandRevision: "bm-7",
 mode: "IMAGE",
 prompt: "a quiet product shot on warm paper",
 modelKey: "image.standard",
 modelVersion: "2026-12-01",
 seed: 424242,
 count: 2,
 aspect: "1:1",
 referenceAssetIds: ["asset-b", "asset-a"],
};

const { count: _imageCount, ...imageBase } = imageIntent;
const videoIntent: GenerationIntent = {
 ...imageBase,
 mode: "VIDEO",
 durationSeconds: 6.5,
 aspect: "16:9",
 modelKey: "video.standard",
};

describe("generation approval object type", () => {
 it("GENERATION is a governed object type", () => {
  expect(APPROVAL_OBJECT_TYPES).toContain("GENERATION");
 });

 it("every object type has a platform floor at R2, so no rule can un-govern one", () => {
  // The floor map is typed as a full Record, so this fails to compile if a value is added without a floor.
  // At runtime it proves each one produces a step even with no rules configured.
  for (const objectType of APPROVAL_OBJECT_TYPES) {
   const steps = requiredApprovalSteps([], { objectType, risk: "R2" });
   expect(steps.length, objectType).toBe(1);
   expect(steps[0]!.ruleId).toBe("platform-floor");
   // A requirement on the voter, never a step to vote.
   expect(steps[0]!.requirement, objectType).toBe("PERMISSION");
   expect(steps[0]!.permission, objectType).toBeTruthy();
   expect(openApprovalSteps(steps, () => 0), objectType).toEqual([]);
  }
 });

 /**
  * The platform floor is appended, not replaced. A configured GENERATION rule adds a step; it cannot
  * require less authority than creative:approve, because that permission is the whole point of the
  * capability. Before this, the floor was pushed only when no rule matched, so a rule requiring
  * creative:view was the only approver: true for all seven pre-existing object types too.
  */
 it("joins a configured rule rather than being replaced by it", () => {
  const weakRule: ApprovalRule = {
   id: "r1", name: "Weak generation rule", objectType: "GENERATION", enabled: true,
   when: { minRisk: "R2" },
   require: { permission: "creative:view", approvals: 1 },
  };
  const steps = requiredApprovalSteps([weakRule], { objectType: "GENERATION", risk: "R2" });
  expect(steps.map(s => s.permission)).toEqual(["creative:view", "creative:approve"]);
  expect(steps.map(s => s.ruleId)).toEqual(["r1", "platform-floor"]);
  // Only the rule is votable; the floor gates who may vote on it.
  expect(openApprovalSteps(steps, () => 0).map(s => s.ruleId)).toEqual(["r1"]);
 });

 it("cannot be lowered by a rule that asks for less authority than the floor", () => {
  // The weakest rule a tenant can write still leaves the floor standing at R2 and above.
  const weakRule: ApprovalRule = {
   id: "r1", name: "Viewer approval", objectType: "GENERATION", enabled: true,
   when: {}, require: { permission: "creative:view", approvals: 1 },
  };
  for (const risk of ["R2", "R3", "R4"] as const) {
   const steps = requiredApprovalSteps([weakRule], { objectType: "GENERATION", risk });
   const floor = steps.find(s => s.ruleId === "platform-floor");
   expect(floor, risk).toBeDefined();
   expect(floor!.permission, risk).toBe("creative:approve");
  }
 });

 it("a stored rule for an object type a reader does not know is inert, not an error", () => {
  // Rolling deploys: an older instance meets a rule naming a newer object type. It must be skipped.
  const futureRule = { id: "f1", name: "Future type", objectType: "SOMETHING_NEW", enabled: true, when: {}, require: { permission: "creative:approve", approvals: 1 } } as unknown as ApprovalRule;
  expect(() => requiredApprovalSteps([futureRule], { objectType: "CREATIVE", risk: "R2" })).not.toThrow();
  expect(requiredApprovalSteps([futureRule], { objectType: "CREATIVE", risk: "R2" }).map(s => s.ruleId)).toEqual(["platform-floor"]);
  expect(openApprovalSteps(requiredApprovalSteps([futureRule], { objectType: "CREATIVE", risk: "R2" }), () => 0)).toEqual([]);
 });
});

describe("the generation cap setting", () => {
 const cap = SETTINGS_SCHEMA.find(s => s.key === "org.generationCapMinor");

 it("exists once, at organization scope, in minor units, raised by operations:manage", () => {
  expect(cap).toBeDefined();
  expect(SETTINGS_SCHEMA.filter(s => s.key === "org.generationCapMinor")).toHaveLength(1);
  expect(cap!.scope).toBe("ORGANIZATION");
  expect(cap!.type).toBe("integer");
  expect(cap!.editPermission).toBe("operations:manage");
  expect(cap!.default).toBe(5000);
  expect(cap!.min).toBe(0);
 });

 it("defaults to fifty in the tenant currency, and the conversion to micros is named", () => {
  // 5,000 minor units of 50.00; the ledger is micros, so the comparison multiplies by 10,000.
  expect(cap!.default).toBe(5000);
  expect(MICROS_PER_MINOR_UNIT).toBe(10_000);
  expect((cap!.default as number) * MICROS_PER_MINOR_UNIT).toBe(50_000_000);
 });

 it("refuses a negative cap and a value that is not an integer", () => {
  expect(validateSetting("org.generationCapMinor", -1).ok).toBe(false);
  expect(validateSetting("org.generationCapMinor", 12.5).ok).toBe(false);
  expect(validateSetting("org.generationCapMinor", 0).ok).toBe(true);
  expect(validateSetting("org.generationCapMinor", 7500).ok).toBe(true);
 });
});

describe("generation scope digest", () => {
 it("is stable for the same intent, including reference order", () => {
  expect(generationScopePayload(imageIntent)).toBe(generationScopePayload({ ...imageIntent }));
 });

 it("changes when anything that would render differently changes", () => {
  const base = generationScopePayload(imageIntent);
  const mutations: GenerationIntent[] = [
   { ...imageIntent, prompt: imageIntent.prompt + " " },
   { ...imageIntent, seed: 424243 },
   { ...imageIntent, count: 3 },
   { ...imageIntent, aspect: "16:9" },
   { ...imageIntent, modelVersion: "2026-12-02" },
   { ...imageIntent, brandRevision: "bm-8" },
   { ...imageIntent, referenceAssetIds: ["asset-a", "asset-b"] },
  ];
  for (const mutation of mutations) expect(generationScopePayload(mutation)).not.toBe(base);
 });

 it("does not change when only the campaign attachment changes", () => {
  // Attaching to a campaign is not a change to the artifact, so it must not invalidate an approval.
  expect(generationScopePayload({ ...imageIntent, campaignId: "c-1" })).toBe(generationScopePayload({ ...imageIntent, campaignId: "c-2" }));
 });

 it("keeps optional fields present as null so two intents cannot collide by omission", () => {
  const withNulls = generationScopePayload(imageIntent);
  expect(withNulls).toContain('"durationSeconds":null');
  expect(withNulls).toContain('"count":2');
  expect(withNulls).not.toContain('campaignId');
 });
});

describe("generation cost", () => {
 it("multiplies quantity by the unit price once, in micros", () => {
  expect(generationCostMicros(1, 40_000)).toBe(40_000);
  expect(generationCostMicros(3, 40_000)).toBe(120_000);
 });

 it("handles fractional seconds without float drift", () => {
  expect(generationCostMicros(6.5, 900_000)).toBe(5_850_000);
  expect(generationCostMicros(0.1, 900_000)).toBe(90_000);
  expect(generationCostMicros(12.345, 1_000_000)).toBe(12_345_000);
 });

 it("refuses a zero or negative quantity and a non-integer price", () => {
  expect(() => generationCostMicros(0, 40_000)).toThrow();
  expect(() => generationCostMicros(-1, 40_000)).toThrow();
  expect(() => generationCostMicros(1, 40_000.5)).toThrow();
 });
});

describe("generation intent shape", () => {
 it("accepts a well formed image and video intent", () => {
  expect(generationIntentIssues(imageIntent)).toEqual([]);
  expect(generationIntentIssues(videoIntent)).toEqual([]);
 });

 it("requires a brand revision and a model version, because neither is reproducible without one", () => {
  expect(generationIntentIssues({ ...imageIntent, brandRevision: " " })).toContain("brandRevision is required: a generation is pinned to one brand revision");
  expect(generationIntentIssues({ ...imageIntent, modelVersion: "" })).toContain("modelVersion is required: a price and a result are only reproducible with a version");
 });

 it("keeps the two modes disjoint: no count on video, no duration on image", () => {
  expect(generationIntentIssues({ ...imageIntent, durationSeconds: 4 })).toContain("an image intent has no duration");
  expect(generationIntentIssues({ ...videoIntent, count: 2 })).toContain("a video intent has no image count");
 });

 it("bounds what a single job may ask for", () => {
  expect(generationIntentIssues({ ...imageIntent, count: 11 }).length).toBeGreaterThan(0);
  expect(generationIntentIssues({ ...videoIntent, durationSeconds: 61 }).length).toBeGreaterThan(0);
  expect(generationIntentIssues({ ...imageIntent, referenceAssetIds: Array.from({ length: 9 }, (_, i) => "a" + i) }).length).toBeGreaterThan(0);
 });

 it("publishes the vocabularies the screens and the API share", () => {
  expect(GENERATION_MODES).toEqual(["IMAGE", "VIDEO"]);
  expect(GENERATION_UNITS).toEqual(["IMAGE", "SECOND"]);
  expect(GENERATION_BUDGET_LEVELS).toEqual(["JOB", "CAMPAIGN_LINE", "TENANT_DAY", "PLAN_MONTH"]);
  expect(GENERATION_REFUSALS).toContain("PRICE_UNKNOWN");
  expect(GENERATION_REFUSALS).toContain("BUDGET");
 });
});
