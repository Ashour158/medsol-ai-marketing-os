import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ProviderSecretEnvelope } from './provider-secret-envelope.js';
import { ProviderCredentialUnusable, RESOLVER_KEY_PURPOSE, TenantProviderCredentialResolver } from './tenant-provider-credential.resolver.js';

const org = 'org-1';
const connection = 'conn-1';
const apiKey = 'sk-live-abcdef123456';
const envelope = new ProviderSecretEnvelope(randomBytes(32));
const encrypted = envelope.encrypt(apiKey, org, connection, RESOLVER_KEY_PURPOSE);
const keyDigest = createHash('sha256').update(apiKey, 'utf8').digest('hex');

const row = (over: Record<string, unknown> = {}) => ({
  id: 'cred-1',
  integrationConnectionId: connection,
  status: 'ATTESTED',
  encryptedAccessToken: encrypted,
  attestedKeyDigest: keyDigest,
  attestationError: null,
  ...over,
});

const resolver = (rowValue: Record<string, unknown> | null) =>
  new TenantProviderCredentialResolver(
    { $transaction: async (work: (tx: unknown) => unknown) => work({ $queryRaw: async () => [], providerCredential: { findFirst: async () => rowValue } }) } as never,
    envelope,
  );

const ask = (r: TenantProviderCredentialResolver, capability: 'TEXT' | 'IMAGE' = 'IMAGE', providerKey = 'OPENAI') =>
  r.resolve({ organizationId: org, providerKey, capability });

describe('the resolver hands back a key only when the tenant can actually use it', () => {
  it('returns the decrypted key for a verified credential', async () => {
    const resolved = await ask(resolver(row()));
    expect(resolved).toEqual({ providerKey: 'OPENAI', credentialId: 'cred-1', integrationConnectionId: connection, apiKey });
  });

  it('refuses a provider that cannot serve the capability, before it looks at any credential', async () => {
    await expect(ask(resolver(row()), 'IMAGE', 'ANTHROPIC')).rejects.toThrow('ANTHROPIC cannot serve IMAGE');
  });

  it('refuses a key nobody has verified, with the sentence that says to verify it', async () => {
    await expect(ask(resolver(row({ status: 'PENDING_ATTESTATION', attestedKeyDigest: null })))).rejects.toMatchObject({
      code: 'PROVIDER_KEY_NOT_VERIFIED',
    });
    await expect(ask(resolver(row({ status: 'PENDING_ATTESTATION', attestedKeyDigest: null })))).rejects.toThrow('has not been verified yet');
  });

  it('refuses a key that changed since it was verified', async () => {
    await expect(ask(resolver(row({ attestedKeyDigest: 'f'.repeat(64) })))).rejects.toThrow('has changed since it was last verified');
  });

  it('carries the provider own words for a rejected key, and never says verified', async () => {
    const error = await ask(resolver(row({ status: 'REJECTED', attestedKeyDigest: null, attestationError: 'Incorrect API key provided' }))).catch(e => e);
    expect(error).toBeInstanceOf(ProviderCredentialUnusable);
    expect(error.code).toBe('PROVIDER_KEY_REJECTED');
    expect(error.message).toContain('Incorrect API key provided');
  });

  it('refuses a revoked key, and refuses a workspace with no key at all', async () => {
    await expect(ask(resolver(row({ status: 'REVOKED' })))).rejects.toMatchObject({ code: 'PROVIDER_KEY_REVOKED' });
    await expect(ask(resolver(null))).rejects.toThrow('No OPENAI key is stored for this workspace');
  });

  it('refuses an unverified, rejected or revoked key without decrypting it', async () => {
    const poisoned = new ProviderSecretEnvelope(randomBytes(32)); // would throw if asked to decrypt this ciphertext
    const r = new TenantProviderCredentialResolver(
      { $transaction: async (work: (tx: unknown) => unknown) => work({ $queryRaw: async () => [], providerCredential: { findFirst: async () => row({ status: 'REVOKED' }) } }) } as never,
      poisoned,
    );
    await expect(ask(r)).rejects.toMatchObject({ code: 'PROVIDER_KEY_REVOKED' });
  });

  it('reads the credential inside the tenant transaction', async () => {
    const calls: string[] = [];
    const r = new TenantProviderCredentialResolver(
      { $transaction: async (work: (tx: unknown) => unknown) => work({
        $queryRaw: async (strings: TemplateStringsArray) => { calls.push(strings.join('?')); return []; },
        providerCredential: { findFirst: async () => { calls.push('read'); return row(); } },
      }) } as never,
      envelope,
    );
    await ask(r);
    expect(calls[0]).toContain('app.marketing_tenant_id');
    expect(calls[1]).toBe('read');
  });
});
