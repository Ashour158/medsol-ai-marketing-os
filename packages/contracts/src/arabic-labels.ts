import type { ApprovalDecision } from './approval.js';
import type { TransitionCampaignCommand } from './commands.js';
import type { RiskLevel } from './index.js';
import type { TabGroup, TabMaturity } from './workspace-tabs.js';
import type { TargetRelease, TargetState } from './blueprint-v2.js';
import type { BlueprintSimulationResult } from './blueprint-v2-simulator.js';
import type { OwnerDecisionState } from './acceptance-records.js';
import type { SettingScope, NotificationChannel, NotificationSeverity } from './launch-settings.js';
import type { ConnectorFamily, ConnectorBlock, LiveConnectorManifest } from './live-connectors.js';
import type { GenerationJobState, GenerationBudgetLevel } from './generation.js';
import type { DateCertainty, ObservanceOccurrence } from './observance-calendar.js';
import type { ObservanceCategory, ObservanceSensitivity, LunarCalendar } from './observance-catalog.js';
import type { WorkbenchSurface, StructureLayer, EngineBand, StructurePlacement } from './structure-map.js';
import type { ClaimsReviewLevel } from './industry-packs.js';
import type { HookTrigger } from './agent-hooks.js';
import type { CombinedCommercialSummary } from './combined-commercial.js';
import type { OfflineCampaignStage } from './offline-campaign-stages.js';
import type { PermissionRisk } from './access-catalog.js';

/**
 * Arabic labels for every contract value a screen prints as a status, a lifecycle
 * state, a badge, a category or a scope.
 *
 * Why this file exists: the Arabic audit cannot see a label that comes from data.
 * A status that arrives as `'APPROVAL_PENDING'` is English on an Arabic screen, and
 * the audit reports nothing because there is no literal to read. This is the single
 * place that answers "what does this value say in Arabic", for the values the
 * contracts package defines.
 *
 * The rule that makes it hold: every table below is a total
 * `Readonly<Record<Union, string>>` over the union declared in the contract. Adding a
 * member to `ApprovalDecision`, `TabMaturity`, `GenerationJobState` or any other
 * mapped union breaks the build here, in this file, until the new member has a label.
 * That is the point: a new state cannot reach a screen without a word for it.
 *
 * Two things this file deliberately does not do:
 *  - It never falls back to English. A fallback turns the missing label back into the
 *    defect this file removes. `arabicLabel` is total, and `arabicLabelFor` (for values
 *    that arrive as a plain string) returns `null` rather than passing English through.
 *  - It does not translate identifiers. Where a value is a code people say out loud
 *    (a risk level, a release train), the code stays in the label and the Arabic
 *    describes it; the comment on each such table says so.
 *
 * Conventions: a status is written as the state of the thing, not as an action
 * ("معتمدة", not "اعتمد"), and agrees in gender with the noun the screen is about.
 * Labels carry no trailing full stop; the connector blocks are the one exception
 * because they are whole sentences, as their English counterparts are.
 */

// ── the shape of a label table ──────────────────────────────────────────────

/** A label table that answers for every member of its union. A missing member is a
 * compile error at the table, not an empty cell at runtime. */
export type ArabicLabels<K extends string> = Readonly<Record<K, string>>;

/** The Arabic label for a value already narrowed to the union. Total: never undefined. */
export const arabicLabel = <K extends string>(labels: ArabicLabels<K>, value: K): string => labels[value];

/** The Arabic label for a value that arrived as a plain string (an API payload, a URL
 * segment, a query parameter), or `null` when this table does not answer for it. The
 * caller renders the null case as it likes; it must not render the English value. */
export function arabicLabelFor<K extends string>(labels: ArabicLabels<K>, value: string | null | undefined): string | null {
 if (value === null || value === undefined) return null;
 return Object.hasOwn(labels, value) ? labels[value as K] : null;
}

/** The members a table answers for, in declaration order: what a picker or a filter
 * list iterates. Derived from the table, so it cannot list a member the table lacks. */
export const arabicLabelMembers = <K extends string>(labels: ArabicLabels<K>): readonly K[] => Object.keys(labels).map(key => key as K);

// ── approvals, decisions and risk ──────────────────────────────────────────

