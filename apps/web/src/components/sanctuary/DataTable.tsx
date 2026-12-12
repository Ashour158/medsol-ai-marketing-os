"use client";
import type {ReactNode} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {JourneyTone} from "../../lib/workspace-journey";
import {ACCESS_DENIED_TEXT} from "../../lib/access-denied";
import {EmptyState,ErrorBanner,LoadingState} from "./FeedbackStates";
import {userFacingError} from "./screen-state";

export type StatusTone=JourneyTone|"ok"|"warn"|"danger"|"sim"|"neutral";

export interface StatusPillProps{
 label:string;
 tone?:StatusTone|undefined;
 dot?:boolean|undefined;
 title?:string|undefined;
}

export function StatusPill({label,tone="neutral",dot,title}:StatusPillProps){
 return <span className={"sanc-pill sanc-pill-"+tone} title={title}>
  {dot&&<span className="sanc-pill-dot" aria-hidden="true"/>}
  {label}
 </span>;
}

export type HonestStatusKind="SIMULATION"|"INTERNAL"|"REVIEW_REQUIRED"|"ADVISORY"|"DRY_RUN"|"EXTERNAL_OFF";

const HONEST_META:Record<HonestStatusKind,{tone:StatusTone;label:string;detail:string}>={
 SIMULATION:{
  tone:"sim",
  label:"Simulation · No external send",
  detail:"Simulated environment only. External effects are disabled (externalEffectsAuthorized: false).",
 },
 INTERNAL:{
  tone:"warn",
  label:"Internal records only",
  detail:"Internal operational records only. No external transactions, posting, or delivery occur.",
 },
 REVIEW_REQUIRED:{
  tone:"plum",
  label:"Human review required",
  detail:"Generated or proposed content requires independent human review and approval before use.",
 },
 ADVISORY:{
  tone:"slate",
  label:"Advisory only",
  detail:"Advisory guidance only. No automatic changes are applied.",
 },
 DRY_RUN:{
  tone:"teal",
  label:"Dry-run · Not applied",
  detail:"Preview calculation only. Nothing is persisted or executed externally.",
 },
 EXTERNAL_OFF:{
  tone:"sim",
  label:"External effects off",
  detail:"Live external posting, sending, and ad spend remain switched off (externalEffectsAuthorized: false).",
 },
};

export interface HonestStatusBadgeProps{
 kind:HonestStatusKind;
 label?:string|undefined;
 detail?:string|undefined;
}

export function HonestStatusBadge({kind,label,detail}:HonestStatusBadgeProps){
 const tr=usePilotMessages();
 const meta=HONEST_META[kind];
 const resolvedLabel=label??tr(meta.label);
 const resolvedDetail=detail??tr(meta.detail);
 return <span
  className={"sanc-pill sanc-honest-badge sanc-pill-"+meta.tone}
  title={resolvedDetail}
  aria-label={resolvedLabel+" — "+resolvedDetail}
 >
  <span className="sanc-pill-dot" aria-hidden="true"/>
  {resolvedLabel}
 </span>;
}

export interface DataTableColumn<T>{
 key:string;
 header:string;
 align?:"start"|"end"|undefined;
 render:(row:T,index:number)=>ReactNode;
}

/** What the fetch behind this table did. Every caller states it: a table that cannot say why it is empty shows a
 * failed load to the user as "No records yet". */
export type DataTableState=
 |{status:"loading"}
 |{status:"failed";error:unknown;onRetry?:()=>void|undefined}
 |{status:"refused";what?:string|undefined}
 |{status:"ready"};

export type DataTableProps<T>={
 columns:readonly DataTableColumn<T>[];
 rowKey:(row:T,index:number)=>string;
 caption?:string|undefined;
 emptyTitle?:string|undefined;
 emptyAction?:ReactNode|undefined;
 /** Read only in the ready state: rows are never shown while the table is loading, failed or refused. */
 rows?:readonly T[];
}&({status:"ready";rows:readonly T[]}|DataTableState);

export function DataTable<T>(props:DataTableProps<T>){
 const tr=usePilotMessages();
 const {columns,rowKey,caption,emptyTitle,emptyAction}=props;
 if(props.status==="loading")return <LoadingState variant="table" label={caption}/>;
 if(props.status==="refused")return <p className="ui-hint" role="note">{props.what?tr(props.what)+" ":""}{tr(ACCESS_DENIED_TEXT)}</p>;
 if(props.status==="failed")return <ErrorBanner message={userFacingError(props.error,tr("Something went wrong"))} onRetry={props.onRetry}/>;
 // status:"ready" requires rows; the fallback only satisfies the optional base field.
 const rows=props.rows??[];
 if(!rows.length)return <EmptyState title={emptyTitle??tr("No records yet")} action={emptyAction}/>;
 return <div className="sanc-table-wrap">
  <table className="sanc-table">
   {caption&&<caption className="sr-only">{caption}</caption>}
   <thead>
    <tr>
     {columns.map(col=><th key={col.key} scope="col" className={col.align==="end"?"sanc-col-end":undefined}>{col.header}</th>)}
    </tr>
   </thead>
   <tbody>
    {rows.map((row,i)=><tr key={rowKey(row,i)}>
     {columns.map(col=><td key={col.key} className={col.align==="end"?"sanc-col-end":undefined}>{col.render(row,i)}</td>)}
    </tr>)}
   </tbody>
  </table>
 </div>;
}

export interface EntityListProps{
 ariaLabel?:string|undefined;
 children:ReactNode;
}

export function EntityList({ariaLabel,children}:EntityListProps){
 return <ul className="sanc-entity-list" aria-label={ariaLabel}>{children}</ul>;
}
