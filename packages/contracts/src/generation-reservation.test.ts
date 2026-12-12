import { describe, expect, it } from 'vitest';
import {
  assertGenerationJobTransition,
  budgetRefusal,
  capVerdict,
  generationApprovalIssues,
  generationJobTransition,
  microsToMinorUnitsCeil,
  minorUnitsToMicros,
} from './generation-reservation.js';

describe('the cap is minor units, the ledger is micros', () => {
  it('converts both ways without a silent factor of ten thousand', () => {
    expect(minorUnitsToMicros(5000)).toBe(50_000_000);
    expect(minorUnitsToMicros(0)).toBe(0);
    expect(microsToMinorUnitsCeil(50_000_000)).toBe(5000);
    expect(microsToMinorUnitsCeil(1)).toBe(1);
    expect(microsToMinorUnitsCeil(10_000)).toBe(1);
  });

  it('refuses a minor amount that is not an exact non-negative integer', () => {
    expect(() => minorUnitsToMicros(-1)).toThrow('Invalid minor amount');
    expect(() => minorUnitsToMicros(1.5)).toThrow('Invalid minor amount');
    expect(() => microsToMinorUnitsCeil(-1)).toThrow('Invalid micro amount');
  });
});

describe('reserving against the cap', () => {
  const cap = { level: 'PLAN_MONTH' as const, capMinor: 5000, committedMicros: 0 };

  it('accepts a request that fits and reports what is left', () => {
    const verdict = capVerdict([cap], 400_000);
    expect(verdict).toEqual({ ok: true, level: 'PLAN_MONTH', remainingMicros: 50_000_000 });
  });

  it('refuses the request that would cross the cap and names the level', () => {
    const verdict = capVerdict([{ ...cap, committedMicros: 49_800_000 }], 400_000);
    expect(verdict.ok).toBe(false);
    if (verdict.ok) throw new Error('expected refusal');
    expect(verdict.level).toBe('PLAN_MONTH');
    expect(verdict.remainingMicros).toBe(200_000);
    expect(verdict.requestedMicros).toBe(400_000);
  });

  it('allows a request that lands exactly on the cap', () => {
    expect(capVerdict([{ ...cap, committedMicros: 49_600_000 }], 400_000).ok).toBe(true);
  });

  it('reports the tightest ceiling it fits under, and the first one it does not', () => {
    const ceilings = [
      { level: 'PLAN_MONTH' as const, capMinor: 5000, committedMicros: 0 },
      { level: 'TENANT_DAY' as const, capMinor: 1000, committedMicros: 9_000_000 },
      { level: 'JOB' as const, capMinor: 1000, committedMicros: 0 },
    ];
    expect(capVerdict(ceilings, 400_000)).toEqual({ ok: true, level: 'TENANT_DAY', remainingMicros: 1_000_000 });
    const refused = capVerdict(ceilings, 1_200_000);
    expect(refused.ok).toBe(false);
    if (refused.ok) throw new Error('expected refusal');
    expect(refused.level).toBe('TENANT_DAY');
  });

  it('refuses a request that is not a positive integer amount', () => {
    expect(() => capVerdict([cap], 0)).toThrow('Invalid requested amount');
    expect(() => capVerdict([cap], -1)).toThrow('Invalid requested amount');
  });
});

describe('the refusal a refused reservation records', () => {
  it('names the level, the committed amount and the request, in minor units', () => {
    const refusal = budgetRefusal({
      ok: false,
      level: 'PLAN_MONTH',
      requestedMicros: 1_600_000,
      capMicros: 50_000_000,
      committedMicros: 49_200_000,
      remainingMicros: 800_000,
    });
    expect(refusal.refusal).toBe('BUDGET');
    expect(refusal.refusalLevel).toBe('PLAN_MONTH');
    expect(refusal.refusalDetail).toBe('Monthly generation cap: 4920 of 5000 minor units committed, 160 requested.');
  });

  it('labels the daily ceiling differently from the monthly cap', () => {
    const refusal = budgetRefusal({
      ok: false,
      level: 'TENANT_DAY',
      requestedMicros: 400_000,
      capMicros: 10_000_000,
      committedMicros: 9_900_000,
      remainingMicros: 100_000,
    });
    expect(refusal.refusalDetail).toBe('Daily generation ceiling: 990 of 1000 minor units committed, 40 requested.');
  });
});

