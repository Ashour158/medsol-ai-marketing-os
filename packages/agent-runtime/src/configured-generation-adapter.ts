import { ModelGatewayError } from './model-gateway.js';
import type { GenerationPrice, GenerationQuote, GenerationUnit } from '@medsol/contracts';
import type { GenerationAdapter, GenerationRequest, GenerationResult } from './generation-adapter.js';

/**
 * A provider adapter whose model and prices come from configuration, not from a constant.
 *
 * The reason is not tidiness. Image models are retired on a provider's schedule: OpenAI retired
 * gpt-image-1 in October 2026, Google retired the whole Imagen 4 family in August 2026, and both
 * moved to billing per token rather than per image. A model id written into code goes stale inside a
 * quarter, and when it does the pricing path keeps charging the last number it knew, silently. So the
 * model id, its version and every price row are configuration, and a price that is not configured is a
 * refusal rather than a fallback.
 *
 * An adapter with prices and no endpoint can price and cannot render. That is a real state for a
 * deployment that has not been given a key yet, and it says so instead of pretending.
 */
export interface ConfiguredPriceRow {
  readonly resolution: string;
  readonly unit: GenerationUnit;
  readonly unitPriceMicros: number;
  /** The provider catalogue revision this row was read from, quoted on the invoice. */
  readonly priceVersion: string;
}

export interface ConfiguredGenerationConfig {
  readonly providerKey: string;
  readonly modelKey: string;
  readonly modelVersion: string;
  readonly prices: readonly ConfiguredPriceRow[];
  /** Where a render would be sent. Absent means this deployment can price but cannot render. */
  readonly endpoint?: { readonly url: string; readonly apiKey: string };
}

export class ConfiguredGenerationAdapter implements GenerationAdapter {
  readonly providerKey: string;

  constructor(private readonly config: ConfiguredGenerationConfig) {
    if (!config.providerKey.trim()) throw new ModelGatewayError('A generation adapter needs a provider key');
    if (!config.modelKey.trim() || !config.modelVersion.trim()) throw new ModelGatewayError('A generation adapter needs a configured model id and version');
    this.providerKey = config.providerKey;
  }

  async price(quote: GenerationQuote): Promise<GenerationPrice> {
    if (quote.modelKey !== this.config.modelKey || quote.modelVersion !== this.config.modelVersion) {
      throw new ModelGatewayError(`No configured price for ${quote.modelKey}@${quote.modelVersion}; this adapter is configured for ${this.config.modelKey}@${this.config.modelVersion}`);
    }
    const row = this.config.prices.find(entry => entry.resolution === quote.resolution && entry.unit === quote.unit);
    if (!row) throw new ModelGatewayError(`No configured price for ${quote.resolution} billed in ${quote.unit}`);
    if (!Number.isSafeInteger(row.unitPriceMicros) || row.unitPriceMicros <= 0) throw new ModelGatewayError('A configured unit price must be a positive whole number of micros');
    if (!row.priceVersion.trim()) throw new ModelGatewayError('A configured price row needs the catalogue revision it was read from');
    return {
      unit: row.unit,
      unitPriceMicros: row.unitPriceMicros,
      modelKey: this.config.modelKey,
      modelVersion: this.config.modelVersion,
      resolution: quote.resolution,
      priceVersion: row.priceVersion,
      ...(quote.frameRate === undefined ? {} : { frameRate: quote.frameRate }),
    };
  }

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    if (!this.config.endpoint || !this.config.endpoint.url.trim() || !this.config.endpoint.apiKey.trim()) {
      throw new ModelGatewayError(`No provider endpoint is configured for ${this.config.providerKey}; this deployment can price ${request.intent.modelKey} and cannot render it`);
    }
    throw new ModelGatewayError(`The ${this.config.providerKey} render call is not implemented yet; pricing is configured and rendering is not`);
  }
}
