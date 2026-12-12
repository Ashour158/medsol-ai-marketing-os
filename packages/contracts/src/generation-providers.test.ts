import { describe, expect, it } from 'vitest';
import {
  PROVIDER_CAPABILITY_MATRIX,
  assertProviderCapability,
  generationTokenCeilingVerdict,
  knownProviderKeys,
  providerCapabilityIssues,
} from './generation-providers.js';

describe('a tenant cannot configure a provider for a capability it does not serve', () => {
  it('accepts the combinations the platform actually integrates', () => {
    expect(providerCapabilityIssues('OPENAI', 'IMAGE')).toEqual([]);
    expect(providerCapabilityIssues('OPENAI', 'TEXT')).toEqual([]);
    expect(providerCapabilityIssues('GEMINI', 'IMAGE')).toEqual([]);
    expect(providerCapabilityIssues('ANTHROPIC', 'TEXT')).toEqual([]);
  });

  it('refuses Anthropic for an image, and says why rather than failing at render time', () => {
    const issues = providerCapabilityIssues('ANTHROPIC', 'IMAGE');
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('ANTHROPIC cannot serve IMAGE');
    expect(issues[0]).toContain('no image generation endpoint');
  });

  it('refuses a provider the platform does not integrate, and lists the ones it does', () => {
    const issues = providerCapabilityIssues('MISTRAL', 'TEXT');
    expect(issues[0]).toContain('MISTRAL is not a provider this platform integrates');
    expect(issues[0]).toContain('OPENAI, GEMINI, ANTHROPIC');
  });

  it('refuses video for every provider today, because no provider is wired for it yet', () => {
    for (const providerKey of knownProviderKeys()) {
      expect(providerCapabilityIssues(providerKey, 'VIDEO')).toHaveLength(1);
    }
  });

  it('throws from the assertion a settings screen would call', () => {
    expect(() => assertProviderCapability('ANTHROPIC', 'IMAGE')).toThrow('ANTHROPIC cannot serve IMAGE');
    expect(() => assertProviderCapability('GEMINI', 'IMAGE')).not.toThrow();
  });

  it('keeps every row honest: a row with no capabilities is a row that should be deleted', () => {
    for (const row of PROVIDER_CAPABILITY_MATRIX) expect(row.serves.length).toBeGreaterThan(0);
  });
});

describe('the monthly token ceiling refuses with a number a person can act on', () => {
  it('lets a render through under the ceiling and reports what is left', () => {
    expect(generationTokenCeilingVerdict({ capTokens: 500_000, usedTokens: 400_000, requestedTokens: 24_000, canRaise: true }))
      .toEqual({ ok: true, remainingTokens: 100_000 });
  });

  it('refuses at the ceiling, naming the ceiling, the usage, the request and where to raise it', () => {
    const verdict = generationTokenCeilingVerdict({ capTokens: 500_000, usedTokens: 480_000, requestedTokens: 24_000, canRaise: true });
    expect(verdict.ok).toBe(false);
    expect(verdict.refusal).toContain('480,000 of 500,000 tokens used this month');
    expect(verdict.refusal).toContain('this render needs 24,000 and 20,000 remain');
    expect(verdict.refusal).toContain('Raise it at Settings, Generation, monthly token ceiling');
  });

  it('sends someone who cannot raise it to the person who can', () => {
    const verdict = generationTokenCeilingVerdict({ capTokens: 10, usedTokens: 10, requestedTokens: 1, canRaise: false });
    expect(verdict.refusal).toContain('Ask an owner to raise it at Settings, Generation, monthly token ceiling');
  });

  it('refuses nothing when the tenant has set no ceiling, because the tenant pays the provider', () => {
    expect(generationTokenCeilingVerdict({ capTokens: null, usedTokens: 9_999_999, requestedTokens: 1, canRaise: false })).toEqual({ ok: true });
  });

  it('refuses to compute with a number that is not a whole count of tokens', () => {
    expect(() => generationTokenCeilingVerdict({ capTokens: 1.5, usedTokens: 0, requestedTokens: 1, canRaise: true })).toThrow('capTokens');
    expect(() => generationTokenCeilingVerdict({ capTokens: 10, usedTokens: -1, requestedTokens: 1, canRaise: true })).toThrow('usedTokens');
  });
});
