// Blueprint: WF11/E21 — the attribution model. Pure, no I/O.
/**
 * One question decides every number here: is it something we counted, or
 * something we are crediting? A lead count and an attributed conversion are
 * different numbers, so every figure carries `numberKind` and no figure exists
 * without one. The claim a figure may support is derived from its kind, never
 * supplied by the caller, so a stored or hand-built object cannot relabel a
 * correlation as attribution.
 *
 * A rule that splits credit (first touch, last touch, linear) redistributes
 * conversions that are already recorded; it does not establish that a touch
 * caused one. Those figures are CREDIT_ALLOCATION in micro-credits and are
 * never counts. Only a controlled design (randomised assignment or a held-out
 * control) produces CAUSAL_LIFT or ATTRIBUTED_CONVERSION, and even then the
 * claim is bounded by that design's population, channel and window.
 */
export const ATTRIBUTION_RULES = ['FIRST_TOUCH', 'LAST_TOUCH', 'LINEAR'] as const;
export type AttributionRule = (typeof ATTRIBUTION_RULES)[number];

export const NUMBER_KINDS = [
  'LEAD_COUNT',
  'CONVERSION_COUNT',
  'CREDIT_ALLOCATION',
  'CAUSAL_LIFT',
  'ATTRIBUTED_CONVERSION',
  'REPORTED_REVENUE',
] as const;
export type NumberKind = (typeof NUMBER_KINDS)[number];

export type Metric = 'LEADS' | 'CONVERSIONS' | 'REVENUE' | 'LIFT';
export type Claim = 'OBSERVED' | 'REPORTED' | 'ALLOCATION' | 'CAUSAL';
export type Scale = 'COUNT' | 'MICRO_CREDIT' | 'MICRO_CONVERSION' | 'BASIS_POINTS' | 'MICROS';
export type RevenueBasis = 'CONNECTOR_VERIFIED' | 'REPORTED';

/** What each kind means, for API responses and screens. Never guess from the number. */
export const KIND_MEANING: Record<NumberKind, string> = {
  LEAD_COUNT: 'A count of distinct leads we hold records for. Observed, not attributed.',
  CONVERSION_COUNT: 'A count of recorded conversions that carry a verified join to a touch. Observed, not attributed.',
  CREDIT_ALLOCATION: 'A share of recorded conversions assigned to a touch by a rule. Fractional; never a count.',
  CAUSAL_LIFT: 'A difference between an exposed group and a control group under a controlled design.',
  ATTRIBUTED_CONVERSION: 'Conversions credited to a touch by a controlled design whose lift interval is above zero.',
  REPORTED_REVENUE: 'Revenue as supplied by a connector or a report. Verified only when the connector is the source of record.',
};

const METRIC_KINDS: Record<Metric, readonly NumberKind[]> = {
  LEADS: ['LEAD_COUNT'],
  CONVERSIONS: ['CONVERSION_COUNT', 'CREDIT_ALLOCATION', 'ATTRIBUTED_CONVERSION'],
  REVENUE: ['REPORTED_REVENUE'],
  LIFT: ['CAUSAL_LIFT'],
};

const SCALE: Record<NumberKind, Scale> = {
  LEAD_COUNT: 'COUNT',
  CONVERSION_COUNT: 'COUNT',
  CREDIT_ALLOCATION: 'MICRO_CREDIT',
  CAUSAL_LIFT: 'BASIS_POINTS',
  ATTRIBUTED_CONVERSION: 'MICRO_CONVERSION',
  REPORTED_REVENUE: 'MICROS',
};

const KIND_CLAIM: Record<NumberKind, Claim> = {
  LEAD_COUNT: 'OBSERVED',
  CONVERSION_COUNT: 'OBSERVED',
  CREDIT_ALLOCATION: 'ALLOCATION',
  CAUSAL_LIFT: 'CAUSAL',
  ATTRIBUTED_CONVERSION: 'CAUSAL',
  REPORTED_REVENUE: 'REPORTED',
};

