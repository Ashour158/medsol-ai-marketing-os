import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { CampaignPublicationService } from './campaign-publication.service.js';
import type { PrismaService } from './prisma.service.js';

/**
 * A3 acceptance: the publishing refusal has to bite through the publication path, not through a direct call
 * to the guard. A guard that exists and is not called is the defect, not the fix.
 *
 * The publication is real, the campaign is real, the approval is real, and the generation job points at the
 * revision being published. The only thing that changes between the two assertions is the revision's digest.
 */
const db = new PrismaClient();
const org = 'a3-' + randomUUID().replace(/-/g, '').slice(0, 20);
const publications = new CampaignPublicationService(db as unknown as PrismaService);
const hex = (c: string) => c.repeat(64).slice(0, 64);

let publicationId: string;
let revisionId: string;
let scopeDigest: string;

beforeAll(async () => {
  await db.organization.create({ data: { id: org, name: 'A3 publishing refusal test' } });
  const brand = await db.brand.create({ data: { organizationId: org, slug: 'b-' + org, name: 'Brand', createdBy: 'maker-1' } });
  const asset = await db.creativeAsset.create({ data: { organizationId: org, brandId: brand.id, title: 'Generated shot', createdBy: 'maker-1' } });
  const revision = await db.creativeAssetRevision.create({
    data: {
      organizationId: org, assetId: asset.id, version: 1, sourceKind: 'FLATTENED_EXPORT', sourceRef: 'generation:job-1',
      renditionDigest: 'sha256:' + hex('b'), rightsExpiresAt: new Date(Date.now() + 30 * 86_400_000), rightsReviewedAt: new Date(), rightsReviewedBy: 'rights-1', createdBy: 'maker-1',
    },
  });
  revisionId = revision.id;
  const objective = await db.marketingObjective.create({ data: { organizationId: org, name: 'Awareness', description: 'A3' } });
  const campaign = await db.campaign.create({
    data: { organizationId: org, code: 'A3_' + randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase(), name: 'A3 campaign', objectiveId: objective.id, brandId: brand.id, status: 'APPROVED', riskLevel: 'R2' },
  });
  const copy = await db.copyVariant.create({ data: { organizationId: org, campaignId: campaign.id, channel: 'SOCIAL', createdBy: 'maker-1', status: 'APPROVED', content: { body: 'Approved copy' } } });
  scopeDigest = 'sha256:' + hex('c');
  const approval = await db.approval.create({
    data: {
      organizationId: org, objectType: 'CreativeAssetRevision', objectId: revision.id, creativeAssetRevisionId: revision.id,
      requiredAuthority: 'HUMAN_CREATIVE_RELEASE', riskLevel: 'R2', requestedBy: 'maker-1', decision: 'APPROVED',
      scopeDigest, scope: { kind: 'GENERATION' }, scopeExpiresAt: new Date(Date.now() + 7 * 86_400_000),
    },
  });
  const publication = await db.campaignPublication.create({
    data: {
      organizationId: org, campaignId: campaign.id, creativeAssetRevisionId: revision.id, copyVariantId: copy.id,
      copyVariantVersion: copy.version, approvalId: approval.id, scopeDigest, requestKey: randomUUID(), createdBy: 'maker-1',
    },
  });
  publicationId = publication.id;
  // The job that produced this revision, approved with the digest the revision carries.
  await db.generationJob.create({
    data: {
      organizationId: org, state: 'APPROVED', mode: 'IMAGE', idempotencyKey: randomUUID(), brandId: brand.id, brandRevision: 'rev-4',
      prompt: 'a clean product shot', modelKey: 'image.standard', modelVersion: '2026-12-01', seed: 42, count: 1, aspect: '1024x1024',
      scopeDigest: hex('c'), priceUnit: 'IMAGE', priceUnitPriceMicros: 40_000n, priceVersion: 'fixture-1', priceResolution: '1024x1024',
      reservedMicros: 40_000n, estimatedCostMicros: 40_000n, createdBy: 'maker-1',
      assetRevisionId: revision.id, assetDigest: hex('b'), approvalId: approval.id,
    },
  });
});

afterAll(async () => {
  for (const table of ['campaignPublication', 'generationJob', 'approval', 'copyVariant', 'campaign', 'marketingObjective', 'creativeAssetRevision', 'creativeAsset', 'brand'] as const) {
    // Order matters for the foreign keys; each delete is scoped to this tenant.
    const model = (db as unknown as Record<string, { deleteMany: (args: unknown) => Promise<unknown> }>)[table];
    if (model) await model.deleteMany({ where: { organizationId: org } });
  }
  await db.organization.delete({ where: { id: org } });
  await db.$disconnect();
});

describe('the publication path refuses a generated asset that changed after approval', () => {
  it('accepts the asset while its digest is the one the approval covers', async () => {
    const preflight = await publications.preflight(org, publicationId);
    expect(preflight.reasons ?? []).not.toContain('generation_asset_changed');
    expect(preflight.reasons ?? []).not.toContain('generation_not_approved');
  });

  it('refuses through preflight when the job no longer holds the digest of the revision being published', async () => {
    // A revision's content is immutable in the database ("Immutable creative revision content cannot be
    // changed"), so a swapped asset arrives as a new revision and the older scope check catches it. What this
    // asserts is the job-level binding: the digest the job recorded is compared with the revision published,
    // and a disagreement refuses here rather than only inside the guard.
    await db.generationJob.updateMany({ where: { organizationId: org }, data: { assetDigest: hex('d') } });
    const preflight = await publications.preflight(org, publicationId);
    expect(preflight.reasons ?? []).toContain('generation_asset_changed');
  });

  it('refuses through preflight when the job was never approved', async () => {
    await db.generationJob.updateMany({ where: { organizationId: org }, data: { state: 'AWAITING_APPROVAL', assetDigest: hex('b') } });
    const preflight = await publications.preflight(org, publicationId);
    expect(preflight.reasons ?? []).toContain('generation_not_approved');
  });
});
