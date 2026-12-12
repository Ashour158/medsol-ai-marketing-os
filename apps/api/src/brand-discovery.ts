// Blueprint: WF02 — in-house business discovery and brand-specific onboarding. Pure, no I/O.
/**
 * Everything here is tenant-declared: nothing is fetched, licensed or inferred
 * from the web, so the register's "license data sources" decision is not a
 * dependency of this surface. An unanswered question stays a question. It never
 * becomes a default, a guess, or a filled-in brand fact, and it blocks the step
 * that waits on it.
 *
 * The output is a plan, not a state change: no brand rule is approved here and
 * no campaign starts. Brand rules still need an independent human approval on
 * the existing BrandMasterRevision owner, and the plan says so.
 */
import {createHash} from 'node:crypto';
import {ATTRIBUTION_RULES,type AttributionRule} from './attribution-model.js';

export const SOURCE_AUTHORITY = 'TENANT_DECLARED' as const;
export const DISCOVERY_SCHEMA = 'medsol.brand-discovery.v1';

export interface DiscoveryField { id: string; prompt: string; required: boolean; max: number }
export interface DiscoverySection { id: string; title: string; why: string; fields: readonly DiscoveryField[] }

/** Every section a brand-specific onboarding needs. Bounded prompts, no external lookup. */
export const DISCOVERY_SECTIONS: readonly DiscoverySection[] = [
  {
    id: 'IDENTITY', title: 'Who the business is', why: 'Legal identity, trading name and locations anchor every later claim.',
    fields: [
      { id: 'legalName', prompt: 'Registered business name', required: true, max: 160 },
      { id: 'tradingName', prompt: 'Name customers see', required: false, max: 160 },
      { id: 'locations', prompt: 'Countries and cities you operate from', required: false, max: 300 },
      { id: 'foundedYear', prompt: 'Year the business started trading', required: false, max: 4 },
    ],
  },
  {
    id: 'OFFER', title: 'What you sell', why: 'The offer and its proof points decide what a campaign may promise.',
    fields: [
      { id: 'productsServices', prompt: 'Products or services you sell', required: true, max: 600 },
      { id: 'priceBand', prompt: 'Typical price band per sale', required: false, max: 200 },
      { id: 'differentiators', prompt: 'Why a customer chooses you over the alternative', required: true, max: 600 },
      { id: 'proofPoints', prompt: 'Evidence you can show: certifications, data, references', required: false, max: 600 },
    ],
  },
  {
    id: 'AUDIENCE', title: 'Who buys', why: 'Audience and need decide the message and the channel.',
    fields: [
      { id: 'primaryAudience', prompt: 'Primary audience in your own words', required: true, max: 400 },
      { id: 'audienceNeeds', prompt: 'The problem they are trying to solve', required: true, max: 400 },
      { id: 'buyingProcess', prompt: 'How a sale is decided and who signs', required: false, max: 400 },
    ],
  },
  {
    id: 'MARKET', title: 'Where you sell', why: 'Territories and languages decide localization and regulatory scope.',
    fields: [
      { id: 'countries', prompt: 'Countries you sell in (ISO codes)', required: true, max: 200 },
      { id: 'languages', prompt: 'Languages you publish in (ISO codes)', required: true, max: 200 },
      { id: 'seasonality', prompt: 'Seasonal peaks or tender windows', required: false, max: 300 },
    ],
  },
  {
    id: 'COMPETITORS', title: 'Who else they consider', why: 'Named alternatives decide the differentiation step.',
    fields: [
      { id: 'namedCompetitors', prompt: 'Alternatives a buyer compares you with', required: false, max: 400 },
      { id: 'competitorClaims', prompt: 'Claims those alternatives make', required: false, max: 400 },
      { id: 'winLossReasons', prompt: 'Why you win or lose a deal', required: false, max: 400 },
    ],
  },
  {
    id: 'BRAND', title: 'How the brand sounds and looks', why: 'Voice and approved examples decide what copy is on-brand.',
    fields: [
      { id: 'brandVoice', prompt: 'How the brand should sound, in three to five words', required: false, max: 300 },
      { id: 'brandPersonality', prompt: 'What the brand is not', required: false, max: 300 },
      { id: 'visualAssets', prompt: 'Approved logos, colours and imagery references', required: false, max: 400 },
      { id: 'approvedExamples', prompt: 'Examples of work you would sign again', required: false, max: 400 },
    ],
  },
  {
    id: 'COMPLIANCE', title: 'What you may not say', why: 'Regimes and prohibited claims decide the claims review gate.',
    fields: [
      { id: 'regulatoryRegimes', prompt: 'Regulatory regimes that apply (codes, comma separated)', required: true, max: 300 },
      { id: 'prohibitedClaims', prompt: 'Claims the business refuses to make', required: false, max: 400 },
      { id: 'requiredDisclaimers', prompt: 'Disclaimers that must accompany claims', required: false, max: 400 },
      { id: 'approvalOwner', prompt: 'The person accountable for regulated claims', required: true, max: 160 },
    ],
  },
  {
    id: 'CHANNELS', title: 'Where you reach people', why: 'Channels decide the measurement and publishing steps.',
    fields: [
      { id: 'ownedChannels', prompt: 'Channels you already own', required: false, max: 300 },
      { id: 'paidChannels', prompt: 'Paid channels you intend to use', required: false, max: 300 },
      { id: 'salesChannels', prompt: 'How the sale completes', required: false, max: 300 },
    ],
  },
  {
    id: 'GOALS', title: 'What success means', why: 'An objective without a metric cannot be reviewed later.',
    fields: [
      { id: 'primaryObjective', prompt: 'The one outcome this year must produce', required: true, max: 400 },
      { id: 'targetMetric', prompt: 'The number that says it happened', required: true, max: 200 },
      { id: 'targetValue', prompt: 'Target value and period', required: false, max: 120 },
      { id: 'targetDate', prompt: 'Date the target is judged on', required: false, max: 40 },
    ],
  },
  {
    id: 'BUDGET', title: 'What it may cost', why: 'Budget and owner decide who approves spend.',
    fields: [
      { id: 'annualBudget', prompt: 'Annual marketing budget', required: false, max: 60 },
      { id: 'budgetCurrency', prompt: 'Budget currency (ISO code)', required: false, max: 3 },
      { id: 'budgetOwner', prompt: 'The person who approves spend', required: false, max: 160 },
    ],
  },
  {
    id: 'MEASUREMENT', title: 'How results are counted', why: 'A conversion definition and an attribution rule decide what any later number means.',
    fields: [
      { id: 'crmSystem', prompt: 'The system that holds your customer records', required: false, max: 160 },
      { id: 'conversionDefinition', prompt: 'What counts as a conversion, exactly', required: true, max: 400 },
      { id: 'attributionRule', prompt: 'Attribution rule: FIRST_TOUCH, LAST_TOUCH or LINEAR', required: false, max: 40 },
    ],
  },
  {
    id: 'OPERATIONS', title: 'Who does the work', why: 'Named approvers decide whether maker and checker can be different people.',
    fields: [
      { id: 'approvers', prompt: 'People who approve published work', required: true, max: 400 },
      { id: 'publishingCadence', prompt: 'How often you publish', required: false, max: 160 },
      { id: 'escalationContact', prompt: 'Who to reach in a crisis', required: false, max: 200 },
      { id: 'existingContent', prompt: 'Content that already exists and must be reused', required: false, max: 400 },
    ],
  },
];

