/**
 * Generation reservation, A2.
 *
 * The arithmetic the cap is enforced with, and the refusal it produces. Pure: no database, no clock,
 * no provider, so the numbers can be tested without a job, a queue or a network.
 *
 * The cap is one setting in minor units of the tenant currency (org.generationCapMinor) and the ledger
 * is in micros. MICROS_PER_MINOR_UNIT is the only place that factor appears; both directions are here
 * and both are asserted, because a silent factor of ten thousand is the failure this slice cannot afford.
 */

import {
  GENERATION_BUDGET_LEVELS,
  MICROS_PER_MINOR_UNIT,
  type GenerationBudgetLevel,
  type GenerationJobState,
  type GenerationRefusal,
} from './generation.js';

/** Minor units to micros. Throws rather than rounding: a cap is exact or it is not a cap. */
export function minorUnitsToMicros(minor: number): number {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error('Invalid minor amount');
  const micros = minor * MICROS_PER_MINOR_UNIT;
  if (!Number.isSafeInteger(micros)) throw new Error('Minor amount overflow');
  return micros;
}

/** Micros to minor units, rounded up, for display only. The ledger and the cap compare in micros. */
export function microsToMinorUnitsCeil(micros: number): number {
  if (!Number.isSafeInteger(micros) || micros < 0) throw new Error('Invalid micro amount');
  return Math.ceil(micros / MICROS_PER_MINOR_UNIT);
}

/** One ceiling: what is already committed at that level, and the cap it is committed against. */
export interface GenerationCeiling {
  readonly level: GenerationBudgetLevel;
  /** Cap in minor units, as the setting holds it. */
  readonly capMinor: number;
  /** Already committed at this level, in micros. */
  readonly committedMicros: number;
}

export type CapVerdict =
  | { readonly ok: true; readonly level: GenerationBudgetLevel; readonly remainingMicros: number }
  | {
      readonly ok: false;
      readonly level: GenerationBudgetLevel;
      readonly requestedMicros: number;
      readonly capMicros: number;
      readonly committedMicros: number;
      readonly remainingMicros: number;
    };

/**
 * Checks every ceiling the caller supplies, in the order a person would hit them (job, campaign line,
 * tenant day, plan month), and reports the first one that refuses. A refusal names the level, so the
 * screen can say which ceiling was hit rather than that something went wrong.
 */
export function capVerdict(ceilings: readonly GenerationCeiling[], requestedMicros: number): CapVerdict {
  if (!Number.isSafeInteger(requestedMicros) || requestedMicros <= 0) throw new Error('Invalid requested amount');
  const ordered = [...ceilings].sort(
    (a, b) => GENERATION_BUDGET_LEVELS.indexOf(a.level) - GENERATION_BUDGET_LEVELS.indexOf(b.level),
  );
  let tightest: CapVerdict = { ok: true, level: 'PLAN_MONTH', remainingMicros: Number.MAX_SAFE_INTEGER };
  for (const ceiling of ordered) {
    const capMicros = minorUnitsToMicros(ceiling.capMinor);
    const remainingMicros = capMicros - ceiling.committedMicros;
    if (requestedMicros > remainingMicros) {
      return {
        ok: false,
        level: ceiling.level,
        requestedMicros,
        capMicros,
        committedMicros: ceiling.committedMicros,
        remainingMicros,
      };
    }
    if (remainingMicros < tightest.remainingMicros) {
      tightest = { ok: true, level: ceiling.level, remainingMicros };
    }
  }
  return tightest;
}

const LEVEL_LABEL: Record<GenerationBudgetLevel, string> = {
  JOB: 'Job ceiling',
  CAMPAIGN_LINE: 'Campaign line ceiling',
  TENANT_DAY: 'Daily generation ceiling',
  PLAN_MONTH: 'Monthly generation cap',
};

/** The refusal a refused reservation records on the job. Values, not a thrown string. */
export function budgetRefusal(verdict: Extract<CapVerdict, { ok: false }>): {
  readonly refusal: GenerationRefusal;
  readonly refusalLevel: GenerationBudgetLevel;
  readonly refusalDetail: string;
} {
  const committedMinor = microsToMinorUnitsCeil(verdict.committedMicros);
  const requestedMinor = microsToMinorUnitsCeil(verdict.requestedMicros);
  const capMinor = microsToMinorUnitsCeil(verdict.capMicros);
  return {
    refusal: 'BUDGET',
    refusalLevel: verdict.level,
    refusalDetail:
      `${LEVEL_LABEL[verdict.level]}: ${committedMinor} of ${capMinor} minor units committed, ` +
      `${requestedMinor} requested.`,
  };
}

