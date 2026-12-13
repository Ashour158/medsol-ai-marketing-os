/**
 * Generation submit path, A2 (image first).
 *
 * The order is the contract: price, reserve, dispatch, settle. Nothing is generated before it is priced,
 * nothing is generated before the cap has accepted the reservation, and nothing is settled for more than
 * the reservation.
 *
 * Two rules that are easy to get wrong and are therefore explicit here:
 *
 * 1. The provider is never called inside a database transaction. The reservation commits first, then the
 *    render runs, then a second transaction settles it. A provider timeout must not hold a row lock.
 * 2. A refusal is a record, not an exception: a job that the cap refused is written with its level and its
 *    numbers, so the screen can say which ceiling was hit and by how much.
 *
 * The cap is the existing budget row's accounting, not a second ledger: committed = spent + reserved on
 * ModelBudget for the calendar month, compared against org.generationCapMinor in micros. ModelBudget.limitMicros
 * still governs the text path; this is the generation ceiling on the same money.
 */

import { Prisma, type PrismaClient } from '@prisma/client';
import {
  assertGenerationJobTransition,
  generationApprovalIssues,
  budgetRefusal,
  capVerdict,
  generationIntentIssues,
  generationScopePayload,
  microsToMinorUnitsCeil,
  type GenerationIntent,
  type GenerationJobState,
} from '@medsol/contracts';
import { dispatchPricedGeneration, priceGeneration, type GenerationAdapter, type GenerationSettlement } from '@medsol/agent-runtime';
import { ModelBudgetService } from './model-budget.service.js';
import { withMarketingTenant } from './prisma.service.js';
import { effectiveSettingsInTransaction } from './settings.service.js';

export interface SubmitGenerationInput {
  readonly organizationId: string;
  readonly createdBy: string;
  readonly correlationId: string;
  readonly idempotencyKey: string;
  readonly intent: GenerationIntent;
  readonly signal?: AbortSignal;
}

export type SubmitGenerationResult =
  | { readonly kind: 'JOB'; readonly jobId: string; readonly state: GenerationJobState; readonly modelUsageId: string }
  | { readonly kind: 'REFUSED'; readonly jobId: string; readonly refusal: string; readonly refusalLevel: string; readonly refusalDetail: string }
  | { readonly kind: 'REPLAY'; readonly jobId: string; readonly state: GenerationJobState };

export class GenerationSubmitRefused extends Error {
  constructor(readonly issues: readonly string[]) {
    super('Invalid generation intent: ' + issues.join('; '));
    this.name = 'GenerationSubmitRefused';
  }
}


export interface ApproveGenerationInput {
  readonly organizationId: string;
  readonly jobId: string;
  readonly approvedBy: string;
  readonly approvalId: string;
  readonly assetRevisionId: string;
  readonly assetDigest: string;
}

export class GenerationApprovalRefused extends Error {
  constructor(readonly issues: readonly string[]) {
    super('Generation approval refused: ' + issues.join('; '));
    this.name = 'GenerationApprovalRefused';
  }
}

export class GenerationService {
  constructor(
    private readonly db: PrismaClient,
    private readonly adapter: GenerationAdapter,
    private readonly budget: ModelBudgetService = new ModelBudgetService(db as never),
  ) {}

  /**
   * File an approval against a generated job.
   *
   * One statement, because the database check refuses an approved job that carries no digest or no approval
   * id: the state, the digest, the revision and the approval id have to arrive together or not at all.
   *
   * The decision itself is made in `generationApprovalIssues`, so the rule that an approver cannot approve
   * their own job is readable and testable without a database. Nothing here decides anything; it refuses
   * what the decision layer already refused.
   */
  async approve(input: ApproveGenerationInput): Promise<{ jobId: string; state: GenerationJobState }> {
    return withMarketingTenant(this.db, input.organizationId, async tx => {
      const job = await tx.generationJob.findFirst({
        where: { id: input.jobId, organizationId: input.organizationId },
        select: { id: true, state: true, createdBy: true, scopeDigest: true },
      });
      if (!job) throw new GenerationApprovalRefused(['no job with that id in this tenant']);

      const approval = await tx.approval.findFirst({
        where: { id: input.approvalId, organizationId: input.organizationId },
        select: { id: true, decision: true, decidedBy: true, requestedBy: true, scopeDigest: true, creativeAssetRevisionId: true },
      });

      const issues = generationApprovalIssues({
        jobState: job.state,
        jobCreatedBy: job.createdBy,
        jobScopeDigest: job.scopeDigest,
        approvedBy: input.approvedBy,
        approvalId: input.approvalId,
        approvalDecision: approval?.decision ?? null,
        approvalDecidedBy: approval?.decidedBy ?? null,
        approvalRequestedBy: approval?.requestedBy ?? null,
        approvalScopeDigest: approval?.scopeDigest ?? null,
        approvalRevisionId: approval?.creativeAssetRevisionId ?? null,
        assetRevisionId: input.assetRevisionId,
        assetDigest: input.assetDigest,
      });
      if (issues.length) throw new GenerationApprovalRefused(issues);

      assertGenerationJobTransition(job.state as GenerationJobState, 'APPROVED');
      await tx.generationJob.update({
        where: { id: job.id },
        data: {
          state: 'APPROVED',
          approvalId: input.approvalId,
          assetRevisionId: input.assetRevisionId,
          assetDigest: input.assetDigest,
          completedAt: new Date(),
        },
      });
      await auditJob(tx, input.organizationId, { type: 'HUMAN', id: input.approvedBy }, 'generation.job.approved', job.id, {
        from: job.state, to: 'APPROVED', approvalId: input.approvalId, assetRevisionId: input.assetRevisionId, assetDigest: input.assetDigest,
      });
      return { jobId: job.id, state: 'APPROVED' as GenerationJobState };
    });
  }

