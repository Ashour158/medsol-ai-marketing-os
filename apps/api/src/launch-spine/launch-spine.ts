// Lane C (launch spine): the read half of the loop hand-off.
//
// One server call answers "where is this campaign in the launch loop and what is the next thing to do",
// composed from the vocabulary the product already has: CampaignStatus, NEXT_ACTION and statusLabel from
// campaign-phase.ts, and the campaign's own Approval row. Nothing here decides anything, moves anything or
// re-implements a gate: the approval engine stays the only thing that decides an approval, and
// CampaignService.transition stays the only thing that moves a campaign.
import {HttpException, BadRequestException, ForbiddenException, Injectable, NotFoundException} from '@nestjs/common';
import {TransitionCampaignCommandSchema} from '@medsol/contracts';
import {canTransitionCampaign} from '@medsol/domain';
import {brandWhere} from '../brand-access.js';
import {requestBrandScope} from '../effective-permissions.js';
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
  /**
   * Always true, and it is the one field a reader of this response must not have to infer: the launch spine
   * schedules nothing. The schedule boundary moves a campaign to READY; no channel, recipient or external call
   * is involved anywhere in this file.
   */
  readonly simulated: true;
  readonly simulatedNote: string;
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
    simulated: true,
    simulatedNote: 'Scheduling here moves the campaign to READY and sends nothing: no channel, no recipient, no external call.',
  };
}

/** The statuses the loop walks through between an approved plan and content in production. */
const LOOP_ORDER:readonly string[]=['IDEA','ASSESSMENT','PROPOSED','APPROVAL_PENDING','APPROVED','PLANNING','IN_PRODUCTION','REVIEW','READY','LIVE'];

/**
 * The two statuses the spine must never walk a campaign into.
 *
 * APPROVAL_PENDING and APPROVED are the approval service's to grant, and CampaignService.transition refuses
 * APPROVED outright for exactly that reason. A path that would pass through either of them is not a path this
 * spine may take, so it returns nothing and the caller is told to go and get the decision instead.
 */
const APPROVAL_HOPS:ReadonlySet<string>=new Set(['APPROVAL_PENDING','APPROVED']);

/**
 * The statuses to pass through to reach a stage from where the campaign is now.
 *
 * Empty means this boundary has nothing to do, and that is never an error: work that has not been approved yet
 * is not late, and work that has already arrived has already arrived. Every hop is checked against the domain's
 * own transition table, so a returned path is one the service will accept.
 */
export function stagePath(from:string,target:string):readonly string[]{
  const start=LOOP_ORDER.indexOf(from),end=LOOP_ORDER.indexOf(target);
  if(start<0||end<0||end<=start)return [];
  const steps=LOOP_ORDER.slice(start+1,end+1);
  if(steps.some(step=>APPROVAL_HOPS.has(step)))return [];
  let current=from;
  for(const step of steps){
    if(!canTransitionCampaign(current,step))return [];
    current=step;
  }
  return steps;
}

/**
 * The statuses to pass through to reach production from where the campaign is now.
 *
 * Empty means there is nothing for this boundary to do, and it is never an error: a campaign that has not been
 * approved yet is not late, and one already in production has already arrived. Every hop is checked against the
 * domain's own transition table, so a path this function returns is a path the service will accept.
 */
