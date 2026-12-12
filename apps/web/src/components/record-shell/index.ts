/**
 * Record shell — the shared layout for every record page (campaign, brief, rule,
 * approval, asset).
 *
 * This module is the model and the public contract: types plus the pure
 * functions that decide what the shell shows. It deliberately exports no JSX.
 * The web test runner runs with `jsx: "preserve"` (Next needs it), so it cannot
 * parse a .tsx file; keeping the decisions here is what makes them testable.
 * Pages mount the component from `./RecordShell`.
 */

export type RecordKind = "campaign" | "brief" | "rule" | "approval" | "asset";
export type RecordTone = "emerald" | "ochre" | "teal" | "coral" | "slate" | "plum";
export type BadgeTone = "approved" | "approval" | "review" | "risk-r3" | "risk-r4" | "live" | "sim" | "completed" | "learned" | "in";

export interface RecordStatus {
  readonly label: string;
  readonly tone: BadgeTone;
}

export interface RecordIdentity {
  readonly kind: RecordKind;
  readonly typeLabel: string;
  readonly id: string;
  readonly title: string;
  readonly status?: RecordStatus | undefined;
  readonly description?: string | undefined;
  readonly tone: RecordTone;
}

export interface DetailRow {
  readonly label: string;
  readonly value: string;
  readonly hint?: string | undefined;
}

export type ActionIntent = "primary" | "secondary" | "danger";

export interface RecordAction {
  readonly id: string;
  readonly label: string;
  readonly intent: ActionIntent;
  readonly available: boolean;
  /** Required whenever `available` is false: the reason, written under the verb. */
  readonly reason?: string | undefined;
  readonly needsApproval?: boolean | undefined;
}

export interface RelatedItem {
  readonly id: string;
  readonly label: string;
  readonly kind: string;
  readonly status?: RecordStatus | undefined;
  readonly href?: string | undefined;
}

export interface RelatedGroup {
  readonly heading: string;
  readonly items: readonly RelatedItem[];
}

export interface ActivityEvent {
  readonly id: string;
  readonly title: string;
  readonly actor: string;
  readonly kind: string;
  /** ISO instant, formatted with the shared relativeTime helper, never pre-formatted. */
  readonly at: string;
}

export interface WaitingItem {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly due?: string | undefined;
  readonly overdue?: boolean | undefined;
}

export interface RecordView {
  readonly identity: RecordIdentity;
  readonly details: readonly DetailRow[];
  readonly actions: readonly RecordAction[];
  readonly related: readonly RelatedGroup[];
  readonly activity: readonly ActivityEvent[];
  readonly waiting: readonly WaitingItem[];
}

export interface RecordInput {
  readonly view?: RecordView | null | undefined;
  readonly loading?: boolean | undefined;
  /** A load that failed for a reason a retry can fix (network, 5xx, timeout). */
  readonly error?: string | undefined;
  /**
   * A 403 on this record: the viewer cannot read it at all. A retry cannot fix
   * it, and the permission it needs is named.
   */
  readonly refusal?: { readonly permission: string; readonly message?: string } | undefined;
  /**
   * The record type itself is not open to this role. Distinct from a refusal:
   * nothing about this particular record is withheld, so there is no permission
   * to name and no retry to offer.
   */
  readonly noAccess?: { readonly message?: string } | undefined;
  readonly deletedAt?: string | undefined;
}

export type RecordState =
  | { readonly name: "loading" }
  | { readonly name: "failed"; readonly message: string; readonly retryable: true }
  | { readonly name: "refused"; readonly permission: string; readonly message: string; readonly retryable: false }
  | { readonly name: "no-access"; readonly message: string; readonly retryable: false }
  | { readonly name: "deleted"; readonly deletedAt: string; readonly retryable: false }
  | { readonly name: "empty"; readonly retryable: false }
  | { readonly name: "ready"; readonly retryable: false };

/** Below this width the rail moves under the header instead of beside the record. */
export const RAIL_INLINE_MIN_WIDTH = 960;

/**
 * The single decision about which state the shell is in. The precedence is
 * deliberate: a refusal outranks a failure (a retry cannot fix a refusal), a
 * failure outranks emptiness (a failed load must never look like an empty
 * record), and a deleted record outranks empty (it is not empty, it is gone).
 */
