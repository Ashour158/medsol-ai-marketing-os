import { describe, expect, it } from 'vitest';
import { credentialUsability } from './provider-credential-usable.js';

const digestA = 'a'.repeat(64);
const digestB = 'b'.repeat(64);
const base = {
  providerKey: 'OPENAI',
  status: 'ATTESTED',
  keyDigest: digestA,
  attestedKeyDigest: digestA,
  attestationError: null,
};

describe('three credential states, three sentences, each ending in something the tenant can do', () => {
  it('accepts a verified key whose digest still matches', () => {
    expect(credentialUsability(base)).toEqual({ usable: true });
  });

  it('says a key has not been verified yet, and that this is what to press', () => {
    const verdict = credentialUsability({ ...base, status: 'PENDING_ATTESTATION', attestedKeyDigest: null });
    if (verdict.usable) throw new Error('unreachable');
    expect(verdict.code).toBe('PROVIDER_KEY_NOT_VERIFIED');
    expect(verdict.message).toContain('has not been verified yet');
    expect(verdict.message).toContain('Run verification at Settings, Integrations, OPENAI');
  });

  it('treats a changed key as unverified again, and says the key changed', () => {
    const verdict = credentialUsability({ ...base, keyDigest: digestB });
    if (verdict.usable) throw new Error('unreachable');
    expect(verdict.code).toBe('PROVIDER_KEY_NOT_VERIFIED');
    expect(verdict.message).toContain('has changed since it was last verified');
  });

  it('carries the provider own words when verification failed', () => {
    const verdict = credentialUsability({ ...base, status: 'REJECTED', attestedKeyDigest: null, attestationError: 'Incorrect API key provided' });
    if (verdict.usable) throw new Error('unreachable');
    expect(verdict.code).toBe('PROVIDER_KEY_REJECTED');
    expect(verdict.message).toContain('Incorrect API key provided');
    expect(verdict.message).toContain('Replace it at Settings, Integrations, OPENAI');
    expect(verdict.message).not.toContain('not been verified');
  });

  it('says a revoked key is a decision to reverse, not a failure to retry', () => {
    const verdict = credentialUsability({ ...base, status: 'REVOKED' });
    if (verdict.usable) throw new Error('unreachable');
    expect(verdict.code).toBe('PROVIDER_KEY_REVOKED');
    expect(verdict.message).toContain('was revoked');
    expect(verdict.message).toContain('Reconnect it at');
  });

  it('never gives two states the same sentence', () => {
    const codes = [
      credentialUsability({ ...base, status: 'PENDING_ATTESTATION', attestedKeyDigest: null }),
      credentialUsability({ ...base, status: 'REJECTED', attestedKeyDigest: null, attestationError: 'nope' }),
      credentialUsability({ ...base, status: 'REVOKED' }),
    ].map(v => (v.usable ? 'USABLE' : v.code));
    expect(new Set(codes).size).toBe(3);
  });
});
