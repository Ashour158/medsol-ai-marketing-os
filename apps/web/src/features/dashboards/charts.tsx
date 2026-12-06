"use client";
import {useId} from "react";
import {scale,smoothLinePath} from "../../lib/dashboards";
import {usePilotMessages} from "../../lib/pilot-messages";

export interface ChartLabels{
 empty?:string|undefined;
 labelHeader?:string|undefined;
 valueHeader?:string|undefined;
 captionSuffix?:string|undefined;
}

type Props={
 title:string;
 rows:readonly {label:string;value:number}[];
 labels?:ChartLabels|undefined;
};

const PALETTE=["var(--tone-emerald)","var(--tone-teal)","var(--tone-ochre)","var(--tone-coral)","var(--tone-slate)","var(--tone-plum)"];

function DataTable({title,rows,labels}:Props){
 const tr=usePilotMessages();
 return <table className="sr-only">
  <caption>{title} {labels?.captionSuffix??tr("data")}</caption>
  <thead><tr><th>{labels?.labelHeader??tr("Label")}</th><th>{labels?.valueHeader??tr("Value")}</th></tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i}><th>{r.label}</th><td>{r.value}</td></tr>)}</tbody>
 </table>;
}

export function BarChart({title,rows,labels}:Props){
 const tr=usePilotMessages();
 const sizes=scale(rows.map(r=>r.value));
 if(!rows.length)return <p className="alpha-subtle" style={{margin:0}}>{labels?.empty??tr("No data")}</p>;
 return <>
  <div className="sanc-bars" role="img" aria-label={title}>
   {rows.map((r,i)=><div key={r.label+i}>
    <div className="sanc-bar-head">
     <span className="sanc-bar-label" title={r.label}>{r.label}</span>
     <span className="sanc-bar-val">{Number.isInteger(r.value)?r.value.toLocaleString():Number(r.value.toFixed(3))}</span>
    </div>
    <div className="sanc-bar-track">
     <div className="sanc-bar-fill" style={{width:Math.max(2,Math.round((sizes[i]??0)*100))+"%",background:PALETTE[i%PALETTE.length]}}/>
    </div>
   </div>)}
  </div>
  <DataTable title={title} rows={rows} labels={labels}/>
 </>;
}

export function LineChart({title,rows,labels}:Props){
 const tr=usePilotMessages();
 const gradId=useId().replace(/:/g,"");
 if(!rows.length)return <p className="alpha-subtle" style={{margin:0}}>{labels?.empty??tr("No data")}</p>;
 const w=500,h=185,padL=32,padR=14,padT=16,padB=26;
 const sizes=scale(rows.map(r=>r.value));
 const points=rows.map((_,i)=>[padL+i*(w-padL-padR)/Math.max(1,rows.length-1),h-padB-(sizes[i]??0)*(h-padT-padB)] as const);
 const first=points[0],last=points[points.length-1];
 if(!first||!last)return null;
 const line=smoothLinePath(points);
 const area=`${line} L ${last[0].toFixed(1)} ${h-padB} L ${first[0].toFixed(1)} ${h-padB} Z`;
 const mid=rows.length>2?rows[Math.floor(rows.length/2)]:null;
 return <>
  <svg role="img" aria-label={title} viewBox={`0 0 ${w} ${h}`} width="100%">
   <title>{title}</title>
   <defs>
    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor="var(--tone-emerald)" stopOpacity="0.28"/>
     <stop offset="100%" stopColor="var(--tone-emerald)" stopOpacity="0.01"/>
    </linearGradient>
   </defs>
   {[0,0.5,1].map(f=>{
    const y=padT+f*(h-padT-padB);
    return <line key={f} x1={padL} y1={y} x2={w-padR} y2={y} stroke="var(--line)" strokeDasharray={f===1?undefined:"3 4"}/>;
   })}
   <path d={area} fill={`url(#${gradId})`}/>
   <path d={line} fill="none" stroke="var(--tone-emerald)" strokeWidth={2.4} strokeLinecap="round"/>
   {points.map((p,i)=><circle key={i} cx={p[0]} cy={p[1]} r={3.2} fill="var(--surface)" stroke="var(--tone-emerald)" strokeWidth={2}>
    <title>{rows[i]?.label}: {rows[i]?.value}</title>
   </circle>)}
   <text x={padL} y={h-6} fontSize="10.5" fill="var(--muted)">{rows[0]?.label}</text>
   {mid&&<text x={w/2} y={h-6} fontSize="10.5" fill="var(--muted)" textAnchor="middle">{mid.label}</text>}
   <text x={w-padR} y={h-6} fontSize="10.5" fill="var(--muted)" textAnchor="end">{rows.at(-1)?.label}</text>
  </svg>
  <DataTable title={title} rows={rows} labels={labels}/>
 </>;
}