export type DiscoveryAnswers = Record<string, Record<string, string>>;

const fieldIndex = new Map<string, { section: DiscoverySection; field: DiscoveryField }>();
for (const section of DISCOVERY_SECTIONS) for (const field of section.fields) fieldIndex.set(field.id, { section, field });

function text(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string') throw Error(name + ' must be text');
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max || /[\u0000-\u001f\u007f-\u009f]/u.test(trimmed)) throw Error('Invalid ' + name);
  return trimmed;
}

/** Strict parse: unknown sections and fields are refused, empty answers are unanswered, never blank facts. */
export function parseDiscovery(raw: unknown): DiscoveryAnswers {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Discovery answers must be an object');
  const out: DiscoveryAnswers = {};
  for (const [sectionId, answers] of Object.entries(raw as Record<string, unknown>)) {
    const section = DISCOVERY_SECTIONS.find(s => s.id === sectionId);
    if (!section) throw Error('Unknown discovery section: ' + sectionId);
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw Error(sectionId + ' must be an object of answers');
    const parsed: Record<string, string> = {};
    for (const [fieldId, value] of Object.entries(answers as Record<string, unknown>)) {
      const known = section.fields.find(f => f.id === fieldId);
      if (!known) throw Error('Unknown field ' + fieldId + ' in ' + sectionId);
      parsed[fieldId] = text(value, sectionId + '.' + fieldId, known.max);
    }
    out[sectionId] = parsed;
  }
  return out;
}