/** `ApprovalDecision` (approval.ts:1). The decision a reviewer records on a request;
 * PENDING is the request still waiting for one. */
export const APPROVAL_DECISION_AR: ArabicLabels<ApprovalDecision> = {
 PENDING: 'بانتظار القرار',
 APPROVED: 'معتمد',
 REJECTED: 'مرفوض',
 APPROVED_WITH_CONDITIONS: 'معتمد بشروط',
};

/** `OwnerDecisionState` (acceptance-records.ts:26). The owner's own decision record on a
 * launch question (LAUNCH_DECISIONS), printed as a status pill by
 * apps/web/src/app/app/tab-content.tsx:54, which prints the raw value today. */
export const OWNER_DECISION_STATE_AR: ArabicLabels<OwnerDecisionState> = {
 PENDING: 'بانتظار قرار المالك',
 DECIDED: 'مقرَّر',
 DEFERRED: 'مؤجَّل',
};

/** `RiskLevel` (index.ts:2-3, R0-R4), with the meanings fixed by
 * docs/blueprint-v2/MASTER_BLUEPRINT.md:542 and enforced by packages/policy/src/index.ts:6.
 * The code stays in the label: teams say "R2" and the approval rules and audit trail cite
 * it, so a label that hid the code would break the conversation and the trace. */
export const RISK_LEVEL_AR: ArabicLabels<RiskLevel> = {
 R0: 'R0 · قراءة فقط',
 R1: 'R1 · مسودة داخلية',
 R2: 'R2 · تواصل خارجي',
 R3: 'R3 · إنفاق أو ادعاءات منظَّمة',
 R4: 'R4 · صلاحيات أو تغيير مالي أو حذف',
};

/** `PermissionRisk` (access-catalog.ts:13). How dangerous granting one fine permission
 * is; HIGH and CRITICAL need admin re-authentication (access-catalog.ts:19-22). */
export const PERMISSION_RISK_AR: ArabicLabels<PermissionRisk> = {
 LOW: 'منخفض',
 MEDIUM: 'متوسط',
 HIGH: 'مرتفع',
 CRITICAL: 'حرج',
};

// ── campaign lifecycle ─────────────────────────────────────────────────────

/** The campaign states the API accepts (commands.ts:12), the `to` field of
 * `TransitionCampaignCommand`. This is the lifecycle a marketer moves a campaign
 * through. apps/web/src/lib/ui-format.ts:69 orders it and :72-77 groups it into stages,
 * and screens print it through `humanize()` (ui-format.ts:49-53), which is English only.
 * There is no named union for these states in the contracts, so the type is taken from
 * the command that carries them rather than re-typed here. */
export type CampaignLifecycleState = TransitionCampaignCommand['to'];

export const CAMPAIGN_LIFECYCLE_STATE_AR: ArabicLabels<CampaignLifecycleState> = {
 IDEA: 'فكرة',
 ASSESSMENT: 'تقييم',
 PROPOSED: 'مقترحة',
 APPROVAL_PENDING: 'بانتظار الموافقة',
 APPROVED: 'معتمدة',
 PLANNING: 'قيد التخطيط',
 IN_PRODUCTION: 'قيد الإنتاج',
 REVIEW: 'قيد المراجعة',
 READY: 'جاهزة',
 LIVE: 'جارية',
 OPTIMIZING: 'قيد التحسين',
 COMPLETED: 'مكتملة',
 ANALYZED: 'محلَّلة',
 LEARNED: 'تم استخلاص الدروس',
 ARCHIVED: 'مؤرشفة',
};

/** `OfflineCampaignStage` (offline-campaign-stages.ts:17). The ten stages of the signed
 * offline customer journey, read by apps/web/src/app/customer-delivery-dossier-studio.tsx:183.
 * Their only labels today are the English strings in the tuple at :5-16. */
