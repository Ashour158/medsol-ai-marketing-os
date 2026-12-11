/**
 * Generation contract, A1.
 *
 * One record type for image and video generation, priced per unit rather than per token.
 * Nothing here calls a provider: the port lives in @medsol/agent-runtime, and the API owns
 * the records. This file is the vocabulary the API, the gateway and the screens share.
 *
 * Three rules are encoded here rather than left to prose:
 *
 * 1. A generation is priced in a unit, never in tokens. An image is one unit, a video is
 *    seconds, and providers bill fractions of a second, so quantity is a decimal.
 * 2. A price is reported by the adapter for an exact quote, and carries the catalog version
 *    it came from. There is no default price and no estimate: `GenerationPrice` has no
 *    optional fields, so a caller cannot construct one without a price it was given.
 * 3. The scope digest covers everything that changes what would be rendered, and nothing
 *    that does not. Approving a digest approves an exact artifact, so the payload is
 *    canonical: fixed key order, no optional-but-omitted keys, numbers normalised. Campaign
 *    and brief attachment are excluded on purpose: they route the work, they do not render it.
 */

/** The two modes of the one module. The mode decides the model, the unit and the ceiling. */
export const GENERATION_MODES = ['IMAGE', 'VIDEO'] as const;
export type GenerationMode = (typeof GENERATION_MODES)[number];

/** What a generation is billed in. Tokens are deliberately absent: that is the text path. */
export const GENERATION_UNITS = ['IMAGE', 'SECOND'] as const;
export type GenerationUnit = (typeof GENERATION_UNITS)[number];

/** Job states. OUTCOME_UNKNOWN is a real state, not an error: it is reconciled, never retried blind. */
export const GENERATION_JOB_STATES = [
  'QUEUED',
  'RUNNING',
  'AWAITING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'FAILED',
  'OUTCOME_UNKNOWN',
] as const;
export type GenerationJobState = (typeof GENERATION_JOB_STATES)[number];

/**
 * The four levels a reservation can be refused at. A refusal names the level, so the user is
 * told which ceiling they hit rather than that something went wrong.
 */
export const GENERATION_BUDGET_LEVELS = ['JOB', 'CAMPAIGN_LINE', 'TENANT_DAY', 'PLAN_MONTH'] as const;
export type GenerationBudgetLevel = (typeof GENERATION_BUDGET_LEVELS)[number];

/** Bounded, exact request for a price. Everything that changes the price is here. */
export interface GenerationQuote {
  readonly mode: GenerationMode;
  /** Catalog model key, e.g. `image.standard`. Never a provider's own model string. */
  readonly modelKey: string;
  /** Exact catalog version the price came from; a price without one cannot be trusted later. */
  readonly modelVersion: string;
  readonly resolution: string;
  /** Images in one job. Required for IMAGE, absent for VIDEO. */
  readonly count?: number;
  /** Seconds of video. Required for VIDEO, absent for IMAGE. */
  readonly durationSeconds?: number;
  readonly frameRate?: number;
}

/** What an adapter reports. Every field required: an unknown price is a refusal, not a zero. */
export interface GenerationPrice {
  readonly unit: GenerationUnit;
  /** Micros of the tenant currency per whole unit (one image, one second). */
  readonly unitPriceMicros: number;
  readonly modelKey: string;
  readonly modelVersion: string;
  readonly resolution: string;
  readonly frameRate?: number;
  /** Catalog revision this price was read from, so an invoice can be traced to it. */
  readonly priceVersion: string;
}

/**
 * The intent a user submits. It is also what the scope digest is taken over, so it holds
 * nothing that a later stage is allowed to change without a new approval.
 */
export interface GenerationIntent {
  readonly brandId: string;
  /** Approved Brand Master revision the intent was written against. */
  readonly brandRevision: string;
  readonly mode: GenerationMode;
  readonly prompt: string;
  readonly modelKey: string;
  readonly modelVersion: string;
  /** Provider seed, so the same intent can be reproduced or refused explicitly. */
  readonly seed: number;
  readonly count?: number;
  readonly durationSeconds?: number;
  readonly aspect: string;
  /** Reference assets, by id, in the order the user picked them. Rights are checked per asset. */
  readonly referenceAssetIds: readonly string[];
  readonly campaignId?: string;
  readonly briefId?: string;
}

