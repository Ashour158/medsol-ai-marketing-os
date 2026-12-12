import { describe, expect, it } from 'vitest';
import { ConfiguredGenerationAdapter } from './configured-generation-adapter.js';
import type { GenerationQuote } from '@medsol/contracts';

const quote = (over: Partial<GenerationQuote> = {}): GenerationQuote => ({
  mode: 'IMAGE',
  modelKey: 'image.provider',
  modelVersion: '2026-11-01',
  resolution: '1024x1024',
  count: 1,
  ...over,
});

const adapter = (over: Partial<ConstructorParameters<typeof ConfiguredGenerationAdapter>[0]> = {}) =>
  new ConfiguredGenerationAdapter({
    providerKey: 'PROVIDER',
    modelKey: 'image.provider',
    modelVersion: '2026-11-01',
    prices: [{ resolution: '1024x1024', unit: 'IMAGE', unitPriceMicros: 40_000, priceVersion: 'catalog-2026-11-01' }],
    ...over,
  });

describe('the provider adapter takes its model and its prices from configuration', () => {
  it('prices the configured model from the configured row', async () => {
    await expect(adapter().price(quote())).resolves.toEqual({
      unit: 'IMAGE',
      unitPriceMicros: 40_000,
      modelKey: 'image.provider',
      modelVersion: '2026-11-01',
      resolution: '1024x1024',
      priceVersion: 'catalog-2026-11-01',
    });
  });

  it('follows the configuration when the model changes, with no constant to go stale', async () => {
    const next = adapter({ modelKey: 'image.provider-2', modelVersion: '2027-02-01' });
    await expect(next.price(quote({ modelKey: 'image.provider-2', modelVersion: '2027-02-01' }))).resolves.toMatchObject({ modelKey: 'image.provider-2' });
    await expect(next.price(quote())).rejects.toThrow('No configured price for image.provider@2026-11-01');
  });

  it('refuses a resolution it has no price for rather than falling back', async () => {
    await expect(adapter().price(quote({ resolution: '2048x2048' }))).rejects.toThrow('No configured price for 2048x2048 billed in IMAGE');
  });

  it('refuses a price row that is not a positive whole number of micros, or names no catalogue revision', async () => {
    await expect(adapter({ prices: [{ resolution: '1024x1024', unit: 'IMAGE', unitPriceMicros: 0, priceVersion: 'x' }] }).price(quote())).rejects.toThrow('positive whole number of micros');
    await expect(adapter({ prices: [{ resolution: '1024x1024', unit: 'IMAGE', unitPriceMicros: 40_000, priceVersion: ' ' }] }).price(quote())).rejects.toThrow('catalogue revision');
  });

  it('can price without an endpoint, and says it cannot render', async () => {
    const request = { organizationId: 'o', correlationId: 'c', jobId: 'j', intent: { ...quote(), brandId: 'b', brandRevision: 'r', prompt: 'p', seed: 1, aspect: '1:1', referenceAssetIds: [] }, price: await adapter().price(quote()), reservedCostMicros: 40_000, timeoutMs: 1000 } as never;
    await expect(adapter().generate(request)).rejects.toThrow('can price image.provider and cannot render it');
  });
});
