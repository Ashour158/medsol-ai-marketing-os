/**
 * Stranded approvals: an approval nobody can act on.
 *
 * An approval snapshots its steps at request time, which is what keeps an approval honest: a later rule
 * change cannot rewrite what was asked. The cost is that a tenant change afterwards can leave a PENDING
 * approval with no eligible voter at all, and until now nothing noticed. It sat, and nobody was told.
 *
 * This is detection and audit only. It flags the approval, writes one audit row per stranded approval, and
 * surfaces a count on the command center's health, which is the surface an administrator already reads. It
 * does not decide anything, does not escalate to anyone, and does not modify the approval.
 *
 * Called on the three paths that change who can approve: a role definition edit, a user being disabled, and
 * a rule being saved.
 */

import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { isPermissionId, type ApprovalStep } from '@medsol/contracts';
import { assignedRole, projectFinePermissions } from './effective-permissions.js';

export interface StrandedApproval {
  readonly approvalId: string;
  readonly objectType: string;
  readonly objectId: string;
  /** The first step nobody can fill: the rule id and the permission it needs. */
  readonly ruleId: string;
  readonly permission: string;
  /** How many active company-wide users hold that permission. Zero is what makes it stranded. */
  readonly holders: number;
}

/**
 * Reads every PENDING approval with snapshotted steps and reports the ones with a step nobody can fill.
 * Company-wide only, the same projection the vote uses: a brand-scoped holder cannot approve another
 * brand's work, so counting them would hide exactly the case this looks for.
 */
export async function strandedApprovalsIn(tx: Prisma.TransactionClient, organizationId: string): Promise<StrandedApproval[]> {
  const [approvals, users] = await Promise.all([
    tx.approval.findMany({ where: { organizationId, decision: 'PENDING', requiredSteps: { not: Prisma.AnyNull } }, select: { id: true, objectType: true, objectId: true, requiredSteps: true }, take: 1000 }),
    tx.user.findMany({ where: { organizationId, disabledAt: null, oidcSubject: { not: null } }, include: { tenantRole: true }, take: 5000 }),
  ]);
  const holdersByPermission = new Map<string, number>();
  for (const user of users) {
    if (user.brandIds !== null) continue;
    for (const permission of projectFinePermissions(user, assignedRole(user))) {
      holdersByPermission.set(permission, (holdersByPermission.get(permission) ?? 0) + 1);
    }
  }
  const stranded: StrandedApproval[] = [];
  for (const approval of approvals) {
    const steps = Array.isArray(approval.requiredSteps) ? (approval.requiredSteps as unknown as ApprovalStep[]) : [];
    for (const step of steps) {
      // A requirement gates who may vote; it is not a step with a headcount of its own.
      if (step.requirement === 'PERMISSION' || !isPermissionId(step.permission)) continue;
      const holders = holdersByPermission.get(step.permission) ?? 0;
      if (holders > 0) continue;
      stranded.push({ approvalId: approval.id, objectType: approval.objectType, objectId: approval.objectId, ruleId: step.ruleId, permission: step.permission, holders });
      break;
    }
  }
  return stranded;
}

/**
 * Flags what it finds: one `APPROVAL_STRANDED` audit row per approval that has none yet, so a repeated sweep
 * does not bury the first one. Returns the stranded list either way, so the caller can show the count.
 */
export async function flagStrandedApprovalsIn(
  tx: Prisma.TransactionClient,
  organizationId: string,
  actorId: string,
  trigger: 'ROLE_EDIT' | 'USER_DISABLED' | 'RULE_SAVED',
): Promise<StrandedApproval[]> {
  const stranded = await strandedApprovalsIn(tx, organizationId);
  if (!stranded.length) return stranded;
  const already = await tx.auditEvent.findMany({
    where: { organizationId, action: 'APPROVAL_STRANDED', objectType: 'Approval', objectId: { in: stranded.map(s => s.approvalId) } },
    select: { objectId: true },
  });
  const flagged = new Set(already.map(row => row.objectId));
  for (const item of stranded) {
    if (flagged.has(item.approvalId)) continue;
    await tx.auditEvent.create({
      data: {
        organizationId, actorType: 'HUMAN', actorId, action: 'APPROVAL_STRANDED', objectType: 'Approval', objectId: item.approvalId,
        correlationId: randomUUID(),
        after: { trigger, ruleId: item.ruleId, permission: item.permission, holders: item.holders, objectType: item.objectType, objectId: item.objectId },
      },
    });
  }
  return stranded;
}