/** One conversion is 1_000_000 micro-credits, so a split sums exactly. */
export const MICRO = 1_000_000n;
export const MIN_POPULATION = 30;
export const MIN_CONVERSIONS = 5;

/** Statements this model refuses to make, whatever the numbers look like. */
export const CANNOT_CLAIM: readonly string[] = [
  'That a touch caused a lead or a sale. A lead count and a rule-based credit split are association, not causation.',
  'A verified revenue figure. Revenue is verified only when the connector or ledger is the source of record; otherwise it stays reported.',
  'A conversion count from a credit allocation. Allocation shares sum to one per recorded conversion; they are never a count of conversions.',
  'Identity across devices, people, households or offline channels that carry no join key on the conversion record.',
  'Anything outside the design population, channel and window. A lift measured in one channel or window does not transfer to another.',
  'The counterfactual. Nothing here observes what would have happened without the touch.',
  'A total across currencies. Figures stay in their own currency and are never summed or converted.',
  'Incremental profit or ROI. Cost and revenue are reported evidence, not a validated return.',
];

export interface CausalDesign {
  kind: 'RANDOMIZED' | 'HOLDOUT';
  designRef: string;
  exposedPopulation: number;
  controlPopulation: number;
  exposedConversions: number;
  controlConversions: number;
  intervalLowBasisPoints: number;
  intervalHighBasisPoints: number;
}

export interface FigureInput {
  metric: Metric;
  numberKind: NumberKind;
  /** Integer string in the kind's scale: counts, micro-credits, micro-conversions, basis points or micro currency units. */
  value: string;
  /** What the number is about, e.g. CAMPAIGN:cmp-1, TOUCH:linkedin-paid, PORTFOLIO. */
  subject: string;
  evidence: readonly string[];
  currency?: string | null;
  revenueBasis?: RevenueBasis | null;
  modelId?: AttributionRule | null;
  windowDays?: number | null;
  design?: CausalDesign | null;
}

export interface Figure {
  readonly metric: Metric;
  readonly numberKind: NumberKind;
  readonly claim: Claim;
  readonly scale: Scale;
  readonly value: string;
  readonly subject: string;
  readonly fractional: boolean;
  readonly currency: string | null;
  readonly revenueBasis: RevenueBasis | null;
  readonly modelId: AttributionRule | null;
  readonly windowDays: number | null;
  readonly design: CausalDesign | null;
  readonly supportsAttribution: boolean;
  readonly evidence: string[];
  readonly cannotClaim: string[];
}

const INTEGER = /^(0|[1-9][0-9]*)$/;
function integerString(value: unknown, name: string): string {
  if (typeof value !== 'string' || !INTEGER.test(value)) throw Error(name + ' must be a nonnegative integer string');
  return value;
}
function boundedText(value: unknown, name: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f-\u009f]/u.test(value))
    throw Error('Invalid ' + name);
  return value.trim();
}
function count(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw Error(name + ' must be a nonnegative whole number');
  return value;
}

function checkedDesign(design: CausalDesign): CausalDesign {
  if (!design || typeof design !== 'object') throw Error('A causal figure needs a controlled design');
  if (design.kind !== 'RANDOMIZED' && design.kind !== 'HOLDOUT')
    throw Error('A controlled design is randomised assignment or a held-out control');
  const out: CausalDesign = {
    kind: design.kind,
    designRef: boundedText(design.designRef, 'design reference', 300),
    exposedPopulation: count(design.exposedPopulation, 'exposed population'),
    controlPopulation: count(design.controlPopulation, 'control population'),
    exposedConversions: count(design.exposedConversions, 'exposed conversions'),
    controlConversions: count(design.controlConversions, 'control conversions'),
    intervalLowBasisPoints: count(design.intervalLowBasisPoints, 'interval low'),
    intervalHighBasisPoints: count(design.intervalHighBasisPoints, 'interval high'),
  };
  if (!out.exposedPopulation || !out.controlPopulation) throw Error('Both arms of a controlled design need a population');
  if (out.exposedConversions > out.exposedPopulation || out.controlConversions > out.controlPopulation)
    throw Error('Conversions cannot exceed the arm population');
  if (out.intervalLowBasisPoints > out.intervalHighBasisPoints) throw Error('Interval bounds are inverted');
  return out;
}