export function Sparkline({values,color="var(--tone-emerald)"}:{values:readonly number[];color?:string|undefined}){
 const gradId=useId().replace(/:/g,"");
 if(values.length<2)return null;
 const w=82,h=28,min=Math.min(...values),max=Math.max(...values),span=Math.max(1,max-min);
 const pts=values.map((v,i)=>[3+i*(w-6)/(values.length-1),h-4-((v-min)/span)*(h-8)] as const);
 const first=pts[0],last=pts[pts.length-1];
 if(!first||!last)return null;
 const line=smoothLinePath(pts);
 const area=`${line} L ${last[0].toFixed(1)} ${h} L ${first[0].toFixed(1)} ${h} Z`;
 return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{flex:"none",overflow:"visible"}}>
  <defs><linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.26"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
  <path d={area} fill={`url(#${gradId})`}/>
  <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round"/>
 </svg>;
}

export function RingGauge({percent,label,sub,color="var(--tone-emerald)",unavailableLabel}:{
 percent:number|null;
 label:string;
 sub:string;
 color?:string|undefined;
 unavailableLabel?:string|undefined;
}){
 const tr=usePilotMessages();
 const size=88,c=size/2,r=34,circ=2*Math.PI*r;
 const clamped=percent===null?0:Math.max(0,Math.min(100,percent));
 const offset=circ-(clamped/100)*circ;
 const unavail=unavailableLabel??tr("Unavailable");
 return <div className="sanc-ring-wrap">
  <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${percent===null?unavail:clamped+"%"}`} style={{flex:"none"}}>
   <circle cx={c} cy={c} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={8}/>
   <circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round"
    strokeDasharray={circ} strokeDashoffset={offset} transform={`rotate(-90 ${c} ${c})`}/>
   <text x={c} y={c+5} textAnchor="middle" fontSize="15" fontWeight="750" fill="var(--ink)">{percent===null?"—":clamped+"%"}</text>
  </svg>
  <div className="sanc-ring-meta"><strong>{label}</strong><small>{sub}</small></div>
 </div>;
}

export function StackedBudgetBar({spentPct,committedExtraPct,overThreshold}:{spentPct:number;committedExtraPct:number;overThreshold:boolean}){
 return <div className="sanc-bar-track" style={{blockSize:10}}>
  <div
   className="sanc-bar-fill"
   style={{
    width:spentPct+"%",
    background:overThreshold?"var(--danger)":"var(--tone-emerald)",
    borderStartStartRadius:999,
    borderEndStartRadius:999,
    borderStartEndRadius:committedExtraPct>0?0:999,
    borderEndEndRadius:committedExtraPct>0?0:999,
   }}
  />
  {committedExtraPct>0&&<div
   className="sanc-bar-fill"
   style={{
    width:committedExtraPct+"%",
    background:"var(--tone-ochre)",
    borderStartStartRadius:spentPct>0?0:999,
    borderEndStartRadius:spentPct>0?0:999,
    borderStartEndRadius:999,
    borderEndEndRadius:999,
   }}
  />}
 </div>;
}
