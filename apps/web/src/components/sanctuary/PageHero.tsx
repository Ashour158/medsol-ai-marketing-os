"use client";
import type {ReactNode} from "react";
import type {JourneyTone} from "../../lib/workspace-journey";
import {HonestStatusBadge,type HonestStatusKind} from "./DataTable";

export interface PageHeroProps{
 title:string;
 subtitle?:string|undefined;
 tone?:JourneyTone|undefined;
 kicker?:string|undefined;
 honestStatus?:HonestStatusKind|undefined;
 badge?:ReactNode|undefined;
 actions?:ReactNode|undefined;
}

/** Standard Sanctuary page header. Always renders <h2> to satisfy K5-6 heading contract. */
export function PageHero({title,subtitle,tone,kicker,honestStatus,badge,actions}:PageHeroProps){
 return <header className="sanc-page-hero" data-tone={tone}>
  <div className="sanc-page-hero-main">
   {kicker&&<div className="sanc-page-hero-kicker">
    <span className={"sanc-journey-dot sanc-tone-"+(tone??"emerald")} aria-hidden="true"/>
    <span>{kicker}</span>
   </div>}
   <div className="sanc-page-hero-top">
    <h2>{title}</h2>
    {honestStatus&&<HonestStatusBadge kind={honestStatus}/>}
    {badge}
   </div>
   {subtitle&&<p className="sanc-page-hero-sub">{subtitle}</p>}
  </div>
  {actions&&<div className="sanc-page-hero-actions">{actions}</div>}
 </header>;
}
