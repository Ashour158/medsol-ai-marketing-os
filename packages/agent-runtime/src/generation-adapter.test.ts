import {describe,expect,it} from "vitest";
import {ModelGatewayError} from "./model-gateway.js";
import {
 FixtureGenerationAdapter,
 assertGenerationResult,
 type GenerationAdapter,
 type GenerationRequest,
 type GenerationResult,
} from "./generation-adapter.js";
import type {GenerationIntent, GenerationPrice, GenerationQuote} from "@medsol/contracts";

/**
 * A1 port gates. The point of these tests is that the port is satisfiable by two different
 * implementations and that a result the gateway cannot trust is refused rather than recorded.
 */

const imageIntent: GenerationIntent = {
 brandId: "brand-1", brandRevision: "bm-7", mode: "IMAGE",
 prompt: "a quiet product shot", modelKey: "image.standard", modelVersion: "2026-12-01",
 seed: 7, count: 2, aspect: "1:1", referenceAssetIds: [],
};

const quote: GenerationQuote = { mode: "IMAGE", modelKey: "image.standard", modelVersion: "2026-12-01", resolution: "1024x1024" };

async function request(intent: GenerationIntent = imageIntent): Promise<GenerationRequest> {
 const adapter = new FixtureGenerationAdapter();
 const price = await adapter.price({ mode: intent.mode, modelKey: intent.modelKey, modelVersion: intent.modelVersion,
  resolution: intent.mode === "VIDEO" ? "1280x720" : "1024x1024",
  ...(intent.mode === "VIDEO" ? { durationSeconds: intent.durationSeconds ?? 0, frameRate: 24 } : { count: intent.count ?? 1 }) });
 return { organizationId: "org-1", correlationId: "corr-1", jobId: "job-1", intent, price, reservedCostMicros: 10_000_000, timeoutMs: 5_000 };
}

describe("the generation port", () => {
 it("is satisfied by the fixture adapter, which reports a price and renders", async () => {
  const adapter: GenerationAdapter = new FixtureGenerationAdapter();
  expect(adapter.providerKey).toBe("FIXTURE");
  const price = await adapter.price(quote);
  expect(price.unit).toBe("IMAGE");
  expect(price.unitPriceMicros).toBe(40_000);
  expect(price.priceVersion).toBe("fixture-1");
  const result = await adapter.generate(await request(), new AbortController().signal);
  expect(result.digest).toMatch(/^[a-f0-9]{64}$/);
  expect(result.quantity).toBe(2);
  expect(result.actualCostMicros).toBe(80_000);
 });

 it("refuses an unknown price instead of returning a fallback", async () => {
  const adapter = new FixtureGenerationAdapter();
  await expect(adapter.price({ ...quote, modelKey: "image.unlisted" })).rejects.toBeInstanceOf(ModelGatewayError);
  await expect(adapter.price({ ...quote, resolution: "4096x4096" })).rejects.toBeInstanceOf(ModelGatewayError);
 });

 it("prices video per second and bills fractions of a second", async () => {
  const adapter = new FixtureGenerationAdapter();
  const price = await adapter.price({ mode: "VIDEO", modelKey: "video.standard", modelVersion: "2026-12-01", resolution: "1280x720", durationSeconds: 6.5, frameRate: 24 });
  expect(price.unit).toBe("SECOND");
  const { count: _videoCount, ...imageBase } = imageIntent;
  const video: GenerationIntent = { ...imageBase, mode: "VIDEO", durationSeconds: 6.5, modelKey: "video.standard", aspect: "16:9" };
  const result = await adapter.generate(await request(video), new AbortController().signal);
  expect(result.quantity).toBe(6.5);
  expect(result.actualCostMicros).toBe(5_850_000);
 });

 it("is deterministic for the same intent, so a fixture run is reproducible", async () => {
  const adapter = new FixtureGenerationAdapter();
  const a = await adapter.generate(await request(), new AbortController().signal);
  const b = await adapter.generate(await request(), new AbortController().signal);
  expect(a.digest).toBe(b.digest);
  const c = await adapter.generate(await request({ ...imageIntent, seed: 8 }), new AbortController().signal);
  expect(c.digest).not.toBe(a.digest);
 });
});

describe("assertGenerationResult", () => {
 const good = async (): Promise<{req: GenerationRequest; res: GenerationResult}> => {
  const adapter = new FixtureGenerationAdapter();
  const req = await request();
  return { req, res: await adapter.generate(req, new AbortController().signal) };
 };

 it("accepts a result that matches what was quoted and reserved", async () => {
  const { req, res } = await good();
  expect(assertGenerationResult(req, res)).toBe(res);
 });

 it("refuses a result with no digest, because an approval binds a digest", async () => {
  const { req, res } = await good();
  expect(() => assertGenerationResult(req, { ...res, digest: "" })).toThrow(ModelGatewayError);
  expect(() => assertGenerationResult(req, { ...res, digest: "not-a-digest" })).toThrow(ModelGatewayError);
 });

 it("refuses a result that cost more than the reservation", async () => {
  const { req, res } = await good();
  expect(() => assertGenerationResult({ ...req, reservedCostMicros: 1 }, res)).toThrow('Generation exceeded the reserved cost');
 });

 it("refuses a result billed in a different unit or at a different price than quoted", async () => {
  const { req, res } = await good();
  expect(() => assertGenerationResult(req, { ...res, unit: "SECOND" })).toThrow('different unit than quoted');
  expect(() => assertGenerationResult(req, { ...res, unitPriceMicros: 41_000 })).toThrow('different unit price than quoted');
 });

 it("refuses a result from a different model version or seed than the intent named", async () => {
  const { req, res } = await good();
  expect(() => assertGenerationResult(req, { ...res, modelVersion: "2026-12-02" })).toThrow('different model version');
  expect(() => assertGenerationResult(req, { ...res, seed: 99 })).toThrow('different seed');
 });

 it("refuses more images or more seconds than were requested", async () => {
  const { req, res } = await good();
  expect(() => assertGenerationResult(req, { ...res, quantity: 3, actualCostMicros: 120_000 })).toThrow('more images than requested');
  const adapter = new FixtureGenerationAdapter();
  const { count: _videoCount2, ...imageBase2 } = imageIntent;
  const videoIntent: GenerationIntent = { ...imageBase2, mode: "VIDEO", durationSeconds: 6, modelKey: "video.standard", aspect: "16:9" };
  const videoReq = await request(videoIntent);
  const videoRes = await adapter.generate(videoReq, new AbortController().signal);
  expect(() => assertGenerationResult(videoReq, { ...videoRes, durationSeconds: 7 })).toThrow('more seconds than requested');
 });

 it("refuses a result that is not positive", async () => {
  const { req, res } = await good();
  expect(() => assertGenerationResult(req, { ...res, quantity: 0 })).toThrow('positive quantity');
 });
});
