import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '@prisma/client';
import { flagStrandedApprovalsIn, strandedApprovalsIn } from './stranded-approvals.js';
import { withMarketingTenant } from './prisma.service.js';

/**
 * An approval nobody can act on must not be silent. These run against real rows: the approval is real, the
 * users are real, and the only thing that makes it stranded is that nobody holds the permission it asks for.
 */
const db = new PrismaClient();
const org = 'str-' + randomUUID().replace(/-/g, '').slice(0, 20);

const approvalRow = (steps: unknown[]) => ({
  organizationId: org,
  objectType: 'GenerationJob',
  objectId: 'job-' + randomUUID(),
  requestedBy: 'maker-1',
  requiredAuthority: 'HUMAN_MARKETING_AUTHORITY',
  riskLevel: 'R2' as const,
  decision: 'PENDING' as const,
  scopeDigest: 'a'.repeat(64),
  requiredSteps: steps as Prisma.InputJsonValue,
});

const user = (id: string, role: string, over: Record<string, unknown> = {}) => ({
  id, organizationId: org, email: id + '@example.test', name: id, role,
  oidcSubject: 'sub-' + id, brandIds: Prisma.DbNull, disabledAt: null as Date | null, ...over,
});

beforeAll(async () => {
  await db.organization.create({ data: { id: org, name: 'Stranded approvals test' } });
});

beforeEach(async () => {
  // Each case starts with no users and no approvals, so one case's holder cannot answer another's question.
  await withMarketingTenant(db, org, async tx => {
    await tx.approval.deleteMany({ where: { organizationId: org } });
    await tx.user.deleteMany({ where: { organizationId: org } });
  });
});

afterAll(async () => {
  await withMarketingTenant(db, org, async tx => {
    await tx.approval.deleteMany({ where: { organizationId: org } });
    await tx.auditEvent.deleteMany({ where: { organizationId: org } });
    await tx.user.deleteMany({ where: { organizationId: org } });
  });
  await db.organization.delete({ where: { id: org } });
  await db.$disconnect();
});

describe('detecting an approval nobody can act on', () => {
  it('finds a pending approval whose step permission has no holder, and flags it once', async () => {
    // A step naming a permission no active company-wide user holds.
    const approval = await withMarketingTenant(db, org, tx =>
      tx.approval.create({ data: approvalRow([{ ruleId: 'claims', name: 'Claims review', permission: 'claims:review', approvals: 1, roleKeys: [] }]) }),
    );
    await withMarketingTenant(db, org, tx => tx.user.create({ data: user('maker-1', 'MARKETING_SPECIALIST') }));

    const found = await withMarketingTenant(db, org, tx => strandedApprovalsIn(tx, org));
    const mine = found.find(f => f.approvalId === approval.id);
    expect(mine).toMatchObject({ ruleId: 'claims', permission: 'claims:review', holders: 0 });

    const flagged = await withMarketingTenant(db, org, tx => flagStrandedApprovalsIn(tx, org, 'admin-1', 'USER_DISABLED'));
    expect(flagged.map(f => f.approvalId)).toContain(approval.id);
    const audit = await withMarketingTenant(db, org, tx =>
      tx.auditEvent.findMany({ where: { organizationId: org, action: 'APPROVAL_STRANDED', objectId: approval.id } }),
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]!.after).toMatchObject({ trigger: 'USER_DISABLED', ruleId: 'claims', permission: 'claims:review', holders: 0 });

    // A second sweep does not bury the first row.
    await withMarketingTenant(db, org, tx => flagStrandedApprovalsIn(tx, org, 'admin-1', 'RULE_SAVED'));
    const again = await withMarketingTenant(db, org, tx =>
      tx.auditEvent.count({ where: { organizationId: org, action: 'APPROVAL_STRANDED', objectId: approval.id } }),
    );
    expect(again).toBe(1);
  });

  it('stops reporting it once someone holds the permission', async () => {
    const approval = await withMarketingTenant(db, org, tx =>
      tx.approval.create({ data: approvalRow([{ ruleId: 'budget', name: 'Budget check', permission: 'budget:manage', approvals: 1, roleKeys: [] }]) }),
    );
    expect((await withMarketingTenant(db, org, tx => strandedApprovalsIn(tx, org))).some(f => f.approvalId === approval.id)).toBe(true);
    // A marketing director holds budget:manage.
    await withMarketingTenant(db, org, tx => tx.user.create({ data: user('director-1', 'MARKETING_DIRECTOR') }));
    expect((await withMarketingTenant(db, org, tx => strandedApprovalsIn(tx, org))).some(f => f.approvalId === approval.id)).toBe(false);
  });

  it('does not count a brand-scoped holder as cover, and does not count the floor requirement as a step', async () => {
    const approval = await withMarketingTenant(db, org, tx =>
      tx.approval.create({
        data: approvalRow([
          { ruleId: 'creative', name: 'Creative', permission: 'creative:approve', approvals: 1, roleKeys: [] },
          { ruleId: 'platform-floor', name: 'Platform minimum authority', permission: 'creative:approve', approvals: 1, roleKeys: [], requirement: 'PERMISSION' },
        ]),
      }),
    );
    await withMarketingTenant(db, org, tx => tx.user.create({ data: user('brand-editor', 'MARKETING_DIRECTOR', { brandIds: ['brand-1'] }) }));
    const found = await withMarketingTenant(db, org, tx => strandedApprovalsIn(tx, org));
    expect(found.find(f => f.approvalId === approval.id)).toMatchObject({ ruleId: 'creative', holders: 0 });

    // A company-wide holder clears it; the floor requirement never appears as a stranded step of its own.
    await withMarketingTenant(db, org, tx => tx.user.create({ data: user('company-director', 'MARKETING_DIRECTOR') }));
    const after = await withMarketingTenant(db, org, tx => strandedApprovalsIn(tx, org));
    expect(after.some(f => f.approvalId === approval.id)).toBe(false);
    expect(after.every(f => f.ruleId !== 'platform-floor')).toBe(true);
  });

  it('ignores a decided approval', async () => {
    const approval = await withMarketingTenant(db, org, tx =>
      tx.approval.create({
        data: { ...approvalRow([{ ruleId: 'claims', name: 'Claims', permission: 'claims:review', approvals: 1, roleKeys: [] }]), decision: 'APPROVED' },
      }),
    );
    expect((await withMarketingTenant(db, org, tx => strandedApprovalsIn(tx, org))).some(f => f.approvalId === approval.id)).toBe(false);
  });
});
