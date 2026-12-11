"use client";
// Blueprint: S04 Creative and Brief / generation slice A4.
import {useState} from "react";

/**
 * The generation panel, slice A image mode.
 *
 * Presentational on purpose: every number on this screen comes from the service, and the panel only
 * decides how to show it. The three refusals a person actually meets are rendered from the same values
 * the API returns, so the screen cannot drift from the rules:
 *
 *   - the cap refusal names the level and the numbers (BUDGET, refusalLevel, refusalDetail)
 *   - publishing an unapproved job is refused (generation_not_approved)
 *   - publishing after the asset changed is refused on the digest (generation_asset_changed)
 */

export type GenerationRefusalView = {
  readonly code: string;
  readonly level?: string;
  readonly detail: string;
};

export type GenerationPriceView = {
  readonly unit: "IMAGE" | "SECOND";
  readonly quantity: number;
  readonly unitPriceMicros: number;
  readonly totalMicros: number;
  /** Minor units of the tenant currency, rounded up for display only. */
  readonly totalMinor: number;
  readonly priceVersion: string;
};

export type GenerationJobView = {
  readonly id: string;
  readonly state: "QUEUED" | "RUNNING" | "AWAITING_APPROVAL" | "APPROVED" | "REJECTED" | "FAILED" | "OUTCOME_UNKNOWN";
  readonly prompt: string;
  readonly mode: "IMAGE" | "VIDEO";
  readonly count: number;
  readonly approvalId: string | null;
  readonly approvedBy: string | null;
  readonly assetDigest: string | null;
};

export type PublishCheckView = {
  readonly publishable: boolean;
  readonly reasons: readonly string[];
};

export interface GenerationPanelProps {
  readonly brandName: string;
  readonly model: string;
  readonly capMinor: number;
  readonly committedMinor: number;
  readonly price: GenerationPriceView | null;
  readonly refusal: GenerationRefusalView | null;
  readonly job: GenerationJobView | null;
  readonly publish: PublishCheckView | null;
  readonly onPrice?: () => void;
  readonly onGenerate?: () => void;
  readonly onApprove?: () => void;
  readonly onPublish?: () => void;
}

const card: React.CSSProperties = {border: "1px solid var(--line-2)", borderRadius: 12, padding: 16, background: "var(--surface)", display: "grid", gap: 12};
const label: React.CSSProperties = {fontSize: 12, textTransform: "uppercase", letterSpacing: 0.6, color: "var(--ink-3)"};
const button = (primary = true, disabled = false): React.CSSProperties => ({
  padding: "10px 14px", border: primary ? 0 : "1px solid var(--line-2)", borderRadius: 8,
  background: disabled ? "var(--line-2)" : primary ? "var(--brand)" : "transparent",
  color: disabled ? "var(--ink-3)" : primary ? "white" : "var(--ink)",
  cursor: disabled ? "not-allowed" : "pointer", fontWeight: 650,
});
const money = (minor: number) => (minor / 100).toFixed(2);

const REFUSAL_TITLE: Record<string, string> = {
  BUDGET: "Not enough generation budget",
  PRICE_UNKNOWN: "This model has no price",
  APPROVAL: "Needs approval before it can be used",
  generation_not_approved: "This asset has not been approved",
  generation_asset_changed: "This asset changed after it was approved",
  generation_approval_scope_changed: "The approval covers a different request",
  generation_revision_missing: "The approved file is missing",
};

const STATE_LABEL: Record<GenerationJobView["state"], string> = {
  QUEUED: "Queued", RUNNING: "Rendering", AWAITING_APPROVAL: "Waiting for approval",
  APPROVED: "Approved", REJECTED: "Rejected", FAILED: "Failed", OUTCOME_UNKNOWN: "Outcome unknown",
};

