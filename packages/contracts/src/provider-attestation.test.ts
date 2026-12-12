import { describe, expect, it } from 'vitest';
import {
  attestationVerdict,
  credentialNeedsAttestation,
  providerAttestationRequest,
} from './provider-attestation.js';

const digestA = 'a'.repeat(64);
const digestB = 'b'.repeat(64);

describe('attestation is a real call to the provider, not a format check', () => {
  it('asks each provider for the model list with that provider own auth header', () => {
    expect(providerAttestationRequest('OPENAI', 'sk-1')).toEqual({ method: 'GET', url: 'https://api.openai.com/v1/models', headers: { authorization: 'Bearer sk-1' } });
    expect(providerAttestationRequest('GEMINI', 'g-1').headers).toEqual({ 'x-goog-api-key': 'g-1' });
    expect(providerAttestationRequest('ANTHROPIC', 'a-1').headers).toEqual({ 'x-api-key': 'a-1', 'anthropic-version': '2023-06-01' });
  });

  it('refuses a provider it has no endpoint for, rather than inventing one', () => {
    expect(() => providerAttestationRequest('MISTRAL', 'k')).toThrow('MISTRAL has no attestation endpoint');
    expect(() => providerAttestationRequest('OPENAI', '  ')).toThrow('needs a key');
  });

  it('calls a 2xx attested and anything else rejected with the provider own words', () => {
    expect(attestationVerdict({ httpStatus: 200, providerError: null })).toEqual({ status: 'ATTESTED', attestedAt: null });
    expect(attestationVerdict({ httpStatus: 401, providerError: 'Incorrect API key provided' })).toEqual({ status: 'REJECTED', error: 'Incorrect API key provided' });
    expect(attestationVerdict({ httpStatus: 500, providerError: '   ' })).toEqual({ status: 'REJECTED', error: 'the provider answered 500 with no message' });
  });

  it('re-attests when the key changes, even if the status still says ATTESTED', () => {
    expect(credentialNeedsAttestation({ status: 'PENDING_ATTESTATION', keyDigest: digestA, attestedKeyDigest: null })).toBe(true);
    expect(credentialNeedsAttestation({ status: 'REJECTED', keyDigest: digestA, attestedKeyDigest: null })).toBe(true);
    expect(credentialNeedsAttestation({ status: 'ATTESTED', keyDigest: digestA, attestedKeyDigest: digestA })).toBe(false);
    expect(credentialNeedsAttestation({ status: 'ATTESTED', keyDigest: digestB, attestedKeyDigest: digestA })).toBe(true);
    expect(credentialNeedsAttestation({ status: 'ATTESTED', keyDigest: digestA, attestedKeyDigest: null })).toBe(true);
  });
});
