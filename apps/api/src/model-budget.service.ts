import {randomUUID} from 'node:crypto';
import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, type ModelUsage } from '@prisma/client';
import { PrismaService, withMarketingTenant } from './prisma.service.js';

/** First instant of the calendar month (UTC). */
export const monthStart=(d:Date)=>new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));

/**
 * What a reservation settles as. Two shapes, mutually exclusive, one ledger.
 *
 * TOKENS is the text path, unchanged: the same fields, the same validation, the same columns.
 * UNITS is generation: a quantity of images or seconds at a unit price the adapter reported.
 * A row carries one shape or the other, and the database enforces that with
 * ModelUsage_settlement_shape, so a caller cannot write both by accident.
 */
export type SettlementResult =
 | {kind:'TOKENS';actualCostMicros:number;model:string;inputTokens:number;outputTokens:number}
 | {kind:'UNITS';actualCostMicros:number;model:string;unit:'IMAGE'|'SECOND';quantity:number;unitPriceMicros:number};
/**
 * One shape, validated, never a guess. A settlement above the reservation is refused rather than charged,
 * and a unit settlement must carry a positive quantity and a non-negative unit price, because the invoice
 * is reconciled against both.
 */
export function assertSettlementResult(result:SettlementResult,reservedMicros:bigint):void{
 if(!Number.isSafeInteger(result.actualCostMicros)||result.actualCostMicros<0||BigInt(result.actualCostMicros)>reservedMicros||!result.model)
  throw new ForbiddenException('Invalid model usage');
 if(result.kind==='TOKENS'){
  if(!Number.isSafeInteger(result.inputTokens)||!Number.isSafeInteger(result.outputTokens)||result.inputTokens<0||result.outputTokens<0)
   throw new ForbiddenException('Invalid model usage');
  return;
 }
 if(result.unit!=='IMAGE'&&result.unit!=='SECOND')throw new ForbiddenException('Invalid settlement unit');
 if(!Number.isFinite(result.quantity)||result.quantity<=0)throw new ForbiddenException('Invalid settled quantity');
 if(!Number.isSafeInteger(result.unitPriceMicros)||result.unitPriceMicros<0)throw new ForbiddenException('Invalid settled unit price');
}

