/**
 * Which provider can serve which capability, as data rather than as a guess made at render time.
 *
 * The tenant brings their own key, picks a provider and a model, and the platform never holds the bill.
 * That makes the provider choice a configuration act, and a configuration act has to be refused at the
 * moment it is made. A tenant who picks Anthropic for image generation should be told no on the settings
 * screen, in words that name the provider and the capability, not discover it when a render fails with a
 * provider error that reads like an outage.
 *
 * The list is deliberately short and explicit. There is no "default provider", because a default is a
 * choice the customer did not make about whose account the work runs on.
 */
export const PROVIDER_CAPABILITIES = ['TEXT', 'IMAGE', 'VIDEO'] as const;
export type ProviderCapability = (typeof PROVIDER_CAPABILITIES)[number];

export interface ProviderCapabilityRow {
  readonly providerKey: string;
  readonly serves: readonly ProviderCapability[];
  /** Why a capability is absent, in the words a settings screen can show. */
  readonly note?: string;
}

export const PROVIDER_CAPABILITY_MATRIX: readonly ProviderCapabilityRow[] = [
  { providerKey: 'OPENAI', serves: ['TEXT', 'IMAGE'] },
  { providerKey: 'GEMINI', serves: ['TEXT', 'IMAGE'] },
  {
    providerKey: 'ANTHROPIC',
    serves: ['TEXT'],
    note: 'Claude has no image generation endpoint, so a key for it cannot render a generation job.',
  },
];

/** Every provider the platform knows, in the order a settings screen should offer them. */
export function knownProviderKeys(): string[] {
  return PROVIDER_CAPABILITY_MATRIX.map(row => row.providerKey);
}

/**
 * Every reason this provider cannot serve this capability. Empty means it can.
 *
 * A provider the platform does not know is refused rather than allowed through, because a key for a
 * provider nobody has integrated is a key that will fail on the first render.
 */
export function providerCapabilityIssues(providerKey: string, capability: ProviderCapability): string[] {
  const row = PROVIDER_CAPABILITY_MATRIX.find(entry => entry.providerKey === providerKey);
  if (!row) return [`${providerKey} is not a provider this platform integrates; known providers are ${knownProviderKeys().join(', ')}`];
  if (row.serves.includes(capability)) return [];
  const serves = row.serves.join(' and ');
  const reason = row.note === undefined ? '' : ` ${row.note}`;
  return [`${providerKey} cannot serve ${capability}; it serves ${serves}.${reason}`];
}

/** Throws when a tenant's provider choice cannot serve the capability they picked it for. */
export function assertProviderCapability(providerKey: string, capability: ProviderCapability): void {
  const issues = providerCapabilityIssues(providerKey, capability);
  if (issues.length) throw new Error(issues.join('; '));
}