/** Build a figure. The claim is derived here and cannot be passed in. */
export function figure(input: FigureInput): Figure {
  if (!input || typeof input !== 'object') throw Error('Figure input required');
  const { metric, numberKind } = input;
  const allowed = METRIC_KINDS[metric];
  if (!allowed) throw Error('Unknown metric');
  if (!(NUMBER_KINDS as readonly string[]).includes(numberKind)) throw Error('Unknown number kind');
  if (!allowed.includes(numberKind)) throw Error(numberKind + ' cannot carry the metric ' + metric);
  const value = integerString(input.value, 'figure value');
  const subject = boundedText(input.subject, 'figure subject', 200);
  const evidence = (input.evidence ?? []).map(e => boundedText(e, 'evidence reference', 500));
  if (!evidence.length) throw Error('Every figure needs at least one evidence reference');
  const currency = input.currency ?? null;
  const revenueBasis = input.revenueBasis ?? null;
  const modelId = input.modelId ?? null;
  const windowDays = input.windowDays ?? null;
  const design = input.design ?? null;
  if (windowDays !== null && (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 365))
    throw Error('Window must be 1-365 days');
  if (modelId !== null && !(ATTRIBUTION_RULES as readonly string[]).includes(modelId))
    throw Error('Unknown attribution rule');
  const money = numberKind === 'REPORTED_REVENUE';
  if (money) {
    if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw Error('Reported revenue needs its ISO 4217 currency');
    if (revenueBasis !== 'CONNECTOR_VERIFIED' && revenueBasis !== 'REPORTED')
      throw Error('Reported revenue must say whether the connector verified it');
  } else if (currency !== null || revenueBasis !== null) {
    throw Error('Only reported revenue carries a currency or a revenue basis');
  }
  if (numberKind === 'LEAD_COUNT' || numberKind === 'CONVERSION_COUNT') {
    if (modelId !== null || design !== null) throw Error('An observed count has no attribution rule and no design');
  }
  if (numberKind === 'CREDIT_ALLOCATION') {
    if (modelId === null || windowDays === null) throw Error('A credit allocation needs its rule and its window');
  }
  const causal = numberKind === 'CAUSAL_LIFT' || numberKind === 'ATTRIBUTED_CONVERSION';
  const checked = design ? checkedDesign(design) : null;
  if (causal && !checked) throw Error('A causal figure needs a controlled design; correlation alone is a count or an allocation');
  if (numberKind === 'ATTRIBUTED_CONVERSION') {
    if (checked!.intervalLowBasisPoints === 0)
      throw Error('An attributed conversion needs a lift interval above zero; report CAUSAL_LIFT with supportsAttribution false instead');
    if (modelId !== null) throw Error('A controlled design replaces a credit rule, it does not combine with one');
    if (windowDays === null) throw Error('An attributed conversion needs the window it was measured over');
  }
  if (numberKind === 'CAUSAL_LIFT' && modelId !== null) throw Error('A controlled design replaces a credit rule, it does not combine with one');
  const claim: Claim = money
    ? revenueBasis === 'CONNECTOR_VERIFIED' ? 'OBSERVED' : 'REPORTED'
    : KIND_CLAIM[numberKind];
  const cannotClaim = [...CANNOT_CLAIM];
  if (money && revenueBasis === 'REPORTED') cannotClaim.unshift('That this revenue was verified. It is a reported figure, not a connector or ledger record.');
  return {
    metric, numberKind, claim, scale: SCALE[numberKind], value, subject,
    fractional: SCALE[numberKind] !== 'COUNT',
    currency, revenueBasis, modelId, windowDays, design: checked,
    supportsAttribution: causal && checked!.intervalLowBasisPoints > 0,
    evidence, cannotClaim,
  };
}