export const OFFLINE_CAMPAIGN_STAGE_AR: ArabicLabels<OfflineCampaignStage> = {
 briefRecorded: 'تسجيل الموجز',
 agentResearchReviewed: 'مراجعة بحث الوكيل',
 campaignIndependentlyApproved: 'اعتماد مستقل للحملة',
 creativeDraftAvailable: 'وجود مسودة إبداعية',
 creativeRightsReviewed: 'مراجعة حقوق الاستخدام',
 creativeIndependentlyApproved: 'اعتماد مستقل للإبداع',
 simulatedSocialPublished: 'محاكاة نشر اجتماعي',
 syntheticEmailSimulated: 'محاكاة بريد اصطناعي',
 performanceReviewed: 'مراجعة الأداء',
 learningFeedbackQuarantined: 'حجر أدلة التعلّم',
};

// ── workspace chrome ───────────────────────────────────────────────────────

/** `TabGroup` (workspace-tabs.ts:10). The group headers in the shell's navigation. The
 * Arabic here matches SHELL_MESSAGES in apps/web/src/lib/workspace-language.ts:19-26 word
 * for word, so a tab and its group header never disagree. */
export const TAB_GROUP_AR: ArabicLabels<TabGroup> = {
 Home: 'الرئيسية',
 Plan: 'التخطيط',
 Create: 'الإنشاء',
 Publish: 'النشر',
 Measure: 'القياس',
 Intelligence: 'الذكاء',
 Admin: 'الإدارة',
 Operate: 'التشغيل',
};

/** `TabMaturity` (workspace-tabs.ts:13). What a tab's data really is. BETA, SIMULATION and
 * INTERNAL reuse the shell's existing Arabic (workspace-language.ts:19-26). LIVE has a label
 * because the admin tab list prints one (apps/web/src/app/app/tab-management.tsx:36 prints
 * the raw lower-cased value today); the shell itself shows no badge for LIVE
 * (workspace-shell.tsx:212 maps LIVE to an empty string). */
export const TAB_MATURITY_AR: ArabicLabels<TabMaturity> = {
 LIVE: 'مباشر',
 BETA: 'تجريبي',
 SIMULATION: 'محاكاة',
 INTERNAL: 'بيانات داخلية',
};

// ── blueprint register (release readiness) ─────────────────────────────────

/** `TargetState` (blueprint-v2.ts:11). The lifecycle of a registry item, with its entry
 * rules at blueprint-v2.ts:1671. */
export const TARGET_STATE_AR: ArabicLabels<TargetState> = {
 NOT_IMPLEMENTED: 'غير منفَّذ',
 DRAFT_ONLY: 'مسودة فقط',
 PARTIAL: 'جزئي',
 BUILT_AWAITING_ACCEPTANCE: 'مبنيّ بانتظار القبول',
 VERIFIED_IMPLEMENTED: 'منفَّذ ومتحقَّق منه',
 DEFERRED: 'مؤجَّل',
 BLOCKED_EXTERNAL: 'محجوب بعامل خارجي',
};

/** `TargetRelease` (blueprint-v2.ts:10). No Arabic, and none invented: R0-R7 are release
 * train identifiers named in docs/release/RELEASE_PLAN.md ("R4d Pilot readiness"), cited
 * as-is in registry rows and in the acceptance guide. A screen writes its own word for
 * "release" around the code; the code itself is not translatable. The table still answers
 * for all eight so the caller never gets an English leak or an undefined. */
export const TARGET_RELEASE_AR: ArabicLabels<TargetRelease> = {
 R0: 'R0',
 R1: 'R1',
 R2: 'R2',
 R3: 'R3',
 R4: 'R4',
 R5: 'R5',
 R6: 'R6',
 R7: 'R7',
};

/** `BlueprintSimulationResult['status']` (blueprint-v2-simulator.ts:24). Whether a
 * blueprint draft passed the studio's topological simulation or was blocked by it. */
export type BlueprintSimulationStatus = BlueprintSimulationResult['status'];

export const BLUEPRINT_SIMULATION_STATUS_AR: ArabicLabels<BlueprintSimulationStatus> = {
 SIMULATED: 'تمت المحاكاة',
 BLOCKED: 'موقوف',
};

// ── structure map (the blueprint's own vocabulary) ─────────────────────────

/** `StructureLayer` (structure-map.ts:11). The eight layers of the platform map. */
export const STRUCTURE_LAYER_AR: ArabicLabels<StructureLayer> = {
 CONTROL_PLANE: 'طبقة التحكم',
 EXPERIENCE: 'طبقة التجربة',
 WORKFORCE: 'طبقة فريق العمل',
 ENGINES: 'المحركات',
 RULE_PACKS: 'حزم القواعد',
 APPROVAL_SPINE: 'عمود الاعتماد',
 DATA_PLANE: 'طبقة البيانات',
 EDGE: 'الطرف',
};