export function productionPath(from:string):readonly string[]{
  return stagePath(from,'IN_PRODUCTION');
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
        where: {id: campaignId, organizationId, ...brandWhere(requestBrandScope(identity))},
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
    await this.campaigns.transition(parsed.data, identity.userId, requestBrandScope(identity));
    return this.next(identity, campaignId);
  }

  /**
   * The production boundary: approved plan to content in production.
   *
   * It walks the statuses between here and IN_PRODUCTION, and every hop is a call to CampaignService.transition,
   * so gates, permissions, version checks and the audit row stay the service's. A campaign that is not approved
   * yet, or one already in production, gets its state back unchanged with no error: this boundary reports where
   * the loop is, it does not scold the caller for arriving early.
   */
  async startProduction(identity: VerifiedIdentity | undefined, campaignId: string, raw: unknown): Promise<LoopState> {
    return this.walkToStage(identity, campaignId, raw, 'IN_PRODUCTION');
  }

  /**
   * The review boundary: content in production to content in review.
   *
   * Same shape as production, and the same rule: every hop is a call to CampaignService.transition, so the
   * gates that decide whether the content is ready for a reviewer stay the service's. A campaign that has not
   * been through production yet walks the whole way, and one that is already in review comes back unchanged.
   */
  async submitForReview(identity: VerifiedIdentity | undefined, campaignId: string, raw: unknown): Promise<LoopState> {
    return this.walkToStage(identity, campaignId, raw, 'REVIEW');
  }

  /**
   * The schedule boundary: reviewed content to READY, which is as far as a pilot schedule goes.
   *
   * Nothing is sent. The move to READY is a status change through CampaignService.transition like every other
   * boundary, and the state it returns says so in `simulated` and `simulatedNote` rather than leaving a reader to
   * work out whether a post went out.
   */
  async schedule(identity: VerifiedIdentity | undefined, campaignId: string, raw: unknown): Promise<LoopState> {
    return this.walkToStage(identity, campaignId, raw, 'READY');
  }

  /**
   * The report boundary: scheduled work to LIVE, which is where results are read.
   *
   * Going live is a status change and nothing else: no channel is contacted, no post is published. The state
   * comes back with `simulated: true` like every other boundary, and its next action is the product's own
   * sentence for LIVE, which asks for results to be imported and reviewed.
   */
  async report(identity: VerifiedIdentity | undefined, campaignId: string, raw: unknown): Promise<LoopState> {
    return this.walkToStage(identity, campaignId, raw, 'LIVE');
  }

  /** Walk a campaign to a stage of the loop, one hop per call to the service that owns the move. */
  private async walkToStage(identity: VerifiedIdentity | undefined, campaignId: string, raw: unknown, target: string): Promise<LoopState> {
    if (!identity || !identity.organizationId || !identity.userId) throw new ForbiddenException('Verified tenant user required');
    const body = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const commandId = typeof body.commandId === 'string' && body.commandId !== '' ? body.commandId : '';
    if (commandId === '') throw new BadRequestException('This move needs a commandId, so a retry cannot move the campaign twice');
    const before = await this.next(identity, campaignId);
    const path = stagePath(before.status, target);
    if (path.length === 0) return before;
    let moved = 0;
    for (const to of path) {
      // Use the destination, since after partial progress the remaining path restarts at index zero.

      const parsed = TransitionCampaignCommandSchema.safeParse({
        commandId: commandId + ':' + to, correlationId: commandId, campaignId, to,
        organizationId: identity.organizationId,
      });
      if (!parsed.success) throw new BadRequestException('Could not form the move to ' + to);
      try {
        await this.campaigns.transition(parsed.data, identity.userId, requestBrandScope(identity));
        moved += 1;
      } catch (error) {
        // The hops cannot be made atomic from here: transition owns its own transaction, so a walk that fails part
        // way has already moved the campaign, and the hop that landed has published its own audit row and outbox
        // event. Saying "failed" about a campaign that moved would be a lie, and walking it back would invent a
        // reversal the domain does not have. So the refusal carries where it actually stopped, as fields a caller
        // can act on rather than a sentence it has to parse.
        const stopped = await this.next(identity, campaignId).catch(() => before);
        if (!(error instanceof HttpException) || error.getStatus() >= 500) throw error;
        const reason = error.message;
        throw new BadRequestException({
          message: 'Moved ' + moved + ' of ' + path.length + ' step(s) to ' + target + '; the campaign is now ' +
            stopped.status + ' and the next step to ' + to + ' was refused: ' + reason,
          campaignId, target, movedSteps: moved, totalSteps: path.length,
          currentStatus: stopped.status, refusedStep: to, reason,
        });
      }
    }
    return this.next(identity, campaignId);
  }
}
