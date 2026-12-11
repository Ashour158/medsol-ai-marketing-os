import { createHash } from 'node:crypto';
import { ModelGatewayError } from './model-gateway.js';
import type {
  GenerationIntent,
  GenerationPrice,
  GenerationQuote,
  GenerationUnit,
} from '@medsol/contracts';

/**
 * The generation port, A1.
 *
 * A separate interface from `ModelAdapter`, deliberately. `ModelAdapter` is a text contract
 * priced from reviewed env rate tables; generation is priced by the provider, per image or
 * per second. One interface with a `price()` that six text adapters would have to invent a
 * value for is worse than two interfaces, because the invention becomes the contract.
 *
 * Both methods are required. An adapter that cannot report a price cannot satisfy this type,
 * which is the point: no Generate button exists while the price is unknown, and that rule is
 * only real if the type enforces it.
 */
export interface GenerationAdapter {
  /** The provider's own key, so provenance names who rendered the artifact. */
  readonly providerKey: string;
  /**
   * Report the price for an exact quote, in micros per whole unit, with the catalog version
   * it came from. Throw when the price is unknown: never return a fallback or an estimate.
   */
  price(quote: GenerationQuote): Promise<GenerationPrice>;
  /** Render. The result carries the digest, the quantity billed and what it actually cost. */
  generate(request: GenerationRequest, signal: AbortSignal): Promise<GenerationResult>;
}

export type GenerationRequest = {
  readonly organizationId: string;
  readonly correlationId: string;
  readonly jobId: string;
  readonly intent: GenerationIntent;
  /** The price the reservation was made against. A result outside it is rejected. */
  readonly price: GenerationPrice;
  /** Micros reserved for this job; a result above it is refused, never charged. */
  readonly reservedCostMicros: number;
  readonly timeoutMs: number;
};

export type GenerationResult = {
  /** Bytes, or a reference to them, kept by the caller's asset store; never a public URL. */
  readonly bytesBase64?: string;
  readonly bytesRef?: string;
  readonly mimeType: string;
  /** sha256 over the exact bytes, lowercase hex. This is what an approval binds. */
  readonly digest: string;
  readonly width?: number;
  readonly height?: number;
  readonly durationSeconds?: number;
  readonly unit: GenerationUnit;
  /** Units actually billed: images rendered, or seconds produced. */
  readonly quantity: number;
  readonly unitPriceMicros: number;
  readonly actualCostMicros: number;
  readonly providerKey: string;
  readonly modelKey: string;
  readonly modelVersion: string;
  readonly seed: number;
};

/** A result whose digest or cost cannot be trusted is refused, exactly as the text path does. */
export function assertGenerationResult(request: GenerationRequest, raw: GenerationResult): GenerationResult {
  if (!raw.digest || !/^[a-f0-9]{64}$/.test(raw.digest)) throw new ModelGatewayError('Generation result needs a sha256 digest');
  if (!raw.mimeType) throw new ModelGatewayError('Generation result needs a mime type');
  if (!Number.isFinite(raw.quantity) || raw.quantity <= 0) throw new ModelGatewayError('Generation result needs a positive quantity');
  if (raw.unit !== request.price.unit) throw new ModelGatewayError('Generation result billed in a different unit than quoted');
  if (raw.unitPriceMicros !== request.price.unitPriceMicros) throw new ModelGatewayError('Generation result used a different unit price than quoted');
  if (!Number.isSafeInteger(raw.actualCostMicros) || raw.actualCostMicros < 0) throw new ModelGatewayError('Invalid generation cost');
  if (raw.actualCostMicros > request.reservedCostMicros) throw new ModelGatewayError('Generation exceeded the reserved cost');
  if (raw.modelKey !== request.intent.modelKey || raw.modelVersion !== request.intent.modelVersion) throw new ModelGatewayError('Generation ran a different model version than requested');
  if (raw.seed !== request.intent.seed) throw new ModelGatewayError('Generation ran with a different seed than requested');
  if (request.intent.mode === 'IMAGE' && (raw.quantity > (request.intent.count ?? 0))) throw new ModelGatewayError('Generation returned more images than requested');
  if (request.intent.mode === 'VIDEO' && (raw.durationSeconds ?? 0) > (request.intent.durationSeconds ?? 0)) throw new ModelGatewayError('Generation returned more seconds than requested');
  return raw;
}

/**
 * Fixture adapter for the harness: deterministic, no network, and it satisfies the same port
 * as a real provider so the contract is proved by two implementers rather than one.
 *
 * The price is a fixture price, and it says so in `priceVersion`. It is never a default for a
 * real provider: an adapter that cannot read a real catalog throws instead.
 */
export class FixtureGenerationAdapter implements GenerationAdapter {
  readonly providerKey = 'FIXTURE';
  constructor(
    private readonly catalog: readonly {
      readonly modelKey: string;
      readonly modelVersion: string;
      readonly resolution: string;
      readonly unit: GenerationUnit;
      readonly unitPriceMicros: number;
      readonly frameRate?: number;
    }[] = [
      { modelKey: 'image.standard', modelVersion: '2026-12-01', resolution: '1024x1024', unit: 'IMAGE', unitPriceMicros: 40_000 },
      { modelKey: 'video.standard', modelVersion: '2026-12-01', resolution: '1280x720', unit: 'SECOND', unitPriceMicros: 900_000, frameRate: 24 },
    ],
    private readonly priceVersion = 'fixture-1',
  ) {}

  async price(quote: GenerationQuote): Promise<GenerationPrice> {
    const row = this.catalog.find(r => r.modelKey === quote.modelKey && r.modelVersion === quote.modelVersion && r.resolution === quote.resolution);
    if (!row) throw new ModelGatewayError('No fixture price for ' + quote.modelKey + ' ' + quote.modelVersion + ' ' + quote.resolution);
    const unit: GenerationUnit = quote.mode === 'IMAGE' ? 'IMAGE' : 'SECOND';
    if (row.unit !== unit) throw new ModelGatewayError('Fixture catalog unit does not match the mode');
    return {
      unit: row.unit,
      unitPriceMicros: row.unitPriceMicros,
      modelKey: row.modelKey,
      modelVersion: row.modelVersion,
      resolution: row.resolution,
      ...(row.frameRate !== undefined ? { frameRate: row.frameRate } : {}),
      priceVersion: this.priceVersion,
    };
  }

  async generate(request: GenerationRequest, signal: AbortSignal): Promise<GenerationResult> {
    if (signal.aborted) throw new ModelGatewayError('Generation aborted');
    const { intent, price } = request;
    const quantity = intent.mode === 'IMAGE' ? (intent.count ?? 1) : (intent.durationSeconds ?? 0);
    const actualCostMicros = Math.round(quantity * price.unitPriceMicros);
    // A deterministic digest over what would be rendered, so a fixture run is reproducible.
    const seedText = [intent.prompt, intent.modelKey, intent.modelVersion, String(intent.seed), intent.aspect, String(quantity)].join('|');
    const digest = createHash('sha256').update(seedText).digest('hex');
    return {
      mimeType: intent.mode === 'IMAGE' ? 'image/png' : 'video/mp4',
      digest,
      ...(intent.mode === 'IMAGE' ? { width: 1024, height: 1024 } : { durationSeconds: quantity }),
      unit: price.unit,
      quantity,
      unitPriceMicros: price.unitPriceMicros,
      actualCostMicros,
      providerKey: this.providerKey,
      modelKey: intent.modelKey,
      modelVersion: intent.modelVersion,
      seed: intent.seed,
    };
  }
}
