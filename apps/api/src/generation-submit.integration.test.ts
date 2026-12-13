import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { FixtureGenerationAdapter } from '@medsol/agent-runtime';
import type { GenerationIntent } from '@medsol/contracts';
import { GenerationService } from './generation.service.js';
import { withMarketingTenant } from './prisma.service.js';

const db = new PrismaClient();
const org = 'gen-' + randomUUID().replace(/-/g, '').slice(0, 20);

const imageIntent = (over: Partial<GenerationIntent> = {}): GenerationIntent => ({
  brandId: 'brand-1',
  brandRevision: 'rev-4',
  mode: 'IMAGE',
  prompt: 'a clean product shot on white',
  modelKey: 'image.standard',
  modelVersion: '2026-12-01',
  seed: 42,
  count: 2,
  aspect: '1024x1024',
  referenceAssetIds: [],
  ...over,
});

const service = () => new GenerationService(db, new FixtureGenerationAdapter());
const submit = (over: Partial<GenerationIntent> = {}, key = randomUUID()) =>
  service().submit({ organizationId: org, createdBy: 'maker-1', correlationId: randomUUID(), idempotencyKey: key, intent: imageIntent(over) });

beforeAll(async () => {
  await db.organization.create({ data: { id: org, name: 'Generation submit test' } });
  await db.modelBudget.create({ data: { organizationId: org, limitMicros: 1_000_000_000n } });
});

afterAll(async () => {
  await withMarketingTenant(db, org, async tx => {
    await tx.generationJob.deleteMany({ where: { organizationId: org } });
    await tx.modelUsage.deleteMany({ where: { organizationId: org } });
    await tx.settingsDocument.deleteMany({ where: { organizationId: org } });
    await tx.auditEvent.deleteMany({ where: { organizationId: org } });
    await tx.modelBudget.deleteMany({ where: { organizationId: org } });
  });
  await db.organization.delete({ where: { id: org } });
  await db.$disconnect();
});

describe('submitting an image job', () => {
  it('reserves, dispatches and leaves exactly one ledger row with quantity and unit price', async () => {
    const result = await submit();
    expect(result.kind).toBe('JOB');
    if (result.kind !== 'JOB') throw new Error('expected a job');
    expect(result.state).toBe('AWAITING_APPROVAL');

    const rows = await withMarketingTenant(db, org, tx => tx.modelUsage.findMany({ where: { organizationId: org } }));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'SETTLED', unit: 'IMAGE', model: 'image.standard', unitPriceMicros: 40_000n, actualMicros: 80_000n });
    expect(Number(rows[0]!.quantity)).toBe(2);
    expect(rows[0]!.inputTokens).toBeNull();
    expect(rows[0]!.outputTokens).toBeNull();

    const budget = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));
    expect(budget.spentMicros).toBe(80_000n);
    expect(budget.reservedMicros).toBe(0n);

    // AGENTS.md rule 5: every job state change is audited in the same transaction as the change.
    const audits = await withMarketingTenant(db, org, tx =>
      tx.auditEvent.findMany({ where: { organizationId: org, objectType: 'GenerationJob', objectId: result.jobId }, orderBy: { occurredAt: 'asc' } }),
    );
    expect(audits.map(a => a.action)).toEqual(['generation.job.queued', 'generation.job.dispatched', 'generation.job.settled']);
    expect(audits.every(a => (a.after as { externalEffectsAuthorized?: boolean }).externalEffectsAuthorized === false)).toBe(true);
  });

  it('replays a duplicate submit against the same job rather than reserving twice', async () => {
    const key = randomUUID();
    const first = await submit({}, key);
    const second = await submit({}, key);
    expect(first.kind).toBe('JOB');
    expect(second.kind).toBe('REPLAY');
    if (first.kind !== 'JOB' || second.kind !== 'REPLAY') throw new Error('unexpected');
    expect(second.jobId).toBe(first.jobId);
  });
});

describe('the cap refuses at the level it names', () => {
  it('writes a refused job naming PLAN_MONTH with the numbers, and holds nothing against the budget', async () => {
    // One minor unit of headroom: 10,000 micros against a 80,000 micro request.
    await withMarketingTenant(db, org, tx =>
      tx.settingsDocument.create({
        data: { organizationId: org, scope: 'ORGANIZATION', scopeRef: '', values: { 'org.generationCapMinor': 1 }, updatedBy: 'admin-1' },
      }),
    );
    const before = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));

    const result = await submit();
    expect(result.kind).toBe('REFUSED');
    if (result.kind !== 'REFUSED') throw new Error('expected a refusal');
    expect(result.refusal).toBe('BUDGET');
    expect(result.refusalLevel).toBe('PLAN_MONTH');
    expect(result.refusalDetail).toContain('Monthly generation cap');
    expect(result.refusalDetail).toContain('requested');

    const job = await withMarketingTenant(db, org, tx => tx.generationJob.findUniqueOrThrow({ where: { id: result.jobId } }));
    expect(job.state).toBe('FAILED');
    expect(job.refusal).toBe('BUDGET');
    expect(job.refusalLevel).toBe('PLAN_MONTH');
    expect(job.modelUsageId).toBeNull();

    // Nothing was reserved on the ledger, and the budget did not move.
    const usage = await withMarketingTenant(db, org, tx => tx.modelUsage.count({ where: { organizationId: org, status: 'RESERVED' } }));
    expect(usage).toBe(0);
    const after = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));
    expect(after.reservedMicros).toBe(before.reservedMicros);
    expect(after.spentMicros).toBe(before.spentMicros);
  });
});
