"use client";
import type {ReactNode} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {JourneyTone} from "../../lib/workspace-journey";
import {EmptyState} from "./FeedbackStates";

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

export interface DataTableProps<T>{
 columns:readonly DataTableColumn<T>[];
 rows:readonly T[];
 rowKey:(row:T,index:number)=>string;
 caption?:string|undefined;
 emptyTitle?:string|undefined;
 emptyAction?:ReactNode|undefined;
}

export function DataTable<T>({columns,rows,rowKey,caption,emptyTitle,emptyAction}:DataTableProps<T>){
 const tr=usePilotMessages();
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