export function resolveState(input: RecordInput): RecordState {
  if (input.loading) return { name: "loading" };
  if (input.refusal) {
    return { name: "refused", permission: input.refusal.permission, message: input.refusal.message ?? "", retryable: false };
  }
  if (input.noAccess) {
    return { name: "no-access", message: input.noAccess.message ?? "", retryable: false };
  }
  if (input.error) return { name: "failed", message: input.error, retryable: true };
  if (input.deletedAt) return { name: "deleted", deletedAt: input.deletedAt, retryable: false };
  const view = input.view ?? null;
  if (!view) return { name: "empty", retryable: false };
  const nothing =
    view.details.length === 0 && view.actions.length === 0 && view.related.length === 0 && view.activity.length === 0;
  return nothing ? { name: "empty", retryable: false } : { name: "ready", retryable: false };
}

/** Only a failure offers a retry. A refusal and a missing permission never do. */
export function offersRetry(state: RecordState): boolean {
  return state.name === "failed";
}

/** The rail exists only when something is actually waiting. No empty rail, ever. */
export function showsWaitingRail(view: RecordView | null | undefined): boolean {
  return !!view && view.waiting.length > 0;
}

export type RailPlacement = "beside" | "under-header";

export function railPlacement(widthPx: number): RailPlacement {
  return widthPx < RAIL_INLINE_MIN_WIDTH ? "under-header" : "beside";
}

/**
 * When the rail sits under the header it is rendered before the main column in
 * the DOM as well as on screen, so reading order and visual order agree. `order`
 * would move it visually and leave a screen reader meeting it last.
 */
export function railBeforeMain(placement: RailPlacement): boolean {
  return placement === "under-header";
}

/**
 * The role a state region takes, and the rule behind it.
 *
 * A state that replaces the surface's content is `status` (polite): the user is
 * told what happened without being interrupted. A state the user must act on
 * now is `alert` (assertive), which in this shell means a failed load only.
 * `note` is wrong for a state that replaces content: it is not announced at
 * all, and the user meets silence where a sighted user meets a message. That
 * holds inside a shell too, because the shell renders no regions in these
 * states, so the state card is the only thing on the surface.
 *
 * Colour is not the role's job, and this component's own history is the
 * evidence. design-system.css paints
 * `[role=alert]:not(a,button,.ui-feedback,.alpha-card,.ui-card,section)` in the
 * danger palette at specificity 0-2-0 (the attribute, plus `:not()` which takes
 * the specificity of its most specific argument, a class). A component class at
 * 0-1-0 loses to that. In the first version of this file the state card was a
 * `div` with `role="alert"`, so the rule matched and painted all four states
 * red. What stopped it was the element: the card became a `section`, which the
 * exclusion list names, so the rule no longer matches at all. Changing the
 * roles was right for a different reason, and crediting it with the colour
 * would be wrong.
 *
 * So: a component that owns its painted surface says so with its element, and
 * the role only decides how loud it is. The exclusion list is an allowlist of
 * names, which means every new surface inherits alarm paint until someone adds
 * it there. Inverting that, so the danger palette is opt-in on a class of its
 * own, is the change the design system actually needs.
 */
export function stateRole(state: RecordState): "alert" | "status" {
  return state.name === "failed" ? "alert" : "status";
}

/** A deleted record is not waiting on anything, so its header carries no status badge. */
export function headerShowsStatus(state: RecordState): boolean {
  return state.name !== "deleted";
}

export interface ActionSplit {
  readonly enabled: readonly RecordAction[];
  readonly disabled: readonly RecordAction[];
}

/**
 * An unavailable verb keeps its place and carries its reason under it, so
 * `actionReasonMissing` reports any disabled verb that would render bare.
 */
export function splitActions(actions: readonly RecordAction[]): ActionSplit {
  return {
    enabled: actions.filter((a) => a.available),
    disabled: actions.filter((a) => !a.available),
  };
}

export function actionReasonMissing(actions: readonly RecordAction[]): readonly string[] {
  return actions.filter((a) => !a.available && !(a.reason && a.reason.trim())).map((a) => a.id);
}

/** Related links keep the record's own order; empty groups are dropped, not rendered empty. */
export function visibleRelatedGroups(groups: readonly RelatedGroup[]): readonly RelatedGroup[] {
  return groups.filter((g) => g.items.length > 0);
}

/** Activity is newest first; an unparseable instant sorts last rather than breaking the list. */
export function sortedActivity(events: readonly ActivityEvent[]): readonly ActivityEvent[] {
  return [...events].sort((a, b) => {
    const ta = Date.parse(a.at);
    const tb = Date.parse(b.at);
    if (!Number.isFinite(ta) && !Number.isFinite(tb)) return 0;
    if (!Number.isFinite(ta)) return 1;
    if (!Number.isFinite(tb)) return -1;
    return tb - ta;
  });
}

/** A region that loaded but has no content says so in its own words. */
export function regionIsEmpty(rows: readonly unknown[]): boolean {
  return rows.length === 0;
}