export interface SectionCoverage {
  id: string; title: string; answered: number; requiredTotal: number;
  status: 'COMPLETE' | 'PARTIAL' | 'EMPTY'; missingRequired: string[];
}

export interface Coverage {
  sections: SectionCoverage[];
  requiredAnswered: number; requiredTotal: number; percent: number;
  complete: boolean; answeredOptional: number;
}

export function discoveryCoverage(answers: DiscoveryAnswers): Coverage {
  const sections: SectionCoverage[] = DISCOVERY_SECTIONS.map(section => {
    const given = answers[section.id] ?? {};
    const required = section.fields.filter(f => f.required);
    const answeredRequired = required.filter(f => given[f.id] !== undefined);
    const answered = section.fields.filter(f => given[f.id] !== undefined).length;
    return {
      id: section.id, title: section.title, answered, requiredTotal: required.length,
      status: answeredRequired.length === required.length ? 'COMPLETE' : answered ? 'PARTIAL' : 'EMPTY',
      missingRequired: required.filter(f => given[f.id] === undefined).map(f => f.id),
    };
  });
  const requiredTotal = sections.reduce((n, s) => n + s.requiredTotal, 0);
  const requiredAnswered = requiredTotal - sections.reduce((n, s) => n + s.missingRequired.length, 0);
  const answeredOptional = sections.reduce((n, s) => n + s.answered, 0) - requiredAnswered;
  return {
    sections, requiredAnswered, requiredTotal, answeredOptional,
    percent: requiredTotal ? Math.round((requiredAnswered / requiredTotal) * 100) : 100,
    complete: requiredAnswered === requiredTotal,
  };
}

export interface DiscoveryQuestion {
  section: string; sectionTitle: string; field: string; prompt: string;
  required: boolean; blocks: string;
}

/** Unanswered prompts become questions. The step that waits on each one is named. */
export function discoveryQuestions(answers: DiscoveryAnswers): DiscoveryQuestion[] {
  const out: DiscoveryQuestion[] = [];
  for (const section of DISCOVERY_SECTIONS) {
    const given = answers[section.id] ?? {};
    for (const field of section.fields) {
      if (given[field.id] !== undefined) continue;
      out.push({
        section: section.id, sectionTitle: section.title, field: field.id, prompt: field.prompt,
        required: field.required, blocks: BLOCKING_STEP[field.id] ?? 'REVIEW_DECLARED_FACTS',
      });
    }
  }
  return out;
}

const BLOCKING_STEP: Record<string, string> = {
  brandVoice: 'BRAND_VOICE', proofPoints: 'COLLECT_PROOF', conversionDefinition: 'CONVERSION_DEFINITION',
  attributionRule: 'RECORD_ATTRIBUTION_RULE', regulatoryRegimes: 'CLAIMS_REVIEW', approvalOwner: 'CLAIMS_REVIEW',
  approvers: 'SEGREGATE_APPROVERS', languages: 'LOCALIZATION', namedCompetitors: 'DIFFERENTIATION',
};

/** Stable digest of the declared answers, so an approval binds to the exact discovery it reviewed. */
export function discoveryDigest(answers: DiscoveryAnswers): string {
  const canonical = DISCOVERY_SECTIONS.map(section => [
    section.id,
    section.fields.filter(f => answers[section.id]?.[f.id] !== undefined)
      .map(f => [f.id, answers[section.id]![f.id]]),
  ]);
  return 'sha256:' + createHash('sha256').update(JSON.stringify([DISCOVERY_SCHEMA, canonical])).digest('hex');
}

export type StepStatus = 'READY' | 'BLOCKED';
export interface OnboardingStep {
  id: string; title: string; reason: string; owner: string;
  gate: 'HUMAN_APPROVAL' | 'NONE'; status: StepStatus; evidence: string[];
  /** This surface never names or waits on an external data source. */
  externalDependency: null;
}