/** Revalidate a figure that came back from storage or a request body. A stored claim is never trusted. */
export function parseFigure(raw: unknown): Figure {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Figure object required');
  const r = raw as Record<string, unknown>;
  const rebuilt = figure({
    metric: r.metric as Metric,
    numberKind: r.numberKind as NumberKind,
    value: r.value as string,
    subject: r.subject as string,
    evidence: Array.isArray(r.evidence) ? r.evidence as string[] : [],
    currency: (r.currency ?? null) as string | null,
    revenueBasis: (r.revenueBasis ?? null) as RevenueBasis | null,
    modelId: (r.modelId ?? null) as AttributionRule | null,
    windowDays: (r.windowDays ?? null) as number | null,
    design: (r.design ?? null) as CausalDesign | null,
  });
  if (r.claim !== undefined && r.claim !== rebuilt.claim)
    throw Error('A figure may not carry its own claim; it follows from its number kind');
  if (r.scale !== undefined && r.scale !== rebuilt.scale) throw Error('A figure may not carry its own scale');
  if (r.supportsAttribution !== undefined && r.supportsAttribution !== rebuilt.supportsAttribution)
    throw Error('A figure may not assert attribution support');
  return rebuilt;
}

export interface Touch { touchId: string; at: string; joinKey?: string | null }
export interface Conversion { id: string; touches: readonly Touch[] }

export interface AllocationResult {
  rule: AttributionRule;
  windowDays: number;
  /** Conversions with at least one verified join inside the window. */
  observed: Figure;
  /** Micro-credits per touch. Each conversion distributes exactly one MICRO. */
  allocations: Figure[];
  /** Conversions with no verified join. Excluded from every allocation, never guessed at. */
  unjoined: number;
  /** Sum of all credits, which equals attributed conversions x MICRO. */
  allocatedMicroCredits: string;
}

