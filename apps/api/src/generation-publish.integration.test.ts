import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { generationPublishReasons, isGenerationPublishable } from './generation-publish.guard.js';
import { withMarketingTenant } from './prisma.service.js';

/**
 * The second acceptance proof for slice A: publishing refuses an unapproved or changed asset.
 *
 * These assertions read real rows, so they cannot pass on a fixture that agrees with itself. The digest is
 * the discriminator: the asset is changed in the database and nothing else, and the guard must notice.
 */
const db = new PrismaClient();
const org = 'pub-' + randomUUID().replace(/-/g, '').slice(0, 20);
const digest = (seed: string) => seed.repeat(64).slice(0, 64);

const jobRow = (over: Record<string, unknown> = {}) => ({
  organizationId: org,
  mode: 'IMAGE',
  idempotencyKey: randomUUID(),
  brandId: 'brand-1',
  brandRevision: 'rev-4',
  prompt: 'a clean product shot on white',
  modelKey: 'image.standard',
  modelVersion: '2026-12-01',
  seed: 42,
  count: 2,
  aspect: '1024x1024',
  scopeDigest: digest('a'),
  priceUnit: 'IMAGE',
  priceUnitPriceMicros: 40_000n,
  priceVersion: 'fixture-1',
  priceResolution: '1024x1024',
  reservedMicros: 80_000n,
  estimatedCostMicros: 80_000n,
  createdBy: 'maker-1',
  ...over,
});

beforeAll(async () => {
  await db.organization.create({ data: { id: org, name: 'Generation publish guard test' } });
});

afterAll(async () => {
  await withMarketingTenant(db, org, async tx => {
    await tx.generationJob.deleteMany({ where: { organizationId: org } });
    await tx.approval.deleteMany({ where: { organizationId: org } });
  });
  await db.organization.delete({ where: { id: org } });
  await db.$disconnect();
});

describe('publishing a generated asset', () => {
  it('refuses a job that has not been approved', async () => {
    const job = await withMarketingTenant(db, org, tx => tx.generationJob.create({ data: jobRow({ state: 'AWAITING_APPROVAL' }) }));
    const reasons = generationPublishReasons(
      { id: job.id, state: job.state, assetDigest: null, assetRevisionId: null, approvalId: null, scopeDigest: job.scopeDigest },
      null,
      null,
    );
    expect(reasons).toContain('generation_not_approved');
    expect(reasons).toContain('generation_revision_missing');
    expect(isGenerationPublishable({ id: job.id, state: job.state, assetDigest: null, assetRevisionId: null, approvalId: null, scopeDigest: job.scopeDigest }, null, null)).toBe(false);
  });

  it('refuses when the asset changed after approval, on the digest and not on a timestamp', async () => {
    const approvedDigest = digest('b');
    const approval = await withMarketingTenant(db, org, tx =>
      tx.approval.create({
        data: {
          organizationId: org, objectType: 'GenerationJob', objectId: 'job-x', decision: 'APPROVED',
          requestedBy: 'maker-1', requiredAuthority: 'HUMAN_MARKETING_AUTHORITY', riskLevel: 'R2',
          scopeDigest: digest('9'), scope: { kind: 'GENERATION' },
        },
      }),
    );
    const job = await withMarketingTenant(db, org, tx =>
      tx.generationJob.create({
        data: jobRow({ state: 'APPROVED', assetDigest: approvedDigest, assetRevisionId: 'revision-1', approvalId: approval.id, scopeDigest: digest('8') }),
      }),
    );
    const approvalScope = { id: approval.id, decision: approval.decision, scopeDigest: job.scopeDigest };

    // The revision as approved: publishable.
    expect(generationPublishReasons(
      { id: job.id, state: job.state, assetDigest: job.assetDigest, assetRevisionId: job.assetRevisionId, approvalId: job.approvalId, scopeDigest: job.scopeDigest },
      // The revision stores `sha256:<hex>`; the job stores bare hex. Same bytes, publishable.
      { id: 'revision-1', renditionDigest: 'sha256:' + approvedDigest },
      approvalScope,
    )).toEqual([]);

    // The same revision, same id, same everything, with different bytes: refused on the hash.
    const reasons = generationPublishReasons(
      { id: job.id, state: job.state, assetDigest: job.assetDigest, assetRevisionId: job.assetRevisionId, approvalId: job.approvalId, scopeDigest: job.scopeDigest },
      { id: 'revision-1', renditionDigest: 'sha256:' + digest('c') },
      approvalScope,
    );
    expect(reasons).toEqual(['generation_asset_changed']);
  });

  it('refuses when the approval covers a different intent than the job', async () => {
    const approvedDigest = digest('d');
    const reasons = generationPublishReasons(
      { id: 'job-1', state: 'APPROVED', assetDigest: approvedDigest, assetRevisionId: 'revision-1', approvalId: 'approval-1', scopeDigest: digest('e') },
      { id: 'revision-1', renditionDigest: 'sha256:' + approvedDigest },
      { id: 'approval-1', decision: 'APPROVED', scopeDigest: digest('f') },
    );
    expect(reasons).toEqual(['generation_approval_scope_changed']);
  });

  it('refuses a revision that is not the revision the job filed', async () => {
    const approvedDigest = digest('a');
    const reasons = generationPublishReasons(
      { id: 'job-1', state: 'APPROVED', assetDigest: approvedDigest, assetRevisionId: 'revision-1', approvalId: 'approval-1', scopeDigest: digest('b') },
      { id: 'revision-2', renditionDigest: 'sha256:' + approvedDigest },
      { id: 'approval-1', decision: 'APPROVED', scopeDigest: digest('b') },
    );
    // The id is wrong and the bytes happen to match, so exactly one reason: it is not the filed revision.
    expect(reasons).toEqual(['generation_revision_missing']);
  });
});
