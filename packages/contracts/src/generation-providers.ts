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

/**
 * The monthly token ceiling, as a verdict rather than an exception with no numbers in it.
 *
 * Two rules make this a guard rather than a nuisance, and both come from the fact that the tenant pays
 * the provider directly:
 *
 * 1. The ceiling is per tenant and the tenant sets it. A limit nobody set is a limit nobody can see, and
 *    stopping a customer's own render at a number we invented is worse than letting it run.
 * 2. A refusal names the number: what the ceiling is, what has been used, what this render needs, and
 *    exactly where to raise it. "Token limit reached" tells a person nothing they can act on.
 *
 * A tenant who cannot raise the ceiling themselves is told to ask someone who can, rather than being
 * sent to a screen that will refuse them.
 */
export interface GenerationTokenCeilingInput {
  readonly capTokens: number | null;
  readonly usedTokens: number;
  readonly requestedTokens: number;
  readonly canRaise: boolean;
}

export interface GenerationTokenCeilingVerdict {
  readonly ok: boolean;
  readonly remainingTokens?: number;
  readonly refusal?: string;
}

export const TOKEN_CEILING_SETTINGS_PATH = 'Settings, Generation, monthly token ceiling';

function grouped(value: number): string {
  return value.toLocaleString('en-US');
}

export function generationTokenCeilingVerdict(input: GenerationTokenCeilingInput): GenerationTokenCeilingVerdict {
  if (!Number.isSafeInteger(input.usedTokens) || input.usedTokens < 0) throw new Error('usedTokens must be a whole number of tokens');
  if (!Number.isSafeInteger(input.requestedTokens) || input.requestedTokens < 0) throw new Error('requestedTokens must be a whole number of tokens');
  if (input.capTokens === null) return { ok: true };
  if (!Number.isSafeInteger(input.capTokens) || input.capTokens < 0) throw new Error('capTokens must be a whole number of tokens, or null for no ceiling');
  const remaining = Math.max(0, input.capTokens - input.usedTokens);
  if (input.usedTokens + input.requestedTokens <= input.capTokens) return { ok: true, remainingTokens: remaining };
  const who = input.canRaise ? 'Raise it at ' : 'Ask an owner to raise it at ';
  return {
    ok: false,
    remainingTokens: remaining,
    refusal:
      `Monthly token ceiling reached: ${grouped(input.usedTokens)} of ${grouped(input.capTokens)} tokens used this month, ` +
      `this render needs ${grouped(input.requestedTokens)} and ${grouped(remaining)} remain. ${who}${TOKEN_CEILING_SETTINGS_PATH}.`,
  };
}
