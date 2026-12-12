import { describe, expect, it } from 'vitest';
import {
  PROVIDER_CAPABILITY_MATRIX,
  assertProviderCapability,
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
