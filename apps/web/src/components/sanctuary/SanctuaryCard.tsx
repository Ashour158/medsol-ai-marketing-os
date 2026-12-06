"use client";
import type {ReactNode} from "react";
import type {JourneyTone} from "../../lib/workspace-journey";

export interface SanctuaryCardProps{
 title?:string|undefined;
 subtitle?:string|undefined;
 tone?:JourneyTone|undefined;
 badge?:ReactNode|undefined;
 actions?:ReactNode|undefined;
 collapsible?:boolean|undefined;
 defaultOpen?:boolean|undefined;
 children:ReactNode;
 className?:string|undefined;
}

export function SanctuaryCard({title,subtitle,tone,badge,actions,collapsible,defaultOpen,children,className}:SanctuaryCardProps){
 const cls="sanc-card"+(collapsible?" sanc-card-collapsible":"")+(className?" "+className:"");
 if(collapsible){
  return <details className={cls} data-tone={tone} open={defaultOpen??false}>
   <summary className="sanc-card-summary">
    <span className="sanc-card-head-main">
     {title&&<h3 className="sanc-card-title">
      {tone&&<span className={"sanc-card-dot sanc-tone-"+tone} aria-hidden="true"/>}
      <span>{title}</span>
     </h3>}
     {subtitle&&<span className="sanc-card-sub">{subtitle}</span>}
    </span>
    <span className="sanc-card-actions">
     {badge}
     {actions}
    </span>
   </summary>
   <div className="sanc-card-body">{children}</div>
  </details>;
 }
 const hasHead=Boolean(title||subtitle||badge||actions);
 return <section className={cls} data-tone={tone}>
  {hasHead&&<div className="sanc-card-head">
   <div className="sanc-card-head-main">
    {title&&<h3 className="sanc-card-title">
     {tone&&<span className={"sanc-card-dot sanc-tone-"+tone} aria-hidden="true"/>}
     <span>{title}</span>
    </h3>}
    {subtitle&&<p className="sanc-card-sub">{subtitle}</p>}
   </div>
   {(badge||actions)&&<div className="sanc-card-actions">
    {badge}
    {actions}
   </div>}
  </div>}
  <div className="sanc-card-body">{children}</div>
 </section>;
}

export interface SectionGridProps{
 columns?:"auto"|"2"|"3"|undefined;
 children:ReactNode;
}

export function SectionGrid({columns="auto",children}:SectionGridProps){
 const cls=columns==="2"?"sanc-grid-2":columns==="3"?"sanc-grid-3":"sanc-grid-auto";
 return <div className={cls}>{children}</div>;
}

export interface SplitPaneProps{
 ratio?:"wide-start"|"wide-end"|"equal"|undefined;
 start:ReactNode;
 end:ReactNode;
}

export function SplitPane({ratio="wide-start",start,end}:SplitPaneProps){
 const cls=ratio==="wide-end"?"sanc-split-studio":ratio==="equal"?"sanc-split-equal":"sanc-split";
 return <div className={cls}>
  <div style={{minInlineSize:0}}>{start}</div>
  <div style={{minInlineSize:0}}>{end}</div>
 </div>;
}