/**
 * Job transitions. One table, so a state cannot be reached by accident: OUTCOME_UNKNOWN is a real state
 * that is reconciled, never retried blind, and APPROVED is reachable only from AWAITING_APPROVAL.
 */
const JOB_TRANSITIONS: Record<GenerationJobState, readonly GenerationJobState[]> = {
  QUEUED: ['RUNNING', 'FAILED'],
  RUNNING: ['AWAITING_APPROVAL', 'FAILED', 'OUTCOME_UNKNOWN'],
  AWAITING_APPROVAL: ['APPROVED', 'REJECTED'],
  APPROVED: [],
  REJECTED: [],
  FAILED: ['QUEUED'],
  OUTCOME_UNKNOWN: ['AWAITING_APPROVAL', 'FAILED'],
};

export function generationJobTransition(from: GenerationJobState, to: GenerationJobState): { ok: true } | { ok: false; reason: string } {
  if (from === to) return { ok: false, reason: `Job is already ${from}` };
  if (!JOB_TRANSITIONS[from].includes(to)) return { ok: false, reason: `A ${from} job cannot become ${to}` };
  return { ok: true };
}

export function assertGenerationJobTransition(from: GenerationJobState, to: GenerationJobState): void {
  const verdict = generationJobTransition(from, to);
  if (!verdict.ok) throw new Error(verdict.reason);
}

/**
 * The approval filing, as a decision that can be read without a database.
 *
 * Four things have to be true before a generated job may become APPROVED, and each of them is a way the
 * mechanism could be defeated rather than a formality:
 *
 * 1. The job is waiting for an approval. A RUNNING or FAILED job has nothing to approve.
 * 2. The person approving is not the person who asked for the render. This is the whole point of the step:
 *    without it the approval is a second click by the same human and the guard downstream means nothing.
 * 3. There is a decided approval row that says APPROVED, decided by the same person who is filing it. A
 *    passed-in id is not an authority; the row has to carry the decision.
 * 4. The approval covers this exact request and this exact revision, and the digest is the sha256 of the
 *    file the approver looked at. An approval for a different scope, a different revision, or a digest of
 *    the wrong shape cannot be filed against this job.
 */
export interface GenerationApprovalFiling {
  readonly jobState: string;
  readonly jobCreatedBy: string;
  readonly jobScopeDigest: string;
  readonly approvedBy: string;
  readonly approvalId: string;
  readonly approvalDecision: string | null;
  readonly approvalDecidedBy: string | null;
  readonly approvalRequestedBy: string | null;
  readonly approvalScopeDigest: string | null;
  readonly approvalRevisionId: string | null;
  readonly assetRevisionId: string;
  readonly assetDigest: string;
}

const SHA256_HEX = /^[0-9a-f]{64}$/;

/** Every reason this filing cannot be made, in the order a person would want to read them. */
export function generationApprovalIssues(input: GenerationApprovalFiling): string[] {
  const issues: string[] = [];
  if (input.jobState !== 'AWAITING_APPROVAL') issues.push(`job is ${input.jobState}, not AWAITING_APPROVAL`);
  if (!input.approvalId.trim()) issues.push('an approval id is required');
  if (!input.assetRevisionId.trim()) issues.push('an asset revision id is required');
  if (!SHA256_HEX.test(input.assetDigest)) issues.push('assetDigest must be the sha256 hex of the file the approver saw');
  if (input.approvalDecision !== 'APPROVED') issues.push('the approval has not been decided in favour');
  if (input.approvalDecidedBy !== input.approvedBy) issues.push('the approver must be the person who decided the approval');
  if (input.approvedBy === input.jobCreatedBy) issues.push('a job cannot be approved by the person who requested it');
  if (input.approvalRequestedBy !== null && input.approvalRequestedBy === input.approvedBy) issues.push('the approver cannot be the person who requested the approval');
  if (!input.approvalScopeDigest) issues.push('the approval covers no scope');
  else if (input.approvalScopeDigest !== input.jobScopeDigest) issues.push('the approval covers a different request');
  if (input.approvalRevisionId !== input.assetRevisionId) issues.push('the approval names a different asset revision');
  return issues;
}
