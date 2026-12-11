/**
 * Generation dispatch, A2.
 *
 * The one path from a priced intent to a settled result. It holds the two promises the port makes and
 * makes them structural rather than procedural:
 *
 * 1. Nothing is generated before it is priced. `price()` is called first and a throw is the answer: an
 *    adapter that cannot price does not get to generate.
 * 2. Nothing is settled for more than it was reserved. The cost is recomputed from the quote the price
 *    came with, the result is checked against it, and a result that disagrees is refused rather than
 *    charged.
 *
 * No database and no clock here: the caller owns the reservation row and the state transition.
 */

import { generationCostMicros, type GenerationIntent, type GenerationPrice, type GenerationQuote } from '@medsol/contracts';
import type { GenerationAdapter, GenerationRequest } from './generation-adapter.js';
import { assertGenerationResult, type GenerationResult } from './generation-adapter.js';

/** What the ledger needs from a settled generation, in the unit the price was quoted in. */
export interface GenerationSettlement {
  readonly kind: 'UNITS';
  readonly unit: GenerationPrice['unit'];
  readonly quantity: number;
  readonly unitPriceMicros: number;
  readonly actualCostMicros: number;
  readonly model: string;
}

export interface GenerationDispatchContext {
  readonly organizationId: string;
  readonly correlationId: string;
  readonly jobId: string;
  readonly timeoutMs?: number;
  /** Micros already reserved against the cap; defaults to the price of this exact quote. */
  readonly reservedMicros?: number;
}

export interface GenerationDispatchResult {
  readonly price: GenerationPrice;
  /** What the caller must reserve before dispatch. Computed from the quote, never from the result. */
  readonly reservedMicros: number;
  readonly result: GenerationResult;
  readonly settlement: GenerationSettlement;
}

export class GenerationPriceRefused extends Error {
  constructor(readonly intent: GenerationIntent, cause: unknown) {
    super(`No price for ${intent.modelKey}@${intent.modelVersion}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'GenerationPriceRefused';
  }
}

export class GenerationOverReservation extends Error {
  constructor(readonly reservedMicros: number, readonly actualCostMicros: number) {
    super(`Result would settle at ${actualCostMicros} micros against a reservation of ${reservedMicros}`);
    this.name = 'GenerationOverReservation';
  }
}

/** The quote a price must answer for. Built from the intent, so the two cannot drift apart. */
export function quoteFor(intent: GenerationIntent): GenerationQuote {
  return {
    mode: intent.mode,
    modelKey: intent.modelKey,
    modelVersion: intent.modelVersion,
    resolution: intent.aspect,
    ...(intent.count !== undefined ? { count: intent.count } : {}),
    ...(intent.durationSeconds !== undefined ? { durationSeconds: intent.durationSeconds } : {}),
  };
}

/** Units this intent asks to be billed for. One image is one unit; video is seconds. */
export function billableQuantity(intent: GenerationIntent): number {
  return intent.mode === 'IMAGE' ? intent.count ?? 0 : intent.durationSeconds ?? 0;
}

/**
 * Price without generating. The submit path reserves against this, so the number the user is charged
 * against is the number the adapter reported for this exact quote, not a later one.
 */
export async function priceGeneration(adapter: GenerationAdapter, intent: GenerationIntent): Promise<{ price: GenerationPrice; reservedMicros: number }> {
  let price: GenerationPrice;
  try {
    price = await adapter.price(quoteFor(intent));
  } catch (error) {
    throw new GenerationPriceRefused(intent, error);
  }
  return { price, reservedMicros: generationCostMicros(billableQuantity(intent), price.unitPriceMicros) };
}

/**
 * Generate and settle. `reservedMicros` is what the caller already holds against the cap; a quote that
 * costs more than that is refused before the provider is called, and a result that would cost more than
 * the reservation is refused before anything reaches the ledger.
 */
export async function dispatchGeneration(
  adapter: GenerationAdapter,
  intent: GenerationIntent,
  context: GenerationDispatchContext,
  signal: AbortSignal,
): Promise<GenerationDispatchResult> {
  return dispatchPricedGeneration(adapter, intent, await priceGeneration(adapter, intent), context, signal);
}

/**
 * The same dispatch against a price the caller already holds, so the caller can price before it reserves and
 * dispatch after. The split matters to money: a failure while pricing cannot have been billed, and a failure
 * after the provider was called may have been. The caller has to be able to tell those apart.
 */
export async function dispatchPricedGeneration(
  adapter: GenerationAdapter,
  intent: GenerationIntent,
  priced: { price: GenerationPrice; reservedMicros: number },
  context: GenerationDispatchContext,
  signal: AbortSignal,
): Promise<GenerationDispatchResult> {
  const { price, reservedMicros: quoted } = priced;
  const reservedMicros = context.reservedMicros ?? quoted;
  if (quoted > reservedMicros) throw new GenerationOverReservation(reservedMicros, quoted);
  const request: GenerationRequest = {
    organizationId: context.organizationId,
    correlationId: context.correlationId,
    jobId: context.jobId,
    intent,
    price,
    reservedCostMicros: reservedMicros,
    timeoutMs: context.timeoutMs ?? 120_000,
  };
  const result = await adapter.generate(request, signal);
  assertGenerationResult(request, result);
  return {
    price,
    reservedMicros,
    result,
    settlement: {
      kind: 'UNITS',
      unit: result.unit,
      quantity: result.quantity,
      unitPriceMicros: price.unitPriceMicros,
      actualCostMicros: result.actualCostMicros,
      model: result.modelKey,
    },
  };
}