/** Refusals are values, not thrown strings: the screen shows the gate and the fix. */
export const GENERATION_REFUSALS = [
  'BRAND_PIN',
  'RIGHTS',
  'LIKENESS',
  'CLAIMS',
  'REGION',
  'PROVIDER_KILL_SWITCH',
  'PRICE_UNKNOWN',
  'BUDGET',
  'APPROVAL',
  'QA',
] as const;
export type GenerationRefusal = (typeof GENERATION_REFUSALS)[number];

/** What a price multiplies by, rounded once, in micros, with no float drift. */
export function generationCostMicros(quantity: number, unitPriceMicros: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('Invalid generation quantity');
  if (!Number.isSafeInteger(unitPriceMicros) || unitPriceMicros < 0) throw new Error('Invalid generation unit price');
  // Decimal quantity (fractional seconds) times an integer micro price; Math.round once, never per step.
  const cost = Math.round(quantity * unitPriceMicros);
  if (!Number.isSafeInteger(cost) || cost < 0) throw new Error('Generation cost overflow');
  return cost;
}

/** Minor units to micros. Named once, here, because the cap is minor and the ledger is micros. */
export const MICROS_PER_MINOR_UNIT = 10_000;

/**
 * The exact object the scope digest is taken over. Fixed key order, every optional field
 * present as null, reference ids in the user's order: two intents that would render the
 * same thing produce the same string, and any change to what would render changes it.
 */
export function generationScopePayload(intent: GenerationIntent): string {
  const ordered = {
    brandId: intent.brandId,
    brandRevision: intent.brandRevision,
    mode: intent.mode,
    prompt: intent.prompt,
    modelKey: intent.modelKey,
    modelVersion: intent.modelVersion,
    seed: intent.seed,
    count: intent.count ?? null,
    durationSeconds: intent.durationSeconds ?? null,
    aspect: intent.aspect,
    referenceAssetIds: [...intent.referenceAssetIds],
    // campaignId and briefId are deliberately absent: attaching a generated artifact to a campaign
    // does not change what would render, so it must not invalidate an approval of the artifact.
  };
  return JSON.stringify(ordered);
}

/** Shape checks that hold for every intent, whichever mode it is. */
export function generationIntentIssues(intent: GenerationIntent): string[] {
  const issues: string[] = [];
  if (!intent.brandId.trim()) issues.push('brandId is required');
  if (!intent.brandRevision.trim()) issues.push('brandRevision is required: a generation is pinned to one brand revision');
  if (!intent.prompt.trim()) issues.push('prompt is required');
  if (!intent.modelKey.trim()) issues.push('modelKey is required');
  if (!intent.modelVersion.trim()) issues.push('modelVersion is required: a price and a result are only reproducible with a version');
  if (!intent.aspect.trim()) issues.push('aspect is required');
  if (!Number.isSafeInteger(intent.seed) || intent.seed < 0) issues.push('seed must be a non-negative integer');
  if (intent.mode === 'IMAGE') {
    if (!Number.isSafeInteger(intent.count) || (intent.count ?? 0) < 1 || (intent.count ?? 0) > 10) issues.push('an image intent needs a count between 1 and 10');
    if (intent.durationSeconds !== undefined) issues.push('an image intent has no duration');
  } else {
    if (!Number.isFinite(intent.durationSeconds) || (intent.durationSeconds ?? 0) <= 0 || (intent.durationSeconds ?? 0) > 60) issues.push('a video intent needs a duration in seconds, up to 60');
    if (intent.count !== undefined) issues.push('a video intent has no image count');
  }
  if (intent.referenceAssetIds.length > 8) issues.push('at most 8 reference assets');
  if (intent.referenceAssetIds.some(id => !id.trim())) issues.push('reference asset ids must not be blank');
  return issues;
}
