// Lane C (launch spine): the read half of the loop hand-off.
//
// One server call answers "where is this campaign in the launch loop and what is the next thing to do",
// composed from the vocabulary the product already has: CampaignStatus, NEXT_ACTION and statusLabel from
// campaign-phase.ts, and the campaign's own Approval row. Nothing here decides anything, moves anything or
// re-implements a gate: the approval engine stays the only thing that decides an approval, and
// CampaignService.transition stays the only thing that moves a campaign.
import {BadRequestException, ForbiddenException, Injectable, NotFoundException} from '@nestjs/common';
import {TransitionCampaignCommandSchema} from '@medsol/contracts';
import {CampaignService} from '../campaign.service.js';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService, withMarketingTenant} from '../prisma.service.js';
import {NEXT_ACTION, statusLabel} from '../campaign-phase.js';

/** The six stages of the launch loop, plus the states that are not a stage. */
export type LoopStage = 'brief'|'plan'|'draft'|'review'|'schedule'|'report'|'closed'|'unknown';

const STAGE_OF: Readonly<Record<string, LoopStage>> = {
  IDEA: 'brief',
  ASSESSMENT: 'brief',
  PROPOSED: 'plan',
  APPROVAL_PENDING: 'plan',
  APPROVED: 'draft',
  PLANNING: 'draft',
  IN_PRODUCTION: 'draft',
  REVIEW: 'review',
  READY: 'schedule',
  LIVE: 'report',
  OPTIMIZING: 'report',
  COMPLETED: 'closed',
  ANALYZED: 'closed',
  LEARNED: 'closed',
  ARCHIVED: 'closed',
};

export type LoopApproval = {
  readonly id: string;
  readonly decision: string;
  readonly rationale: string|null;
  readonly decidedAt: Date|null;
  readonly scopeExpiresAt: Date|null;
} | null;

export type LoopState = {
  readonly campaignId: string;
  readonly code: string;
  readonly name: string;
  readonly status: string;
  readonly statusLabel: string;
  readonly stage: LoopStage;
  /** The next thing to do, in the words the product already uses, and the workspace tab it happens in. */
  readonly nextAction: {readonly text: string; readonly tab: string} | null;
  /** The reviewer sent it back and the campaign is being reworked. */
  readonly returnedForChanges: boolean;
  /** An approval is pending and its validity window has passed: the loop has stopped moving. */
  readonly stuck: boolean;
  readonly approval: {readonly id: string; readonly decision: string} | null;
  /** Set when the state cannot be described honestly from what is stored; never silently treated as healthy. */
  readonly degraded: string | null;
};

/**
 * Pure projection from the stored row to the loop state. Kept separate from the query so it can be tested
 * without a database, and so every branch below is a decision someone can read.
 */
export function loopState(row: {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly status: string;
  readonly approval: LoopApproval;
}, now: Date = new Date()): LoopState {
  const stage = STAGE_OF[row.status] ?? 'unknown';
  const action = NEXT_ACTION[row.status];
  const approval = row.approval ? {id: row.approval.id, decision: row.approval.decision} : null;
  const lapsed = row.approval?.decision === 'PENDING'
    && row.approval.scopeExpiresAt !== null
    && row.approval.scopeExpiresAt <= now;
  // Returned for changes: a decided rejection, and the campaign is back in production or review rather than dropped.
  const returnedForChanges = row.approval?.decision === 'REJECTED'
    && (row.status === 'IN_PRODUCTION' || row.status === 'REVIEW');
  const degraded = stage === 'unknown'
    ? 'The stored status ' + JSON.stringify(row.status) + ' is not one this loop can describe; it is reported as unknown rather than mapped onto a stage that would be a guess.'
    : action === undefined
      ? 'The stored status ' + JSON.stringify(row.status) + ' has no next action recorded, so the loop cannot say what comes next.'
      : null;
  return {
    campaignId: row.id,
    code: row.code,
    name: row.name,
    status: row.status,
    statusLabel: statusLabel(row.status),
    stage,
    nextAction: action ?? null,
    returnedForChanges,
    stuck: lapsed,
    approval,
    degraded,
  };
}

@Injectable()
export class LaunchSpineOperations {
  constructor(private readonly db: PrismaService, private readonly campaigns: CampaignService) {}

  /**
   * Where this campaign sits in the launch loop, and what the next action is. One tenant transaction, two
   * reads, no writes: a read never needs an audit row, and this operation must never produce one.
   */
  async next(identity: VerifiedIdentity | undefined, campaignId: string): Promise<LoopState> {
    if (!identity || !identity.organizationId) throw new ForbiddenException('Verified tenant user required');
    if (typeof campaignId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(campaignId)) throw new NotFoundException('Campaign not found');
    const organizationId = identity.organizationId;
    return withMarketingTenant(this.db, organizationId, async (tx) => {
      const campaign = await tx.campaign.findFirst({
        where: {id: campaignId, organizationId},
        select: {id: true, code: true, name: true, status: true},
      });
      if (!campaign) throw new NotFoundException('Campaign not found');
      const approval = await tx.approval.findFirst({
        where: {organizationId, objectType: 'Campaign', objectId: campaignId},
        orderBy: {createdAt: 'desc'},
        select: {id: true, decision: true, rationale: true, decidedAt: true, scopeExpiresAt: true},
      });
      return loopState({...campaign, approval: approval ?? null});
    });
  }

  /**
   * The write half of the hand-off: move a campaign one stage along the loop.
   *
   * This method does not decide anything. It parses the command, passes the caller's identity straight through
   * to CampaignService.transition, and returns where the campaign now sits. Whether this person may make this
   * move, whether the gates are satisfied, whether the version is stale, whether the maker may also be the
   * checker: all of that is the service's answer, not this method's. If a line ever appears here that reads a
   * role or compares a user id, the spine has started becoming an approval engine and that line is wrong.
   */
  async advance(identity: VerifiedIdentity | undefined, campaignId: string, raw: unknown): Promise<LoopState> {
    if (!identity || !identity.organizationId || !identity.userId) throw new ForbiddenException('Verified tenant user required');
    if (typeof campaignId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(campaignId)) throw new NotFoundException('Campaign not found');
    const body = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const parsed = TransitionCampaignCommandSchema.safeParse({
      ...body,
      campaignId,
      organizationId: identity.organizationId,
      correlationId: typeof body.correlationId === 'string' && body.correlationId !== '' ? body.correlationId : body.commandId,
    });
    if (!parsed.success) throw new BadRequestException('A move needs a commandId and the stage to move to');
    await this.campaigns.transition(parsed.data, identity.userId);
    return this.next(identity, campaignId);
  }
}