describe('job states move only where the table allows', () => {
  it('walks the image path a job actually takes', () => {
    expect(generationJobTransition('QUEUED', 'RUNNING')).toEqual({ ok: true });
    expect(generationJobTransition('RUNNING', 'AWAITING_APPROVAL')).toEqual({ ok: true });
    expect(generationJobTransition('AWAITING_APPROVAL', 'APPROVED')).toEqual({ ok: true });
  });

  it('refuses a jump that would skip the approval', () => {
    expect(generationJobTransition('QUEUED', 'APPROVED')).toEqual({ ok: false, reason: 'A QUEUED job cannot become APPROVED' });
    expect(() => assertGenerationJobTransition('RUNNING', 'APPROVED')).toThrow('A RUNNING job cannot become APPROVED');
  });

  it('refuses a no-op and leaves approved work terminal', () => {
    expect(generationJobTransition('RUNNING', 'RUNNING')).toEqual({ ok: false, reason: 'Job is already RUNNING' });
    expect(generationJobTransition('APPROVED', 'RUNNING').ok).toBe(false);
  });

  it('keeps OUTCOME_UNKNOWN reconcilable but never retried blind', () => {
    expect(generationJobTransition('OUTCOME_UNKNOWN', 'AWAITING_APPROVAL').ok).toBe(true);
    expect(generationJobTransition('OUTCOME_UNKNOWN', 'QUEUED').ok).toBe(false);
  });
});

describe('the approval filing refuses what would make the approval meaningless', () => {
  const digest = 'a'.repeat(64);
  const filing = {
    jobState: 'AWAITING_APPROVAL',
    jobCreatedBy: 'user-requester',
    jobScopeDigest: 'scope-1',
    approvedBy: 'user-approver',
    approvalId: 'approval-1',
    approvalDecision: 'APPROVED',
    approvalDecidedBy: 'user-approver',
    approvalRequestedBy: 'user-requester',
    approvalScopeDigest: 'scope-1',
    approvalRevisionId: 'revision-1',
    assetRevisionId: 'revision-1',
    assetDigest: digest,
  };

  it('accepts a filing that carries a real second-person decision on this exact file', () => {
    expect(generationApprovalIssues(filing)).toEqual([]);
  });

  it('refuses an approver who is the requester', () => {
    const issues = generationApprovalIssues({ ...filing, approvedBy: 'user-requester', approvalDecidedBy: 'user-requester' });
    expect(issues).toContain('a job cannot be approved by the person who requested it');
  });

  it('refuses an approval that was never decided, or decided by someone else', () => {
    expect(generationApprovalIssues({ ...filing, approvalDecision: 'PENDING' })).toContain('the approval has not been decided in favour');
    expect(generationApprovalIssues({ ...filing, approvalDecidedBy: 'user-other' })).toContain('the approver must be the person who decided the approval');
  });

  it('refuses a filing against a job that is not waiting for approval', () => {
    expect(generationApprovalIssues({ ...filing, jobState: 'RUNNING' })).toContain('job is RUNNING, not AWAITING_APPROVAL');
    expect(generationApprovalIssues({ ...filing, jobState: 'FAILED' })).toContain('job is FAILED, not AWAITING_APPROVAL');
  });

  it('refuses a different request, a different revision, or a digest that is not a sha256', () => {
    expect(generationApprovalIssues({ ...filing, approvalScopeDigest: 'scope-2' })).toContain('the approval covers a different request');
    expect(generationApprovalIssues({ ...filing, approvalScopeDigest: null })).toContain('the approval covers no scope');
    expect(generationApprovalIssues({ ...filing, approvalRevisionId: 'revision-2' })).toContain('the approval names a different asset revision');
    expect(generationApprovalIssues({ ...filing, assetDigest: 'sha256:abc' })).toContain('assetDigest must be the sha256 hex of the file the approver saw');
  });
});
