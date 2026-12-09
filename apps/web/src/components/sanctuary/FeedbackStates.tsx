"use client";
import {createContext,useContext,type ReactNode} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {JourneyTone} from "../../lib/workspace-journey";

export interface EmptyStateProps{
 title:string;
 hint?:string|undefined;
 action?:ReactNode|undefined;
 tone?:JourneyTone|undefined;
}

export const WorkspaceEmptyContext=createContext<{hint:string;label:string;href:string}|null>(null);

export function EmptyState({title,hint,action,tone}:EmptyStateProps){
 const context=useContext(WorkspaceEmptyContext);
 const support=hint??context?.hint;
 const next=action??(context?<a className="ui-btn" href={context.href}>{context.label}</a>:null);
 return <div className="sanc-empty" data-tone={tone}>
  <h3>{title}</h3>
  {support&&<p>{support}</p>}
  {next&&<div className="sanc-empty-actions">{next}</div>}
 </div>;
}

export interface LoadingStateProps{
 label?:string|undefined;
 count?:number|undefined;
 variant?:"list"|"cards"|"table"|undefined;
}

export function LoadingState({label,count=3,variant="list"}:LoadingStateProps){
 const tr=usePilotMessages();
 const cls=variant==="cards"?"ui-skeleton-grid":variant==="table"?"sanc-skeleton-table":"ui-skeleton-list";
 return <div role="status" aria-label={label??tr("Loading…")} className={cls}>
  {Array.from({length:Math.max(1,count)},(_,i)=><div key={i} aria-hidden="true"/>)}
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