/** `EngineBand` (structure-map.ts:12). Which band of the work an engine sits in. */
export const ENGINE_BAND_AR: ArabicLabels<EngineBand> = {
 DECIDE: 'القرار',
 MAKE: 'الإنتاج',
 REVIEW: 'المراجعة',
 RUN: 'التشغيل',
};

/** `WorkbenchSurface` (structure-map.ts:13). The surface a person works on. */
export const WORKBENCH_SURFACE_AR: ArabicLabels<WorkbenchSurface> = {
 PLAN: 'التخطيط',
 PRODUCE: 'الإنتاج',
 APPROVE: 'الاعتماد',
 SHIP: 'الإطلاق',
 PROVE: 'الإثبات',
 CORE: 'النواة',
};

/** `StructurePlacement['family']` (structure-map.ts:16). What kind of thing a placement
 * is. BRAIN is the product's own name for its agent layer (the "brain map" screen), so the
 * Arabic is the literal word rather than a coined one. */
export type StructureFamily = StructurePlacement['family'];

export const STRUCTURE_FAMILY_AR: ArabicLabels<StructureFamily> = {
 ENGINE: 'محرك',
 WORKFLOW: 'سير عمل',
 STUDIO: 'استوديو',
 BRAIN: 'الدماغ',
 PERSONA: 'شخصية',
};

// ── settings and notifications ─────────────────────────────────────────────

/** `SettingScope` (launch-settings.ts:10). Which level a setting belongs to. */
export const SETTING_SCOPE_AR: ArabicLabels<SettingScope> = {
 ORGANIZATION: 'المؤسسة',
 BRAND: 'العلامة التجارية',
 USER: 'المستخدم',
};

/** `NotificationChannel` (launch-settings.ts:96). Where a notification can be delivered. */
export const NOTIFICATION_CHANNEL_AR: ArabicLabels<NotificationChannel> = {
 IN_APP: 'داخل التطبيق',
 EMAIL: 'البريد الإلكتروني',
 WEBHOOK: 'خطاف ويب',
};

/** `NotificationSeverity` (launch-settings.ts:97). ACTION means it waits for the reader;
 * CRITICAL cannot be muted below IN_APP (launch-settings.ts:101). */
export const NOTIFICATION_SEVERITY_AR: ArabicLabels<NotificationSeverity> = {
 INFO: 'معلومات',
 ACTION: 'يتطلب إجراءً',
 WARNING: 'تحذير',
 CRITICAL: 'حرج',
};

/** `HookTrigger` (agent-hooks.ts:14). When an agent hook runs. */
export const HOOK_TRIGGER_AR: ArabicLabels<HookTrigger> = {
 ON_REQUEST: 'عند الطلب',
 DAILY: 'يوميًا',
 WEEKLY: 'أسبوعيًا',
 EVENT: 'عند وقوع حدث',
};

/** `ClaimsReviewLevel` (industry-packs.ts:16). How closely an industry's claims must be
 * reviewed before release; the level is the strictest of the org's packs
 * (industry-packs.ts:159-163). */
export const CLAIMS_REVIEW_LEVEL_AR: ArabicLabels<ClaimsReviewLevel> = {
 STANDARD: 'قياسي',
 ELEVATED: 'مشدَّد',
 REGULATED: 'منظَّم',
};

// ── live connectors ────────────────────────────────────────────────────────

/** `ConnectorFamily` (live-connectors.ts:15). What a connector does, used to group the
 * integration screen. */
export const CONNECTOR_FAMILY_AR: ArabicLabels<ConnectorFamily> = {
 SOCIAL_PUBLISH: 'النشر على الشبكات الاجتماعية',
 EMAIL_SEND: 'إرسال البريد الإلكتروني',
 ANALYTICS_READ: 'قراءة التحليلات',
 CRM_READ: 'قراءة نظام إدارة العملاء',
 ADS_READ: 'قراءة بيانات الإعلانات',
 LISTENING_READ: 'رصد المحادثات',
 ADS_MANAGE: 'إدارة الإعلانات',
 INBOX_READ: 'قراءة صندوق الرسائل',
 INBOX_REPLY: 'الرد على الرسائل',
};