export default function GenerationPanel(props: GenerationPanelProps) {
  const [prompt, setPrompt] = useState("a clean product shot on white, soft shadow");
  const [count, setCount] = useState(2);
  const remainingMinor = Math.max(0, props.capMinor - props.committedMinor);

  return (
    <section style={{display: "grid", gap: 16, maxWidth: 760, fontFamily: "var(--font-sans, system-ui)"}}>
      <header style={{display: "grid", gap: 4}}>
        <div style={{...label}}>S04 Creative and Brief · Generate</div>
        <h1 style={{margin: 0, fontSize: 24, color: "var(--ink)"}}>Generate an image</h1>
        <p style={{margin: 0, color: "var(--ink-2)"}}>
          {props.brandName} · {props.model} · {money(remainingMinor)} of {money(props.capMinor)} left this month
        </p>
      </header>

      {props.refusal ? (
        <div role="alert" data-refusal={props.refusal.code} style={{...card, borderColor: "var(--danger, #b42318)", background: "var(--danger-surface, #fef3f2)"}}>
          <strong style={{color: "var(--danger-ink, #7a271a)"}}>{REFUSAL_TITLE[props.refusal.code] ?? props.refusal.code}</strong>
          <div style={{color: "var(--danger-ink, #7a271a)"}}>{props.refusal.detail}</div>
          {props.refusal.level ? <div style={{...label, color: "var(--danger-ink, #7a271a)"}}>Level: {props.refusal.level}</div> : null}
        </div>
      ) : null}

      <div style={card}>
        <label style={{display: "grid", gap: 6}}>
          <span style={label}>Prompt</span>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={3}
            style={{padding: "9px 11px", border: "1px solid var(--line-2)", borderRadius: 8, background: "var(--surface)", color: "var(--ink)", resize: "vertical"}} />
        </label>
        <div style={{display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))"}}>
          <label style={{display: "grid", gap: 6}}>
            <span style={label}>Images</span>
            <input type="number" min={1} max={10} value={count} onChange={e => setCount(Number(e.target.value))}
              style={{padding: "9px 11px", border: "1px solid var(--line-2)", borderRadius: 8, background: "var(--surface)", color: "var(--ink)"}} />
          </label>
          <div style={{display: "grid", gap: 6}}>
            <span style={label}>Model</span>
            <div style={{padding: "9px 11px", border: "1px solid var(--line-2)", borderRadius: 8, color: "var(--ink)"}}>{props.model}</div>
          </div>
        </div>
        <div style={{display: "flex", gap: 10, flexWrap: "wrap"}}>
          <button style={button(false)} onClick={props.onPrice}>Get price</button>
          <button style={button(true, !props.price)} onClick={props.onGenerate} disabled={!props.price}>Generate</button>
        </div>
      </div>

      {props.price ? (
        <div style={card} data-testid="price">
          <div style={label}>Price</div>
          <div style={{fontSize: 20, color: "var(--ink)"}}>
            {props.price.quantity} {props.price.unit === "IMAGE" ? "images" : "seconds"} ·{" "}
            {money(props.price.unitPriceMicros / 10_000)} each · <strong>{money(props.price.totalMinor)}</strong>
          </div>
          <div style={{...label}}>Price list {props.price.priceVersion} · {props.price.totalMicros.toLocaleString()} micros</div>
        </div>
      ) : null}

      {props.job ? (
        <div style={card} data-testid="job">
          <div style={{display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline"}}>
            <div style={{fontSize: 16, color: "var(--ink)"}}>{props.job.prompt}</div>
            <span style={{...label, color: props.job.state === "APPROVED" ? "var(--ok, #067647)" : "var(--ink-3)"}}>{STATE_LABEL[props.job.state]}</span>
          </div>
          <div style={{...label}}>
            {props.job.mode === "IMAGE" ? `${props.job.count} image${props.job.count === 1 ? "" : "s"}` : "video"} · job {props.job.id.slice(0, 10)}
            {props.job.approvedBy ? ` · approved by ${props.job.approvedBy}` : ""}
            {props.job.assetDigest ? ` · file ${props.job.assetDigest.replace(/^sha256:/, "").slice(0, 12)}…` : ""}
          </div>
          <div style={{display: "flex", gap: 10, flexWrap: "wrap"}}>
            <button style={button(false, props.job.state !== "AWAITING_APPROVAL")} onClick={props.onApprove} disabled={props.job.state !== "AWAITING_APPROVAL"}>Approve</button>
            <button style={button(true, !props.publish?.publishable)} onClick={props.onPublish} disabled={!props.publish?.publishable}>Publish</button>
          </div>
          {props.publish && !props.publish.publishable ? (
            <div role="alert" data-refusal={props.publish.reasons[0]} style={{color: "var(--danger-ink, #7a271a)"}}>
              {props.publish.reasons.map(reason => (
                <div key={reason}>{REFUSAL_TITLE[reason] ?? reason}</div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