/** Split recorded conversions across their touches. Only verified joins are allocated. */
export function attributeConversions(input: {
  conversions: readonly Conversion[]; rule: AttributionRule; windowDays: number; evidence: readonly string[];
}): AllocationResult {
  if (!input || !Array.isArray(input.conversions)) throw Error('Conversion list required');
  const conversions = input.conversions as readonly Conversion[];
  if (!(ATTRIBUTION_RULES as readonly string[]).includes(input.rule)) throw Error('Unknown attribution rule');
  if (!Number.isInteger(input.windowDays) || input.windowDays < 1 || input.windowDays > 365)
    throw Error('Window must be 1-365 days');
  const evidence = input.evidence.map(e => boundedText(e, 'evidence reference', 500));
  if (!evidence.length) throw Error('Every figure needs at least one evidence reference');
  const seen = new Set<string>();
  const credits = new Map<string, bigint>();
  let attributed = 0, unjoined = 0;
  for (const conversion of conversions) {
    const id = boundedText(conversion.id, 'conversion id', 200);
    if (seen.has(id)) throw Error('Duplicate conversion id: ' + id);
    seen.add(id);
    const joined = conversion.touches
      .map(t => ({ touchId: boundedText(t.touchId, 'touch id', 200), at: Date.parse(t.at), join: typeof t.joinKey === 'string' && t.joinKey.trim() !== '' }))
      .filter(t => t.join);
    if (!joined.length) { unjoined++; continue; }
    if (joined.some(t => !Number.isFinite(t.at))) throw Error('Touch time must be an ISO timestamp');
    joined.sort((a, b) => a.at - b.at || a.touchId.localeCompare(b.touchId));
    const last = joined[joined.length - 1]!.at;
    const from = last - input.windowDays * 86_400_000;
    const inWindow = joined.filter(t => t.at >= from);
    const shares = new Map<string, bigint>();
    if (input.rule === 'FIRST_TOUCH') shares.set(inWindow[0]!.touchId, MICRO);
    else if (input.rule === 'LAST_TOUCH') shares.set(inWindow[inWindow.length - 1]!.touchId, MICRO);
    else {
      const base = MICRO / BigInt(inWindow.length), remainder = Number(MICRO - base * BigInt(inWindow.length));
      inWindow.forEach((t, index) => shares.set(t.touchId, base + (index < remainder ? 1n : 0n)));
    }
    for (const [touchId, micro] of shares) credits.set(touchId, (credits.get(touchId) ?? 0n) + micro);
    attributed++;
  }
  const allocations = [...credits.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([touchId, micro]) => figure({
    metric: 'CONVERSIONS', numberKind: 'CREDIT_ALLOCATION', value: micro.toString(),
    subject: 'TOUCH:' + touchId, modelId: input.rule, windowDays: input.windowDays, evidence,
  }));
  const total = [...credits.values()].reduce((sum, n) => sum + n, 0n);
  if (total !== BigInt(attributed) * MICRO) throw Error('Allocation does not sum to one credit per attributed conversion');
  return {
    rule: input.rule, windowDays: input.windowDays,
    observed: figure({ metric: 'CONVERSIONS', numberKind: 'CONVERSION_COUNT', value: String(attributed), subject: 'PORTFOLIO', evidence }),
    allocations, unjoined, allocatedMicroCredits: total.toString(),
  };
}

export interface LiftInput {
  exposed: { population: number; conversions: number };
  control: { population: number; conversions: number };
  design: { kind: 'RANDOMIZED' | 'HOLDOUT'; designRef: string };
  subject: string;
  windowDays: number;
  evidence: readonly string[];
}

export interface LiftResult {
  lift: Figure;
  absoluteBasisPoints: number;
  relativeBasisPoints: number | null;
  reliable: boolean;
  supportsAttribution: boolean;
  note: string;
}

/** Difference in conversion rates between two arms, with a 95% interval (normal approximation). */
export function measureLift(input: LiftInput): LiftResult {
  const p = (arm: { population: number; conversions: number }, name: string) => {
    const population = count(arm?.population, name + ' population');
    const conversions = count(arm?.conversions, name + ' conversions');
    if (!population) throw Error(name + ' population must be above zero');
    if (conversions > population) throw Error(name + ' conversions cannot exceed its population');
    return { population, conversions, rate: conversions / population };
  };
  const exposed = p(input.exposed, 'exposed'), control = p(input.control, 'control');
  const difference = exposed.rate - control.rate;
  const variance = exposed.rate * (1 - exposed.rate) / exposed.population + control.rate * (1 - control.rate) / control.population;
  const half = 1.96 * Math.sqrt(variance);
  const basis = (rate: number) => Math.round(rate * 10_000);
  const absolute = basis(difference);
  const low = Math.max(0, basis(difference - half));
  const high = Math.max(low, basis(difference + half));
  const reliable = exposed.population >= MIN_POPULATION && control.population >= MIN_POPULATION
    && exposed.conversions >= MIN_CONVERSIONS && control.conversions >= MIN_CONVERSIONS;
  const lift = figure({
    metric: 'LIFT', numberKind: 'CAUSAL_LIFT', value: String(absolute), subject: boundedText(input.subject, 'figure subject', 200),
    windowDays: input.windowDays, evidence: input.evidence,
    design: {
      kind: input.design.kind, designRef: input.design.designRef,
      exposedPopulation: exposed.population, controlPopulation: control.population,
      exposedConversions: exposed.conversions, controlConversions: control.conversions,
      intervalLowBasisPoints: low, intervalHighBasisPoints: high,
    },
  });
  const supportsAttribution = low > 0;
  return {
    lift, absoluteBasisPoints: absolute,
    relativeBasisPoints: control.rate > 0 ? Math.round((difference / control.rate) * 10_000) : null,
    reliable, supportsAttribution,
    note: !supportsAttribution
      ? 'The interval includes zero: no lift is distinguishable from no effect, so nothing here is attributed.'
      : reliable ? 'Lift interval above zero under the stated design.' : 'Interval above zero but the arms are small; the interval is approximate.',
  };
}