/** `LiveConnectorManifest['effect']` (live-connectors.ts:17). Whether a connector only
 * reads from its provider or writes to it. */
export type ConnectorEffect = LiveConnectorManifest['effect'];

export const CONNECTOR_EFFECT_AR: ArabicLabels<ConnectorEffect> = {
 READ: 'قراءة',
 WRITE: 'كتابة',
};

/** `ConnectorBlock` (live-connectors.ts:46). Why a connector may not call its provider.
 * Each one is a sentence, matching its English counterpart in CONNECTOR_BLOCK_TEXT
 * (live-connectors.ts:61-67), because it is read as the explanation, not as a badge.
 * The API hands the English text to the screen today
 * (apps/api/src/connectors/live-connector-status.service.ts:11). */
export const CONNECTOR_BLOCK_AR: ArabicLabels<ConnectorBlock> = {
 DEPLOYMENT_EFFECTS_OFF: 'الآثار الخارجية معطّلة في هذا التنصيب.',
 OPERATOR_NOT_ENABLED: 'لم يفعّل مشغّل الخادم هذا الموصل.',
 CREDENTIAL_MISSING: 'لا توجد بيانات اعتماد مضبوطة على الخادم لهذا الموصل.',
 COMPANY_GLOBAL_STOP_ON: 'مفتاح الإيقاف العام للآثار الخارجية في شركتك مفعّل.',
 COMPANY_NOT_ALLOWED: 'شركتك لم تسمح بهذا الموصل.',
 UNKNOWN_CONNECTOR: 'هذا الموصل غير موجود في الكتالوج.',
};

// ── generation ─────────────────────────────────────────────────────────────

/** `GenerationJobState` (generation.ts:30). OUTCOME_UNKNOWN is a real state that is
 * reconciled rather than retried blind (generation.ts:29), so its label must not read as
 * an error. */
export const GENERATION_JOB_STATE_AR: ArabicLabels<GenerationJobState> = {
 QUEUED: 'في الانتظار',
 RUNNING: 'قيد التنفيذ',
 AWAITING_APPROVAL: 'بانتظار الموافقة',
 APPROVED: 'معتمد',
 REJECTED: 'مرفوض',
 FAILED: 'فشل',
 OUTCOME_UNKNOWN: 'النتيجة غير معروفة',
};

/** `GenerationBudgetLevel` (generation.ts:45). The ceiling a reservation was refused at;
 * generation.ts:41-44 says the refusal names the level so the reader learns which ceiling
 * they hit, which only works if the level is readable. */
export const GENERATION_BUDGET_LEVEL_AR: ArabicLabels<GenerationBudgetLevel> = {
 JOB: 'سقف المهمة',
 CAMPAIGN_LINE: 'سقف بند الحملة',
 TENANT_DAY: 'السقف اليومي للمؤسسة',
 PLAN_MONTH: 'السقف الشهري للخطة',
};

// ── marketing moments (observance calendar) ────────────────────────────────

/** `ObservanceCategory` (observance-catalog.ts:15). Adjectives, agreeing with مناسبة
 * (feminine), because that is the noun the calendar screen puts them next to. */
export const OBSERVANCE_CATEGORY_AR: ArabicLabels<ObservanceCategory> = {
 NATIONAL: 'وطنية',
 RELIGIOUS: 'دينية',
 CULTURAL: 'ثقافية',
 COMMERCIAL: 'تجارية',
 AWARENESS: 'توعوية',
 PROFESSIONAL: 'مهنية',
};

/** `ObservanceSensitivity` (observance-catalog.ts:16). The tone a moment allows, which
 * decides whether promotional copy may be drafted at all
 * (apps/api/src/marketing-drafting.ts:119). Written as "نبرة …" so the badge reads as a
 * tone rather than as a category. */
export const OBSERVANCE_SENSITIVITY_AR: ArabicLabels<ObservanceSensitivity> = {
 CELEBRATORY: 'نبرة احتفالية',
 AWARENESS: 'نبرة توعوية',
 RESPECTFUL: 'نبرة محترمة',
 SOMBER: 'نبرة تأبينية',
};

