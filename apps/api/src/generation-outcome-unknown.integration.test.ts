import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { FixtureGenerationAdapter } from '@medsol/agent-runtime';
import type { GenerationIntent } from '@medsol/contracts';
import { GenerationService } from './generation.service.js';
import { ModelBudgetService } from './model-budget.service.js';
import { withMarketingTenant } from './prisma.service.js';

/**
 * A render that may have been billed and an outcome we do not know is OUTCOME_UNKNOWN, never FAILED.
 * FAILED is terminal in the transition table and releases the reservation, so writing it here would
 * erase a real cost and let the monthly cap understate what the tenant actually spent.
 */
const db = new PrismaClient();
const orgs: string[] = [];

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

async function freshOrg(): Promise<string> {
  const id = 'genunk-' + randomUUID().replace(/-/g, '').slice(0, 16);
  await db.organization.create({ data: { id, name: 'Generation unknown-outcome test' } });
  await db.modelBudget.create({ data: { organizationId: id, limitMicros: 1_000_000_000n } });
  orgs.push(id);
  return id;
}

/** A provider that accepted the request and then failed to answer. The worst case: it may have billed. */
class ProviderTimeoutAdapter extends FixtureGenerationAdapter {
  async generate(): Promise<never> {
    throw new Error('provider timed out after the request was accepted');
  }
}

function submitWith(service: GenerationService, org: string, key: string) {
  return service.submit({ organizationId: org, createdBy: 'maker-1', correlationId: randomUUID(), idempotencyKey: key, intent: imageIntent() });
}

afterAll(async () => {
  for (const org of orgs) {
    await withMarketingTenant(db, org, async tx => {
      await tx.generationJob.deleteMany({ where: { organizationId: org } });
      await tx.modelUsage.deleteMany({ where: { organizationId: org } });
      await tx.settingsDocument.deleteMany({ where: { organizationId: org } });
      await tx.auditEvent.deleteMany({ where: { organizationId: org } });
      await tx.modelBudget.deleteMany({ where: { organizationId: org } });
    });
    await db.organization.delete({ where: { id: org } });
  }
  await db.$disconnect();
});

describe('a dispatch whose outcome is unknown', () => {
  it('records OUTCOME_UNKNOWN and holds the reservation instead of releasing it', async () => {
    const org = await freshOrg();
    const key = randomUUID();
    await expect(submitWith(new GenerationService(db, new ProviderTimeoutAdapter()), org, key)).rejects.toThrow('provider timed out');

    const job = await withMarketingTenant(db, org, tx =>
      tx.generationJob.findUniqueOrThrow({ where: { organizationId_idempotencyKey: { organizationId: org, idempotencyKey: key } } }),
    );
    expect(job.state).toBe('OUTCOME_UNKNOWN');
    expect(job.completedAt).toBeNull();
    expect(job.refusalDetail).toMatchObject({ stage: 'DISPATCH', reconciliation: 'PROVIDER_MAY_HAVE_BILLED' });

    const usage = await withMarketingTenant(db, org, tx => tx.modelUsage.findFirstOrThrow({ where: { organizationId: org } }));
    expect(usage.status).toBe('RESERVED');
    expect(usage.actualMicros).toBeNull();

    const budget = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));
    expect(budget.reservedMicros).toBe(80_000n);
    expect(budget.spentMicros).toBe(0n);
  });

  it('records the cost the provider reported when settlement fails after a successful render', async () => {
    const org = await freshOrg();
    const key = randomUUID();
    const failing = Object.create(new ModelBudgetService(db as never)) as ModelBudgetService;
    (failing as unknown as { settleInTransaction: () => Promise<never> }).settleInTransaction = async () => {
      throw new Error('could not serialize access due to concurrent update');
    };
    await expect(submitWith(new GenerationService(db, new FixtureGenerationAdapter(), failing), org, key)).rejects.toThrow('could not serialize');

    const job = await withMarketingTenant(db, org, tx =>
      tx.generationJob.findUniqueOrThrow({ where: { organizationId_idempotencyKey: { organizationId: org, idempotencyKey: key } } }),
    );
    expect(job.state).toBe('OUTCOME_UNKNOWN');
    expect(job.providerKey).toBe('FIXTURE');
    expect(job.actualCostMicros).toBe(80_000n);
    expect(job.refusalDetail).toMatchObject({ stage: 'SETTLE' });

    const usage = await withMarketingTenant(db, org, tx => tx.modelUsage.findFirstOrThrow({ where: { organizationId: org } }));
    expect(usage.status).toBe('RESERVED');
    const budget = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));
    expect(budget.reservedMicros).toBe(80_000n);
    expect(budget.spentMicros).toBe(0n);
  });

  it('is not swept as a stale reservation an hour later', async () => {
    const org = await freshOrg();
    await expect(submitWith(new GenerationService(db, new ProviderTimeoutAdapter()), org, randomUUID())).rejects.toThrow('provider timed out');

    const released = await withMarketingTenant(db, org, tx => new ModelBudgetService(db as never).releaseStaleInTransaction(tx, org, new Date(), 0));
    expect(released).toBe(0);

    const usage = await withMarketingTenant(db, org, tx => tx.modelUsage.findFirstOrThrow({ where: { organizationId: org } }));
    expect(usage.status).toBe('RESERVED');
    const budget = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));
    expect(budget.reservedMicros).toBe(80_000n);
  });

  it('still releases a reservation that no job is holding', async () => {
    const org = await freshOrg();
    // A reservation a crashed worker left behind: no generation job references it, so it is swept.
    const orphan = await withMarketingTenant(db, org, tx =>
      tx.modelUsage.create({ data: { organizationId: org, requestId: randomUUID(), agentId: 'maker-1', reservedMicros: 5_000n, status: 'RESERVED' }, select: { id: true } }),
    );
    await withMarketingTenant(db, org, tx => tx.modelBudget.update({ where: { organizationId: org }, data: { reservedMicros: { increment: 5_000n } } }));

    const released = await withMarketingTenant(db, org, tx => new ModelBudgetService(db as never).releaseStaleInTransaction(tx, org, new Date(), 0));
    expect(released).toBe(1);

    const usage = await withMarketingTenant(db, org, tx => tx.modelUsage.findUniqueOrThrow({ where: { id: orphan.id } }));
    expect(usage.status).toBe('RELEASED');
    const budget = await withMarketingTenant(db, org, tx => tx.modelBudget.findUniqueOrThrow({ where: { organizationId: org } }));
    expect(budget.reservedMicros).toBe(0n);
  });
});