export interface TotalLine {
  metric: Metric; numberKind: NumberKind; claim: Claim; scale: Scale;
  currency: string | null; value: string; figureCount: number;
  /** The subjects this line totals. A line never mixes subjects silently. */
  subjects: string[];
}

/** Totals per (metric, kind, currency). Kinds are never added together. */
export function sumFigures(figures: readonly Figure[]): { lines: TotalLine[]; mixedMetrics: Metric[] } {
  if (!Array.isArray(figures)) throw Error('Figure list required');
  const totals = new Map<string, { line: TotalLine; sum: bigint; subjects: Set<string> }>();
  for (const raw of figures) {
    const f = parseFigure(raw);
    const key = [f.metric, f.numberKind, f.currency ?? '-'].join('|');
    const current = totals.get(key);
    if (current) { current.sum += BigInt(f.value); current.line.figureCount++; current.subjects.add(f.subject); }
    else totals.set(key, {
      sum: BigInt(f.value), subjects: new Set([f.subject]),
      line: { metric: f.metric, numberKind: f.numberKind, claim: f.claim, scale: f.scale, currency: f.currency, value: '0', figureCount: 1, subjects: [] },
    });
  }
  const lines = [...totals.values()].map(({ line, sum, subjects }) => ({ ...line, value: sum.toString(), subjects: [...subjects].sort() }))
    .sort((a, b) => a.metric.localeCompare(b.metric) || a.numberKind.localeCompare(b.numberKind) || (a.currency ?? '').localeCompare(b.currency ?? ''));
  const byMetric = new Map<Metric, Set<NumberKind>>();
  for (const line of lines) {
    const kinds = byMetric.get(line.metric) ?? new Set<NumberKind>();
    kinds.add(line.numberKind); byMetric.set(line.metric, kinds);
  }
  const mixedMetrics = [...byMetric.entries()].filter(([, kinds]) => kinds.size > 1).map(([metric]) => metric);
  return { lines, mixedMetrics };
}

export interface AttributionReport {
  status: 'NO_FIGURES' | 'COUNTS_ONLY' | 'ALLOCATION_ONLY' | 'CAUSAL_LIFT_OBSERVED';
  leadCount: string | null;
  conversionCount: string | null;
  allocationMicroCredits: string | null;
  attributedConversionsMicro: string | null;
  lifts: { subject: string; basisPoints: string; interval: [number, number]; supportsAttribution: boolean }[];
  revenue: { currency: string; value: string; claim: Claim }[];
  lines: TotalLine[];
  mixedMetrics: Metric[];
  /** Metrics whose scalar total would have added different subjects together, so it is null. */
  ambiguousTotals: Metric[];
  /** True only when a controlled design puts the lift interval above zero. */
  attributionValidated: boolean;
  /** True only when every revenue figure came from the connector of record. */
  revenueVerified: boolean;
  countsAreNotAttribution: true;
  cannotClaim: string[];
}