/** `DateCertainty` (observance-calendar.ts:10). ESTIMATED is the honest state of a lunar
 * date that local sighting can shift by a day, and the screen must show it as such. */
export const DATE_CERTAINTY_AR: ArabicLabels<DateCertainty> = {
 EXACT: 'تاريخ مؤكد',
 ESTIMATED: 'تاريخ تقديري',
};

/** `ObservanceOccurrence['source']` (observance-calendar.ts:23). Whether a moment came
 * from the platform catalog or was added by the tenant. */
export type ObservanceSource = ObservanceOccurrence['source'];

export const OBSERVANCE_SOURCE_AR: ArabicLabels<ObservanceSource> = {
 PLATFORM_CATALOG: 'كتالوج المنصة',
 TENANT_CUSTOM: 'مضافة من المؤسسة',
};

/** `LunarCalendar` (observance-catalog.ts:21). ICU calendar identifiers, used to compute
 * dates (observance-calendar.ts:74-82). They are not shown in the calendar today; the
 * table exists so a screen that ever prints the calendar behind a date has the name for
 * it, and so a new calendar cannot be added without one. */
export const LUNAR_CALENDAR_AR: ArabicLabels<LunarCalendar> = {
 'islamic-umalqura': 'تقويم أم القرى',
 hebrew: 'التقويم العبري',
 chinese: 'التقويم الصيني',
 persian: 'التقويم الفارسي',
};

// ── commercial reconciliation ──────────────────────────────────────────────

/** The status of a combined commercial dossier. combined-commercial.ts:81 lets a
 * validated dossier carry ROW_LIMIT_EXCEEDED, but the exported summary type
 * (combined-commercial.ts:72-73, the return of combinedReviewedCommercial) does not include
 * it, so the four are mapped here rather than three. The mismatch is a contract gap
 * reported alongside this file, not something this file can fix. */
export type CombinedCommercialStatus = CombinedCommercialSummary['status'] | 'ROW_LIMIT_EXCEEDED';

export const COMBINED_COMMERCIAL_STATUS_AR: ArabicLabels<CombinedCommercialStatus> = {
 ROW_LIMIT_EXCEEDED: 'تم تجاوز حد الصفوف',
 NO_COMPLETE_COMBINED_GROUPS: 'لا توجد مجموعات مكتملة',
 PARTIAL_COMBINED_MATCH: 'مطابقة جزئية',
 EXACT_COMBINED_MATCH: 'مطابقة تامة',
};

// ── what is deliberately not mapped ────────────────────────────────────────
//
// Each of these is a string union in this package that a reader might expect here. The
// reason it is absent is recorded so the next person does not read the absence as a gap.
//
// - `SettingType` (launch-settings.ts:11): how a settings field is edited, not what it
//   says. The field's own `label` is the string a screen prints.
// - `AcceptanceRecord['verdict']` and `['environment']` (acceptance-records.ts:13-14):
//   the acceptance pack's own evidence vocabulary, read in English by reviewers, never
//   rendered to a customer.
// - `RoleTemplate['baseRole']` (access-catalog.ts:118): the legacy OIDC `role` claim
//   value, not a label; the screen prints `RoleTemplate.name`, which is data with its
//   own translation problem and not a closed union.
// - `MarketingTenantResolutionMode` (oidc-tenant.ts:5) and `IdentityProvider`
//   (staging-oidc.ts:13): sign-in configuration values. The admin screen writes its own
//   sentence about the mode; neither value is ever printed as a status.
// - `VirtualNodeKind` (blueprint-v2-simulator.ts:12): the simulator's internal node
//   taxonomy, printed only in the studio's own step table, where the step's `nodeType`
//   is what a person reads. Map it here the day a screen shows it to a customer.
// - `ExternalDecision` (closeout-remaining.ts:8-19): the twelve owner decisions, each a
//   whole English sentence, and the close-out pack is an internal document. A screen that
//   ever shows them needs prose, not labels, and that is a content task.
// - `LunarCalendar` is mapped above even though nothing renders it yet; the rest of this
//   list is unmapped because mapping it would invent a label nothing needs.
