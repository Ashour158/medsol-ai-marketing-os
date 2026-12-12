import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ProviderSecretEnvelope } from './provider-secret-envelope.js';
import { ATTESTATION_KEY_PURPOSE, ProviderAttestationService, type AttestationFetch } from './provider-attestation.service.js';

const org = 'org-1';
const connection = 'conn-1';
const apiKey = 'sk-live-abcdef123456';
const envelope = new ProviderSecretEnvelope(randomBytes(32));
const encrypted = envelope.encrypt(apiKey, org, connection, ATTESTATION_KEY_PURPOSE);
const keyDigest = createHash('sha256').update(apiKey, 'utf8').digest('hex');

function fakeDb(row: Record<string, unknown> | null) {
  const updates: Record<string, unknown>[] = [];
  const db = {
    providerCredential: {
      findUnique: async () => row,
      update: async (args: { data: Record<string, unknown> }) => {
        updates.push(args.data);
        return args.data;
      },
    },
  };
  return { db: db as never, updates };
}

const row = (over: Record<string, unknown> = {}) => ({
  id: 'cred-1',
  providerKey: 'OPENAI',
  status: 'PENDING_ATTESTATION',
  encryptedAccessToken: encrypted,
  attestedKeyDigest: null,
  ...over,
});

const respond = (status: number, body: string): AttestationFetch => async () => ({ ok: status >= 200 && status < 300, status, text: async () => body });

describe('attestation asks the provider and writes what it learned', () => {
  it('writes ATTESTED with the digest of the key that worked', async () => {
    const { db, updates } = fakeDb(row());
    const service = new ProviderAttestationService(db, envelope, respond(200, '{"data":[{"id":"gpt-image-1"}]}'), () => new Date('2026-12-12T18:00:00Z'));
    const result = await service.attest({ organizationId: org, integrationConnectionId: connection });
    expect(result.status).toBe('ATTESTED');
    expect(updates[0]).toMatchObject({ status: 'ATTESTED', attestedKeyDigest: keyDigest, attestationError: null });
    expect(updates[0]?.attestedAt).toEqual(new Date('2026-12-12T18:00:00Z'));
  });

  it('keeps the provider own words when it refuses the key, and clears the digest', async () => {
    const { db, updates } = fakeDb(row({ status: 'ATTESTED', attestedKeyDigest: 'f'.repeat(64) }));
    const service = new ProviderAttestationService(db, envelope, respond(401, '{"error":{"message":"Incorrect API key provided"}}'));
    const result = await service.attest({ organizationId: org, integrationConnectionId: connection });
    expect(result.status).toBe('REJECTED');
    expect(result.attestationError).toBe('Incorrect API key provided');
    expect(updates[0]).toMatchObject({ status: 'REJECTED', attestedKeyDigest: null, attestationError: 'Incorrect API key provided' });
  });

  it('records a provider it could not reach as rejected, not as verified', async () => {
    const { db, updates } = fakeDb(row());
    const service = new ProviderAttestationService(db, envelope, async () => {
      throw new Error('getaddrinfo ENOTFOUND api.openai.com');
    });
    const result = await service.attest({ organizationId: org, integrationConnectionId: connection });
    expect(result.status).toBe('REJECTED');
    expect(result.attestationError).toContain('could not be reached');
    expect(updates[0]).toMatchObject({ status: 'REJECTED' });
  });

  it('does not call the provider again when this exact key is already verified', async () => {
    let called = 0;
    const { db, updates } = fakeDb(row({ status: 'ATTESTED', attestedKeyDigest: keyDigest }));
    const service = new ProviderAttestationService(db, envelope, async () => {
      called += 1;
      return { ok: true, status: 200, text: async () => '{}' };
    });
    const result = await service.attest({ organizationId: org, integrationConnectionId: connection });
    expect(result.status).toBe('ATTESTED');
    expect(called).toBe(0);
    expect(updates).toEqual([]);
  });

  it('re-attests when the key has changed even though the status still says ATTESTED', async () => {
    let called = 0;
    const { db } = fakeDb(row({ status: 'ATTESTED', attestedKeyDigest: 'f'.repeat(64) }));
    const service = new ProviderAttestationService(db, envelope, async () => {
      called += 1;
      return { ok: true, status: 200, text: async () => '{}' };
    });
    await service.attest({ organizationId: org, integrationConnectionId: connection });
    expect(called).toBe(1);
  });

  it('refuses to verify a revoked credential instead of quietly reviving it', async () => {
    const { db } = fakeDb(row({ status: 'REVOKED' }));
    const service = new ProviderAttestationService(db, envelope, respond(200, '{}'));
    await expect(service.attest({ organizationId: org, integrationConnectionId: connection })).rejects.toThrow('was revoked');
  });

  it('reads the provider message out of a JSON body, a plain body, or an empty one', () => {
    expect(ProviderAttestationService.providerMessage(400, '{"error":{"message":"bad key"}}')).toBe('bad key');
    expect(ProviderAttestationService.providerMessage(400, 'plain text refusal')).toBe('plain text refusal');
    expect(ProviderAttestationService.providerMessage(503, '   ')).toBe('the provider answered 503 with no message');
  });
});
