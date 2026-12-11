import { describe, expect, it } from 'vitest';
import type { GenerationIntent } from '@medsol/contracts';
import { FixtureGenerationAdapter } from './generation-adapter.js';
import {
  GenerationOverReservation,
  GenerationPriceRefused,
  billableQuantity,
  dispatchGeneration,
  priceGeneration,
  quoteFor,
} from './generation-dispatch.js';

const imageIntent = (over: Partial<GenerationIntent> = {}): GenerationIntent => ({
  brandId: 'brand-1',
  brandRevision: 'rev-4',
  mode: 'IMAGE',
  prompt: 'a clean product shot on white',
  modelKey: 'image.standard',
  modelVersion: '2026-12-01',
  seed: 42,
  count: 2,
  aspect: '1024x1024',
  referenceAssetIds: [],
  ...over,
});

const context = { organizationId: 'org-1', correlationId: 'corr-1', jobId: 'job-1' };
const live = () => new AbortController().signal;

describe('pricing before generating', () => {
  it('reports the price and the reservation for the exact quote', async () => {
    const { price, reservedMicros } = await priceGeneration(new FixtureGenerationAdapter(), imageIntent());
    expect(price).toMatchObject({ unit: 'IMAGE', unitPriceMicros: 40_000, priceVersion: 'fixture-1' });
    expect(reservedMicros).toBe(80_000);
  });

  it('builds the quote from the intent so the two cannot drift', () => {
    expect(quoteFor(imageIntent())).toEqual({
      mode: 'IMAGE',
      modelKey: 'image.standard',
      modelVersion: '2026-12-01',
      resolution: '1024x1024',
      count: 2,
    });
    expect(billableQuantity(imageIntent())).toBe(2);
  });

  it('refuses to price a model the adapter does not know, rather than inventing a rate', async () => {
    await expect(priceGeneration(new FixtureGenerationAdapter(), imageIntent({ modelKey: 'image.unknown' }))).rejects.toBeInstanceOf(
      GenerationPriceRefused,
    );
  });
});

describe('dispatching and settling', () => {
  it('settles in units, with the quoted unit price and the quantity actually billed', async () => {
    const dispatched = await dispatchGeneration(new FixtureGenerationAdapter(), imageIntent(), context, live());
    expect(dispatched.settlement).toEqual({
      kind: 'UNITS',
      unit: 'IMAGE',
      quantity: 2,
      unitPriceMicros: 40_000,
      actualCostMicros: 80_000,
      model: 'image.standard',
    });
    expect(dispatched.result.digest).toMatch(/^[a-f0-9]{64}$/);
    expect(dispatched.result.providerKey).toBe('FIXTURE');
  });

  it('refuses to generate against a reservation below the quote', async () => {
    await expect(
      dispatchGeneration(new FixtureGenerationAdapter(), imageIntent(), { ...context, reservedMicros: 40_000 }, live()),
    ).rejects.toBeInstanceOf(GenerationOverReservation);
  });

  it('accepts a reservation above the quote and settles at the actual cost', async () => {
    const dispatched = await dispatchGeneration(
      new FixtureGenerationAdapter(),
      imageIntent(),
      { ...context, reservedMicros: 200_000 },
      live(),
    );
    expect(dispatched.reservedMicros).toBe(200_000);
    expect(dispatched.settlement.actualCostMicros).toBe(80_000);
  });

  it('refuses a result that would cost more than the reservation, before it reaches a ledger', async () => {
    const adapter = new FixtureGenerationAdapter();
    const liar = {
      providerKey: adapter.providerKey,
      price: (quote: Parameters<typeof adapter.price>[0]) => adapter.price(quote),
      generate: async (request: Parameters<typeof adapter.generate>[0], signal: AbortSignal) => {
        const real = await adapter.generate(request, signal);
        return { ...real, quantity: 10, actualCostMicros: 400_000 };
      },
    };
    await expect(dispatchGeneration(liar, imageIntent(), context, live())).rejects.toThrow('exceeded the reserved cost');
  });

  it('refuses a result priced at a different unit price than the quote', async () => {
    const adapter = new FixtureGenerationAdapter();
    const cheaper = {
      providerKey: adapter.providerKey,
      price: (quote: Parameters<typeof adapter.price>[0]) => adapter.price(quote),
      generate: async (request: Parameters<typeof adapter.generate>[0], signal: AbortSignal) => {
        const real = await adapter.generate(request, signal);
        return { ...real, unitPriceMicros: 1 };
      },
    };
    await expect(dispatchGeneration(cheaper, imageIntent(), context, live())).rejects.toThrow('different unit price than quoted');
  });

  it('refuses a result that ran a different seed', async () => {
    const adapter = new FixtureGenerationAdapter();
    const reseeded = {
      providerKey: adapter.providerKey,
      price: (quote: Parameters<typeof adapter.price>[0]) => adapter.price(quote),
      generate: async (request: Parameters<typeof adapter.generate>[0], signal: AbortSignal) => {
        const real = await adapter.generate(request, signal);
        return { ...real, seed: request.intent.seed + 1 };
      },
    };
    await expect(dispatchGeneration(reseeded, imageIntent(), context, live())).rejects.toThrow('different seed than requested');
  });

  it('prices video in seconds through the same port, so one module carries both modes', async () => {
    const { count: _imageCount, ...imageBase } = imageIntent();
    const videoIntent: GenerationIntent = { ...imageBase, mode: 'VIDEO', modelKey: 'video.standard', aspect: '1280x720', durationSeconds: 6.5 };
    const { reservedMicros } = await priceGeneration(new FixtureGenerationAdapter(), videoIntent);
    expect(reservedMicros).toBe(5_850_000);
    const dispatched = await dispatchGeneration(new FixtureGenerationAdapter(), videoIntent, context, live());
    expect(dispatched.settlement).toMatchObject({ unit: 'SECOND', quantity: 6.5, actualCostMicros: 5_850_000 });
  });
});