/** The number a person reads, with what it is allowed to claim attached. */
export function attributionReport(input: readonly Figure[], options?: { subjectsAreDisjoint?: boolean }): AttributionReport {
  // Revalidate every figure: a report never reads a claim that came from storage.
  const figures = input.map(parseFigure);
  const disjoint = options?.subjectsAreDisjoint === true;
  const { lines, mixedMetrics } = sumFigures(figures);
  const ambiguous = new Set<Metric>();
  // A scalar total exists only when every line totals the same subject. Two different
  // subjects (a campaign total and one of its subsets, or two campaigns of unknown overlap)
  // are never added together here.
  const total = (metric: Metric, kind: NumberKind) => {
    const matching = lines.filter(l => l.metric === metric && l.numberKind === kind);
    if (!matching.length) return null;
    const subjects = new Set(matching.flatMap(l => l.subjects));
    if (subjects.size > 1 && !disjoint) { ambiguous.add(metric); return null; }
    return matching.reduce((sum, l) => sum + BigInt(l.value), 0n).toString();
  };
  const lifts = figures.filter(f => f.numberKind === 'CAUSAL_LIFT').map(f => ({
    subject: f.subject, basisPoints: f.value,
    interval: [f.design!.intervalLowBasisPoints, f.design!.intervalHighBasisPoints] as [number, number],
    supportsAttribution: f.supportsAttribution,
  }));
  const revenue = lines.filter(l => l.metric === 'REVENUE')
    .map(l => ({ currency: l.currency!, value: l.value, claim: l.claim }));
  const attributionValidated = figures.some(f => f.supportsAttribution && (f.numberKind === 'CAUSAL_LIFT' || f.numberKind === 'ATTRIBUTED_CONVERSION'));
  const revenueVerified = revenue.length > 0 && revenue.every(r => r.claim === 'OBSERVED');
  const status: AttributionReport['status'] = !figures.length ? 'NO_FIGURES'
    : attributionValidated ? 'CAUSAL_LIFT_OBSERVED'
      : figures.some(f => f.numberKind === 'CREDIT_ALLOCATION') ? 'ALLOCATION_ONLY'
        : 'COUNTS_ONLY';
  const cannotClaim = [...CANNOT_CLAIM];
  if (revenue.length && !revenueVerified)
    cannotClaim.unshift('Verified revenue: the revenue figures here are reported, not connector-verified.');
  if (figures.some(f => f.numberKind === 'CREDIT_ALLOCATION'))
    cannotClaim.unshift('That an allocation share is a conversion count. Read ' + 'allocationMicroCredits' + ' as credit, not as conversions.');
  return {
    status, leadCount: total('LEADS', 'LEAD_COUNT'), conversionCount: total('CONVERSIONS', 'CONVERSION_COUNT'),
    allocationMicroCredits: total('CONVERSIONS', 'CREDIT_ALLOCATION'),
    attributedConversionsMicro: total('CONVERSIONS', 'ATTRIBUTED_CONVERSION'),
    lifts, revenue, lines, mixedMetrics, ambiguousTotals: [...ambiguous], attributionValidated, revenueVerified,
    countsAreNotAttribution: true, cannotClaim,
  };
}

export interface RevenueRowLike {
  key: string;
  leads: number;
  qualified: number;
  customers: number;
  labels: readonly string[];
}

export interface RowViolation { code: string; field: string; severity: 'ERROR' | 'WARNING'; detail: string }

