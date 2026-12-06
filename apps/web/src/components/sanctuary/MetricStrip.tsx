"use client";
import {useId} from "react";
import {smoothLinePath} from "../../lib/dashboards";
import type {JourneyTone} from "../../lib/workspace-journey";

export interface StatItem{
 id:string;
 label:string;
 value:string|number;
 sub?:string|undefined;
 tone?:JourneyTone|"danger"|undefined;
 href?:string|undefined;
 spark?:readonly number[]|undefined;
 badge?:string|undefined;
}

export interface MetricStripProps{
 items:readonly StatItem[];
 ariaLabel?:string|undefined;
}

function MiniSparkline({values}:{values:readonly number[]}){
 const gradId=useId().replace(/:/g,"");
 if(values.length<2)return null;
 const w=76,h=26,min=Math.min(...values),max=Math.max(...values),span=Math.max(1,max-min);
 const pts=values.map((v,i)=>[3+i*(w-6)/(values.length-1),h-4-((v-min)/span)*(h-8)] as const);
 const first=pts[0],last=pts[pts.length-1];
 if(!first||!last)return null;
 const line=smoothLinePath(pts);
 const area=`${line} L ${last[0].toFixed(1)} ${h} L ${first[0].toFixed(1)} ${h} Z`;
 return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{flex:"none",overflow:"visible"}}>
  <defs>
   <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor="var(--t-accent,var(--tone-emerald))" stopOpacity="0.26"/>
    <stop offset="100%" stopColor="var(--t-accent,var(--tone-emerald))" stopOpacity="0"/>
   </linearGradient>
  </defs>
  <path d={area} fill={`url(#${gradId})`}/>
  <path d={line} fill="none" stroke="var(--t-accent,var(--tone-emerald))" strokeWidth={2} strokeLinecap="round"/>
 </svg>;
}

export function MetricStrip({items,ariaLabel}:MetricStripProps){
 if(!items.length)return null;
 return <div className="sanc-kpi-grid" role="list" aria-label={ariaLabel}>
  {items.map(item=>{
   const display=typeof item.value==="number"?item.value.toLocaleString():item.value;
   const content=<>
    <div className="sanc-kpi-top">
     <span className="sanc-kpi-label">{item.label}</span>
     {item.badge&&<span className="sanc-kpi-badge">{item.badge}</span>}
    </div>
    <span className="sanc-kpi-value">{display}</span>
    {(item.sub||(item.spark&&item.spark.length>=2))&&<div className="sanc-kpi-foot">
     <span className="sanc-kpi-sub">{item.sub??""}</span>
     {item.spark&&item.spark.length>=2&&<MiniSparkline values={item.spark}/>}
    </div>}
   </>;
   const tone=item.tone??"emerald";
   return item.href
    ?<a key={item.id} href={item.href} className="sanc-kpi" data-tone={tone} role="listitem">{content}</a>
    :<div key={item.id} className="sanc-kpi" data-tone={tone} role="listitem">{content}</div>;
  })}
 </div>;
}