@Injectable()
export class ModelBudgetService {
  constructor(private readonly db: PrismaService) {}
  async reserve(input: { organizationId: string; requestId: string; agentId: string; costMicros: number }) {
    return withMarketingTenant(this.db,input.organizationId,tx=>this.reserveInTransaction(tx,input),{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }
  /** Shared canonical reservation. Caller owns an already tenant-scoped transaction. */
  async reserveInTransaction(tx:Prisma.TransactionClient,input:{organizationId:string;requestId:string;agentId:string;costMicros:number}) {
    const { organizationId, requestId, agentId, costMicros } = input;
    if (!organizationId || !requestId || !agentId || !Number.isSafeInteger(costMicros) || costMicros < 0 || costMicros > 100000000) throw new ForbiddenException('Invalid model reservation');
      // Serialize budget mutation with other canonical reserve/settle callers.
      await tx.$queryRaw`SELECT "organizationId" FROM "ModelBudget" WHERE "organizationId"=${organizationId} FOR UPDATE`;
      const prior = await tx.modelUsage.findUnique({ where: { organizationId_requestId: { organizationId, requestId } } });
      if (prior) {
        if (prior.agentId !== agentId || prior.reservedMicros !== BigInt(costMicros)) throw new ConflictException('Idempotency key reused with different model request');
        return { id: prior.id, status: prior.status, replay: true };
      }
      await this.rollPeriodInTransaction(tx,organizationId);
      const budget = await tx.modelBudget.findUnique({ where: { organizationId } });
      if (!budget) throw new ForbiddenException('Model spending is disabled for this tenant');
      // WF91: the plan's monthly allowance of agent model calls (released calls do not count).
      const plan=await tx.tenantEntitlement.findUnique({where:{organizationId},select:{agentRunMonthlyLimit:true}});
      if(plan?.agentRunMonthlyLimit!=null){
        const used=await tx.modelUsage.count({where:{organizationId,status:{not:'RELEASED'},createdAt:{gte:monthStart(new Date())}}});
        if(used>=plan.agentRunMonthlyLimit)throw new ForbiddenException('Your plan\'s monthly allowance of AI agent calls is used up');
      }
      const reserve = BigInt(costMicros);
      if (budget.spentMicros + budget.reservedMicros + reserve > budget.limitMicros) throw new ForbiddenException('Model budget exceeded');
      await tx.modelBudget.update({ where: { organizationId }, data: { reservedMicros: { increment: reserve } } });
      const usage = await tx.modelUsage.create({ data: { organizationId, requestId, agentId, reservedMicros: reserve, status: 'RESERVED' } });
      return { id: usage.id, status: usage.status, replay: false };
  }
  async settle(organizationId: string, id: string, result: SettlementResult | null) {
    return withMarketingTenant(this.db,organizationId,tx=>this.settleInTransaction(tx,organizationId,id,result),{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }
  /** Shared canonical settlement/release; no provider is called here. */
  async settleInTransaction(tx:Prisma.TransactionClient,organizationId:string,id:string,result:SettlementResult|null){
      await tx.$queryRaw`SELECT "organizationId" FROM "ModelBudget" WHERE "organizationId"=${organizationId} FOR UPDATE`;
      const usage = await tx.modelUsage.findFirst({ where: { id, organizationId } });
      if (!usage) throw new ForbiddenException('Model reservation not found in tenant');
      if (usage.status !== 'RESERVED') return { id: usage.id, status: usage.status, replay: true };
      if (result) assertSettlementResult(result, usage.reservedMicros);
      const updated = await tx.modelUsage.updateMany({ where: { id, organizationId, status: 'RESERVED' }, data: {
        status: result ? 'SETTLED' : 'RELEASED', billingStatus: result ? 'ESTIMATED' : 'UNVERIFIED', actualMicros: result ? BigInt(result.actualCostMicros) : null,
        ...(result ? (result.kind === 'TOKENS'
          ? { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens }
          // Decimal, not a float: a fractional second must round-trip exactly as the provider billed it.
          : { model: result.model, unit: result.unit, quantity: new Prisma.Decimal(result.quantity.toFixed(3)), unitPriceMicros: BigInt(result.unitPriceMicros) }) : {}), completedAt: new Date()
      } });
      if (updated.count !== 1) throw new ConflictException('Model usage was concurrently settled');
      await tx.modelBudget.update({ where: { organizationId }, data: {
        reservedMicros: { decrement: usage.reservedMicros },
        ...(result ? { spentMicros: { increment: BigInt(result.actualCostMicros) } } : {})
      } });
      return { id, status: result ? 'SETTLED' : 'RELEASED', replay: false };
  }
  /** E27: spend counts per calendar month (UTC). Closing a month is audited with what was spent; reservations carry over. */
  async rollPeriodInTransaction(tx:Prisma.TransactionClient,organizationId:string,now=new Date()){
    const start=monthStart(now);
    const budget=await tx.modelBudget.findUnique({where:{organizationId},select:{periodStart:true,spentMicros:true}});
    if(!budget?.periodStart||budget.periodStart>=start)return false;
    const n=await tx.modelBudget.updateMany({where:{organizationId,periodStart:budget.periodStart},data:{spentMicros:0n,periodStart:start}});
    if(n.count)await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'model-budget-period',action:'MODEL_BUDGET_PERIOD_CLOSED',objectType:'ModelBudget',objectId:organizationId,correlationId:randomUUID(),
      after:{closedPeriodStart:budget.periodStart.toISOString(),spentMicros:budget.spentMicros.toString(),newPeriodStart:start.toISOString()}}});
    return n.count===1;
  }
  /** Reservations left open (a worker crashed mid-call) stop holding budget after an hour: released, never charged. */
  async releaseStaleInTransaction(tx:Prisma.TransactionClient,organizationId:string,now=new Date(),olderThanMs=3_600_000){
    const stale=await tx.modelUsage.findMany({where:{organizationId,status:'RESERVED',createdAt:{lt:new Date(now.getTime()-olderThanMs)}},select:{id:true},take:500});
    if(!stale.length)return 0;
    // A generation whose outcome is unknown is not a stale reservation: the provider may have rendered and
    // billed it, so releasing would understate real spend. It is reconciled from the job, never swept.
    const unknown=await tx.generationJob.findMany({where:{organizationId,state:'OUTCOME_UNKNOWN',modelUsageId:{in:stale.map(u=>u.id)}},select:{modelUsageId:true}});
    const held=new Set(unknown.map(j=>j.modelUsageId));
    const releasable=stale.filter(u=>!held.has(u.id));
    for(const u of releasable)await this.settleInTransaction(tx,organizationId,u.id,null);
    if(releasable.length)await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'model-budget-sweep',action:'MODEL_RESERVATIONS_RELEASED',objectType:'ModelBudget',objectId:organizationId,correlationId:randomUUID(),after:{released:releasable.length,heldForReconciliation:held.size}}});
    return releasable.length;
  }
  async summary(organizationId: string) {
    return withMarketingTenant(this.db, organizationId, async tx => {
      const budget = await tx.modelBudget.findUnique({ where: { organizationId } });
      if (!budget) return { enabled: false as const };
      const [confirmed, awaitingConfirmation] = await Promise.all([
        tx.modelUsage.aggregate({where:{organizationId,billingStatus:'VERIFIED'},_sum:{verifiedBilledMicros:true},_count:{_all:true}}),
        tx.modelUsage.count({where:{organizationId,status:'SETTLED',billingStatus:{not:'VERIFIED'}}})
      ]);
      return { enabled: true as const,
        limitMicros: budget.limitMicros.toString(),
        spentMicros: budget.spentMicros.toString(),
        estimatedSpentMicros: budget.spentMicros.toString(),
        reservedMicros: budget.reservedMicros.toString(),
        verifiedBilledMicros:(confirmed._sum.verifiedBilledMicros??0n).toString(),
        verifiedInvoiceCount:confirmed._count._all,
        awaitingInvoiceCount:awaitingConfirmation,
        accountingStatus:'ESTIMATES_NOT_INVOICES',
        requiresExternalBillingReconciliation:awaitingConfirmation>0
      };
    });
  }
}