  async capMinor(organizationId: string): Promise<number> {
    const settings = await withMarketingTenant(this.db, organizationId, tx => effectiveSettingsInTransaction(tx, organizationId));
    const value = settings['org.generationCapMinor'];
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error('org.generationCapMinor is not a valid minor amount');
    return value;
  }

  async submit(input: SubmitGenerationInput): Promise<SubmitGenerationResult> {
    const issues = generationIntentIssues(input.intent);
    if (issues.length) throw new GenerationSubmitRefused(issues);
    if (!input.idempotencyKey.trim()) throw new GenerationSubmitRefused(['idempotencyKey is required']);

    const replay = await this.db.generationJob.findUnique({
      where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } },
      select: { id: true, state: true },
    });
    if (replay) return { kind: 'REPLAY', jobId: replay.id, state: replay.state };

    // Priced before anything is reserved or generated. A price refusal throws: there is no job to write,
    // because a job row without a price cannot be reserved or settled honestly.
    const { price, reservedMicros } = await priceGeneration(this.adapter, input.intent);
    const scopeDigest = await sha256Hex(generationScopePayload(input.intent));

    const reservation = await withMarketingTenant(
      this.db,
      input.organizationId,
      async tx => {
        await tx.$queryRaw`SELECT "organizationId" FROM "ModelBudget" WHERE "organizationId"=${input.organizationId} FOR UPDATE`;
        const budget = await tx.modelBudget.findUnique({ where: { organizationId: input.organizationId } });
        if (!budget) throw new Error('Model spending is disabled for this tenant');
        await this.budget.rollPeriodInTransaction(tx, input.organizationId);
        const rolled = await tx.modelBudget.findUniqueOrThrow({ where: { organizationId: input.organizationId } });
        const committedMicros = Number(rolled.spentMicros + rolled.reservedMicros);
        const cap = await effectiveSettingsInTransaction(tx, input.organizationId);
        const capMinor = typeof cap['org.generationCapMinor'] === 'number' ? (cap['org.generationCapMinor'] as number) : -1;
        if (capMinor < 0) throw new Error('org.generationCapMinor is not a valid minor amount');

        const verdict = capVerdict([{ level: 'PLAN_MONTH', capMinor, committedMicros }], reservedMicros);
        const base = {
          organizationId: input.organizationId,
          mode: input.intent.mode,
          idempotencyKey: input.idempotencyKey,
          brandId: input.intent.brandId,
          brandRevision: input.intent.brandRevision,
          prompt: input.intent.prompt,
          modelKey: input.intent.modelKey,
          modelVersion: input.intent.modelVersion,
          seed: input.intent.seed,
          count: input.intent.count ?? null,
          durationSeconds: input.intent.durationSeconds === undefined ? null : new Prisma.Decimal(input.intent.durationSeconds.toFixed(3)),
          aspect: input.intent.aspect,
          referenceAssetIds: [...input.intent.referenceAssetIds],
          campaignId: input.intent.campaignId ?? null,
          briefId: input.intent.briefId ?? null,
          scopeDigest,
          priceUnit: price.unit,
          priceUnitPriceMicros: BigInt(price.unitPriceMicros),
          priceVersion: price.priceVersion,
          priceResolution: price.resolution,
          reservedMicros: BigInt(reservedMicros),
          estimatedCostMicros: BigInt(reservedMicros),
          createdBy: input.createdBy,
        };

        if (!verdict.ok) {
          const refusal = budgetRefusal(verdict);
          const refused = await tx.generationJob.create({
            data: {
              ...base,
              state: 'FAILED',
              refusal: refusal.refusal,
              refusalLevel: refusal.refusalLevel,
              refusalDetail: { detail: refusal.refusalDetail, requestedMicros: verdict.requestedMicros, capMicros: verdict.capMicros, committedMicros: verdict.committedMicros },
              completedAt: new Date(),
            },
            select: { id: true },
          });
          await auditJob(tx, input.organizationId, { type: 'HUMAN', id: input.createdBy }, 'generation.job.refused', refused.id, { to: 'FAILED', refusal: refusal.refusal, refusalLevel: refusal.refusalLevel }, input.correlationId);
          return { kind: 'REFUSED' as const, jobId: refused.id, refusal: refusal.refusal, refusalLevel: refusal.refusalLevel, refusalDetail: refusal.refusalDetail };
        }

        // Reserved on the one ledger the text path uses, then the job points at it.
        await tx.modelBudget.update({ where: { organizationId: input.organizationId }, data: { reservedMicros: { increment: BigInt(reservedMicros) } } });
        const usage = await tx.modelUsage.create({
          data: { organizationId: input.organizationId, requestId: input.idempotencyKey, agentId: input.createdBy, reservedMicros: BigInt(reservedMicros), status: 'RESERVED' },
          select: { id: true },
        });
        const job = await tx.generationJob.create({ data: { ...base, state: 'QUEUED', modelUsageId: usage.id }, select: { id: true } });
        await auditJob(tx, input.organizationId, { type: 'HUMAN', id: input.createdBy }, 'generation.job.queued', job.id, { to: 'QUEUED', reservedMicros: String(reservedMicros), modelUsageId: usage.id }, input.correlationId);
        return { kind: 'JOB' as const, jobId: job.id, modelUsageId: usage.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (reservation.kind === 'REFUSED') {
      return { kind: 'REFUSED', jobId: reservation.jobId, refusal: reservation.refusal, refusalLevel: reservation.refusalLevel, refusalDetail: reservation.refusalDetail };
    }

    return this.dispatchAndSettle(input, reservation.jobId, reservation.modelUsageId, { price, reservedMicros });
  }

  /**
   * Dispatch, then settle, in three phases, because a failure means something different in each.
   *
   * - Before the provider is called nothing can have been billed, so a failure releases the reservation and
   *   the job is FAILED. This is the only path that releases.
   * - After the provider is called, a failure means the outcome is unknown: the render may have happened and
   *   been billed. The reservation is held, so the cap cannot understate real spend, and the job becomes
   *   OUTCOME_UNKNOWN, which is reconciled and never retried blind. FAILED is terminal in the transition
   *   table, so writing FAILED here would erase a real cost for good.
   * - A settle failure is a known cost that could not be booked yet: the amount is recorded on the job and
   *   the reservation stays held for reconciliation.
   */
  private async dispatchAndSettle(
    input: SubmitGenerationInput,
    jobId: string,
    modelUsageId: string,
    priced: Awaited<ReturnType<typeof priceGeneration>>,
  ): Promise<SubmitGenerationResult> {
    // Phase 0: claim the job. A throw here is before dispatch, so nothing can have been billed.
    try {
      await withMarketingTenant(this.db, input.organizationId, async tx => {
        const claimed = await tx.generationJob.updateMany({ where: { id: jobId, state: 'QUEUED' }, data: { state: 'RUNNING' } });
        if (claimed.count > 0) await auditJob(tx, input.organizationId, SYSTEM_ACTOR, 'generation.job.dispatched', jobId, { from: 'QUEUED', to: 'RUNNING' }, input.correlationId);
      });
    } catch (error) {
      await this.releaseAndFail(input.organizationId, jobId, modelUsageId, error, 'CLAIM');
      throw error;
    }

    // Phase 1: dispatch. From here on the provider may have rendered and billed.
    let dispatched: Awaited<ReturnType<typeof dispatchPricedGeneration>>;
    try {
      dispatched = await dispatchPricedGeneration(
        this.adapter,
        input.intent,
        priced,
        { organizationId: input.organizationId, correlationId: input.correlationId, jobId, reservedMicros: priced.reservedMicros },
        input.signal ?? new AbortController().signal,
      );
    } catch (error) {
      await this.markOutcomeUnknown(input.organizationId, jobId, error, null, 'DISPATCH');
      throw error;
    }

    // Phase 2: settle what the provider reported, then advance. A throw here is a known cost we could not book.
    try {
      await withMarketingTenant(this.db, input.organizationId, async tx => {
        const job = await tx.generationJob.findUniqueOrThrow({ where: { id: jobId }, select: { state: true } });
        assertGenerationJobTransition(job.state as GenerationJobState, 'AWAITING_APPROVAL');
        await this.budget.settleInTransaction(tx, input.organizationId, modelUsageId, {
          kind: 'UNITS',
          unit: dispatched.settlement.unit,
          quantity: dispatched.settlement.quantity,
          unitPriceMicros: dispatched.settlement.unitPriceMicros,
          actualCostMicros: dispatched.settlement.actualCostMicros,
          model: dispatched.settlement.model,
        } satisfies GenerationSettlement & { actualCostMicros: number });
        await tx.generationJob.update({
          where: { id: jobId },
          data: { state: 'AWAITING_APPROVAL', providerKey: dispatched.result.providerKey, actualCostMicros: BigInt(dispatched.settlement.actualCostMicros) },
        });
        await auditJob(tx, input.organizationId, SYSTEM_ACTOR, 'generation.job.settled', jobId, {
          from: job.state, to: 'AWAITING_APPROVAL', providerKey: dispatched.result.providerKey, actualCostMicros: String(dispatched.settlement.actualCostMicros),
        }, input.correlationId);
      });
    } catch (error) {
      await this.markOutcomeUnknown(input.organizationId, jobId, error, dispatched, 'SETTLE');
      throw error;
    }
    return { kind: 'JOB', jobId, state: 'AWAITING_APPROVAL', modelUsageId };
  }

  /** The one path that releases a reservation: the provider was never called, so nothing can have been billed. */
  private async releaseAndFail(organizationId: string, jobId: string, modelUsageId: string, error: unknown, stage: string): Promise<void> {
    try {
      await withMarketingTenant(this.db, organizationId, async tx => {
        await this.budget.settleInTransaction(tx, organizationId, modelUsageId, null);
        await tx.generationJob.update({
          where: { id: jobId },
          data: { state: 'FAILED', refusalDetail: { detail: detailOf(error), stage }, completedAt: new Date() },
        });
        await auditJob(tx, organizationId, SYSTEM_ACTOR, 'generation.job.failed', jobId, { to: 'FAILED', stage, reservationReleased: true });
      });
    } catch {
      // The job stays QUEUED and the reservation stays held; the stale sweep releases it after an hour.
      // Reporting the original failure matters more than the release.
    }
  }

  /**
   * The provider may have been billed and the outcome is unknown. Record what is known, hold the reservation
   * so the cap cannot understate spend, and leave the job in the one state that is reconciled rather than
   * retried blind. Nothing here releases anything.
   */
  private async markOutcomeUnknown(
    organizationId: string,
    jobId: string,
    error: unknown,
    dispatched: Awaited<ReturnType<typeof dispatchPricedGeneration>> | null,
    stage: string,
  ): Promise<void> {
    try {
      await withMarketingTenant(this.db, organizationId, async tx => {
        const job = await tx.generationJob.findUniqueOrThrow({ where: { id: jobId }, select: { state: true } });
        assertGenerationJobTransition(job.state as GenerationJobState, 'OUTCOME_UNKNOWN');
        await tx.generationJob.update({
          where: { id: jobId },
          data: {
            state: 'OUTCOME_UNKNOWN',
            ...(dispatched
              ? { providerKey: dispatched.result.providerKey, actualCostMicros: BigInt(dispatched.settlement.actualCostMicros) }
              : {}),
            refusalDetail: { detail: detailOf(error), stage, reconciliation: 'PROVIDER_MAY_HAVE_BILLED' },
          },
        });
        await auditJob(tx, organizationId, SYSTEM_ACTOR, 'generation.job.outcome_unknown', jobId, { from: job.state, to: 'OUTCOME_UNKNOWN', stage, reservationHeld: true });
      });
    } catch {
      // Residual, and it is named rather than hidden: the job stays RUNNING and the reservation stays held,
      // so reconciliation has to read RUNNING as well as OUTCOME_UNKNOWN. The original error is what the
      // caller sees either way.
    }
  }
}

/** One AuditEvent per job state change, written in the same transaction as the change (AGENTS.md rule 5). No provider call is implied: `externalEffectsAuthorized` stays false in the record. */
async function auditJob(
  tx: Prisma.TransactionClient,
  organizationId: string,
  actor: { readonly type: 'HUMAN' | 'SYSTEM'; readonly id: string },
  action: string,
  jobId: string,
  after: Record<string, unknown>,
  correlationId: string = jobId,
): Promise<void> {
  await tx.auditEvent.create({
    data: {
      organizationId,
      actorType: actor.type,
      actorId: actor.id,
      action,
      objectType: 'GenerationJob',
      objectId: jobId,
      correlationId,
      after: { ...after, externalEffectsAuthorized: false } as Prisma.InputJsonValue,
    },
  });
}

const SYSTEM_ACTOR = { type: 'SYSTEM', id: 'generation-service' } as const;

function detailOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function sha256Hex(value: string): Promise<string> {
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(value).digest('hex');


}