/** Classify an existing performance row field by field and flag a count wearing an attribution label. */
export function auditRevenueRow(row: RevenueRowLike): { violations: RowViolation[]; classification: { field: string; numberKind: NumberKind }[] } {
  if (!row || typeof row !== 'object') throw Error('Row required');
  const violations: RowViolation[] = [];
  const classification: { field: string; numberKind: NumberKind }[] = [];
  const attributionLabel = row.labels?.find(l => l.startsWith('ATTRIBUTION_')) ?? null;
  for (const field of ['leads', 'qualified', 'customers'] as const) {
    const value = row[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw Error('Invalid ' + field + ' on row ' + String(row.key));
    const integral = Number.isInteger(value);
    classification.push({ field, numberKind: integral ? 'LEAD_COUNT' : 'CREDIT_ALLOCATION' });
    if (!integral) {
      violations.push({
        code: 'FRACTIONAL_COUNT_LABELLED_AS_COUNT', field, severity: 'ERROR',
        detail: 'A credit split produced ' + value + ' ' + field + '. Report it as CREDIT_ALLOCATION in micro-credits, not as a count of ' + field + '.',
      });
    }
    if (attributionLabel && !integral) {
      violations.push({
        code: 'ATTRIBUTION_LABEL_ON_ALLOCATION', field, severity: 'ERROR',
        detail: attributionLabel + ' describes a rule that split recorded conversions; it is an allocation, not attribution.',
      });
    }
    if (attributionLabel && integral) {
      violations.push({
        code: 'ATTRIBUTION_LABEL_ON_COUNT', field, severity: 'WARNING',
        detail: 'A count of ' + field + ' is observed, not attributed, even when a rule chose which touch to show it under.',
      });
    }
  }
  return { violations, classification };
}

export interface LedgerRow { metricKey: string; value: bigint; currency?: string | null; sourceReference: string }

/**
 * Apply the model to the reviewed observation ledger a performance summary already reads.
 * The ledger holds lead counts and reported money; it holds no conversion record, no
 * controlled design and no connector-verified revenue, so the readout can only ever be
 * COUNTS_ONLY. That is the honest answer, and the reason this exists: a lead total from
 * this ledger must never be presented as attributed conversions.
 */
export function ledgerAttributionReadout(campaignId: string, rows: readonly LedgerRow[], limit = 1000):
  AttributionReport & { bounded: boolean; note: string } {
  if (!Array.isArray(rows)) throw Error('Ledger rows required');
  if (rows.length > limit) {
    return {
      ...attributionReport([]), bounded: false,
      note: 'The ledger exceeds the bounded read limit, so no attribution readout is produced. Narrow the window and read again.',
    };
  }
  const evidenceFor = (metricKey: string) => {
    const refs = [...new Set(rows.filter(r => r.metricKey === metricKey).map(r => r.sourceReference))].slice(0, 5);
    return refs.length ? refs : ['ledger:reviewed-observations'];
  };
  const total = (metricKey: string) => rows.filter(r => r.metricKey === metricKey).reduce((sum, r) => sum + r.value, 0n);
  const figures: Figure[] = [];
  // Only the lead total is read as a count. Qualified leads are a subset of it, so reading
  // both as LEAD_COUNT would invite a double count; the existing summary keeps them apart.
  if (rows.some(r => r.metricKey === 'leads')) {
    figures.push(figure({
      metric: 'LEADS', numberKind: 'LEAD_COUNT', value: total('leads').toString(),
      subject: 'CAMPAIGN:' + campaignId, evidence: evidenceFor('leads'),
    }));
  }
  const byCurrency = new Map<string, bigint>();
  for (const row of rows) {
    if (row.metricKey !== 'reported_revenue_micros') continue;
    if (!row.currency || !/^[A-Z]{3}$/.test(row.currency)) continue;
    byCurrency.set(row.currency, (byCurrency.get(row.currency) ?? 0n) + row.value);
  }
  for (const [currency, micros] of [...byCurrency.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    figures.push(figure({
      metric: 'REVENUE', numberKind: 'REPORTED_REVENUE', value: micros.toString(),
      subject: 'CAMPAIGN:' + campaignId, currency, revenueBasis: 'REPORTED', evidence: evidenceFor('reported_revenue_micros'),
    }));
  }
  const report = attributionReport(figures);
  const note = figures.length
    ? 'Reviewed source records only. Lead totals are counts; revenue is reported, not connector-verified; no conversion record or controlled design is present, so nothing here is attributed.'
    : 'The reviewed ledger holds no lead or revenue observation for this campaign, so there is nothing to read.';
  return { ...report, bounded: true, note };
}
