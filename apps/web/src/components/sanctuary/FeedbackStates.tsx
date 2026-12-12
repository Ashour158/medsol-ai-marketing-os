"use client";
import type {ReactNode} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {ACCESS_DENIED_TEXT} from "../../lib/access-denied";
import type {JourneyTone} from "../../lib/workspace-journey";

export interface EmptyStateProps{
 title:string;
 hint?:string|undefined;
 action?:ReactNode|undefined;
 tone?:JourneyTone|undefined;
}

export function EmptyState({title,hint,action,tone}:EmptyStateProps){
 return <div className="sanc-empty" data-tone={tone}>
  <h3>{title}</h3>
  {hint&&<p>{hint}</p>}
  {action&&<div className="sanc-empty-actions">{action}</div>}
 </div>;
}

export interface LoadingStateProps{
 label?:string|undefined;
 count?:number|undefined;
 variant?:"list"|"cards"|"table"|undefined;
}

/** The words are text inside the live region, not an aria-label on it: a label describes content the region does
 * not have, so with the stylesheet missing the bars collapse and the region says nothing at all. sr-only text is
 * invisible while the clip rule applies and shows as plain words when it does not. */
export function LoadingState({label,count=3,variant="list"}:LoadingStateProps){
 const tr=usePilotMessages();
 const cls=variant==="cards"?"ui-skeleton-grid":variant==="table"?"sanc-skeleton-table":"ui-skeleton-list";
 return <div role="status" className={cls}>
  <span className="sr-only">{label??tr("Loading…")}</span>
  {Array.from({length:Math.max(1,count)},(_,i)=><div key={i} aria-hidden="true"/>)}
 </div>;
}

/** A permission refusal is not a failure and not an absence: no alert, no retry, no red, and the sentence comes from
 * the catalogue rather than from the API, so it is the same words in every language. It is a polite live region, not
 * a note: when a refusal replaces a table it has to be announced, and role="status" announces it without the urgency
 * of an alert. It carries a word, not a glyph,
 * so the marker survives a missing stylesheet and reads the same in both languages. It has no heading: the card
 * around it already names the subject, and repeating that name is what made a refusal look like an empty state. */
export function RefusedNote(){
 const tr=usePilotMessages();
 return <div className="sanc-refused" role="status">
  <div className="sanc-refused-state"><span className="sanc-refused-chip">{tr("Restricted")}</span></div>
  <p>{tr(ACCESS_DENIED_TEXT)}</p>
 </div>;
}

export interface ErrorBannerProps{
 message:string;
 onRetry?:(()=>void)|undefined;
 retryLabel?:string|undefined;
}

export function ErrorBanner({message,onRetry,retryLabel}:ErrorBannerProps){
 const tr=usePilotMessages();
 return <div role="alert" className="sanc-error-banner">
  <span>{message}</span>
  {onRetry&&<button type="button" className="ui-btn ui-btn-ghost" onClick={onRetry}>{retryLabel??tr("Try again")}</button>}
 </div>;
}

export interface InlineNoticeProps{
 message:string;
 tone?:"ok"|"warn"|"info"|"danger"|undefined;
 action?:ReactNode|undefined;
}

export function InlineNotice({message,tone="info",action}:InlineNoticeProps){
 return <div role={tone==="danger"?"alert":"status"} className={"sanc-notice sanc-notice-"+tone}>
  <span>{message}</span>
  {action}
 </div>;
}