export interface OnboardingPlan {
  sourceAuthority: typeof SOURCE_AUTHORITY;
  webRetrieval: false;
  externalDataSources: readonly string[];
  licenceRequired: false;
  verified: false;
  digest: string;
  coverage: Coverage;
  questions: DiscoveryQuestion[];
  steps: OnboardingStep[];
  blockers: string[];
  readiness: 'BLOCKED' | 'READY_FOR_BRAND_REVIEW';
  nextAction: string;
}

export interface PlanInput {
  answers: DiscoveryAnswers;
  brandApproved: boolean;
  proposedBy: string | null;
  approvedBy: string | null;
  now?: Date;
}

const tokens = (value: string | undefined) => (value ?? '').split(',').map(t => t.trim()).filter(Boolean);
const upper = (value: string | undefined) => tokens(value).map(t => t.toUpperCase());
const PAID = new Set(['PAID_SOCIAL', 'SEARCH', 'ADS', 'PAID_SEARCH', 'DISPLAY', 'PROGRAMMATIC']);

/** Derive the brand-specific onboarding plan from declared answers and the brand approval state. */
export function brandOnboardingPlan(input: PlanInput): OnboardingPlan {
  const answers = parseDiscovery(input.answers);
  const coverage = discoveryCoverage(answers);
  const questions = discoveryQuestions(answers);
  const has = (field: string) => {
    const entry = fieldIndex.get(field);
    if (!entry) throw Error('Unknown discovery field: ' + field);
    return answers[entry.section.id]?.[field] !== undefined;
  };
  const value = (field: string) => {
    const entry = fieldIndex.get(field)!;
    return answers[entry.section.id]?.[field];
  };
  const steps: OnboardingStep[] = [];
  const push = (step: OnboardingStep) => steps.push(step);

  push({
    id: 'REVIEW_DECLARED_FACTS', title: 'Review the declared business facts',
    reason: 'A person who did not type these answers confirms they match the business before any brand rule uses them.',
    owner: 'TENANT_ADMIN', gate: 'HUMAN_APPROVAL',
    status: coverage.complete ? 'READY' : 'BLOCKED',
    evidence: ['discovery:' + DISCOVERY_SCHEMA, 'digest:' + discoveryDigest(answers)],
    externalDependency: null,
  });

  const regimes = upper(value('regulatoryRegimes'));
  push({
    id: 'CLAIMS_REVIEW', title: 'Claims review for the declared regimes',
    reason: regimes.length
      ? 'The declared regimes (' + regimes.join(', ') + ') put a claims reviewer between draft copy and publication.'
      : 'No regulatory regime was declared, so claims review runs as the platform floor rather than a regime-specific rule.',
    owner: 'CLAIMS_REVIEW', gate: 'HUMAN_APPROVAL',
    status: has('regulatoryRegimes') && has('approvalOwner') ? 'READY' : 'BLOCKED',
    evidence: ['discovery:COMPLIANCE'],
    externalDependency: null,
  });

  push({
    id: 'BRAND_VOICE', title: 'Agree the brand voice',
    reason: has('brandVoice') ? 'A declared voice becomes the approved brand voice revision a reviewer signs.'
      : 'No voice was declared, so copy cannot be judged on-brand yet.',
    owner: 'BRAND_OWNER', gate: 'HUMAN_APPROVAL',
    status: has('brandVoice') ? 'READY' : 'BLOCKED',
    evidence: ['discovery:BRAND.brandVoice'], externalDependency: null,
  });

  push({
    id: 'COLLECT_PROOF', title: 'Collect proof for the differentiators',
    reason: has('proofPoints') ? 'Declared proof points are what a claim may cite.'
      : 'The differentiators are declared but no evidence is, so any claim built on them would be unsupported.',
    owner: 'BRAND_OWNER', gate: 'NONE',
    status: has('proofPoints') ? 'READY' : 'BLOCKED',
    evidence: ['discovery:OFFER'], externalDependency: null,
  });

  if (tokens(value('namedCompetitors')).length) {
    push({
      id: 'DIFFERENTIATION', title: 'Test the differentiation against named alternatives',
      reason: 'Named competitors are declared, so the differentiators are checked against what those alternatives claim.',
      owner: 'MKT-STR-001', gate: 'NONE', status: 'READY',
      evidence: ['discovery:COMPETITORS'], externalDependency: null,
    });
  }

  if (tokens(value('languages')).length > 1) {
    push({
      id: 'LOCALIZATION', title: 'Build the localization glossary',
      reason: 'More than one publishing language is declared, so terms and disclaimers need a per-language source.',
      owner: 'CREATIVE', gate: 'NONE', status: 'READY',
      evidence: ['discovery:MARKET.languages'], externalDependency: null,
    });
  }

  const paid = upper(value('paidChannels')).filter(c => PAID.has(c));
  if (paid.length) {
    const declared = value('attributionRule')?.toUpperCase();
    const rule = declared && (ATTRIBUTION_RULES as readonly string[]).includes(declared as AttributionRule)
      ? declared as AttributionRule : null;
    push({
      id: 'RECORD_ATTRIBUTION_RULE', title: 'Record what the paid numbers will mean',
      reason: rule
        ? 'Paid channels are declared with the ' + rule + ' rule. That rule splits recorded conversions across touches, so the result is a credit allocation and not an attributed conversion.'
        : 'Paid channels are declared with no attribution rule, so any later lead count would be read as attribution without one.',
      owner: 'MKT-CMO-001', gate: 'HUMAN_APPROVAL',
      status: rule ? 'READY' : 'BLOCKED',
      evidence: ['discovery:CHANNELS.paidChannels', 'discovery:MEASUREMENT.attributionRule'],
      externalDependency: null,
    });
  }

  push({
    id: 'CONVERSION_DEFINITION', title: 'Fix the conversion definition',
    reason: has('conversionDefinition')
      ? 'A conversion is declared, so a later count has something exact to count.'
      : 'No conversion is defined, so no conversion can be counted or credited.',
    owner: 'MKT-ANALYTICS', gate: 'HUMAN_APPROVAL',
    status: has('conversionDefinition') ? 'READY' : 'BLOCKED',
    evidence: ['discovery:MEASUREMENT'], externalDependency: null,
  });

  const approvers = tokens(value('approvers'));
  push({
    id: 'SEGREGATE_APPROVERS', title: 'Separate the author from the approver',
    reason: approvers.length >= 2
      ? 'Two or more approvers are declared, so the person who drafts brand work never approves it.'
      : 'Fewer than two approvers are declared, so maker and checker cannot be different people yet.',
    owner: 'TENANT_ADMIN', gate: 'HUMAN_APPROVAL',
    status: approvers.length >= 2 ? 'READY' : 'BLOCKED',
    evidence: ['discovery:OPERATIONS.approvers'], externalDependency: null,
  });

  const selfApproved = input.brandApproved && !!input.approvedBy && input.approvedBy === input.proposedBy;
  push({
    id: 'BRAND_MASTER_APPROVAL', title: 'Approve the brand rules',
    reason: selfApproved
      ? 'The proposer is also the approver, so this brand revision cannot be approved by its author.'
      : input.brandApproved ? 'An independent approver has signed the brand rules.'
        : 'The brand rules have no independent approval yet.',
    owner: 'BRAND_OWNER', gate: 'HUMAN_APPROVAL',
    status: input.brandApproved && !selfApproved ? 'READY' : 'BLOCKED',
    evidence: ['brandMasterRevision'], externalDependency: null,
  });

  push({
    id: 'FIRST_BRIEF', title: 'Open the first campaign brief',
    reason: 'A brief starts from the approved brand rules and the declared objective; it does not restate them as new facts.',
    owner: 'MKT-STR-001', gate: 'NONE', status: 'READY',
    evidence: ['discovery:GOALS'], externalDependency: null,
  });

  const blockers = [
    ...questions.filter(q => q.required).map(q => 'Missing required answer: ' + q.prompt + ' (' + q.section + '.' + q.field + ')'),
    ...steps.filter(s => s.status === 'BLOCKED').map(s => s.title + ': ' + s.reason),
  ];
  const readiness = blockers.length ? 'BLOCKED' : 'READY_FOR_BRAND_REVIEW';
  const nextAction = readiness === 'BLOCKED'
    ? (steps.find(s => s.status === 'BLOCKED')?.title ?? 'Answer the outstanding discovery questions')
    : 'Submit the discovery and brand rules for independent review';
  return {
    sourceAuthority: SOURCE_AUTHORITY, webRetrieval: false, externalDataSources: [], licenceRequired: false,
    verified: false, digest: discoveryDigest(answers), coverage, questions, steps, blockers, readiness, nextAction,
  };
}
