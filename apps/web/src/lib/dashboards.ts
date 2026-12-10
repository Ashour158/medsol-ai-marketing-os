import type {JourneyTone} from './workspace-journey';

export type Widget={id:string;type:string;source:string;field:string;title:string;size?:"standard"|"wide"};
export type DashboardValue={source:string;value:unknown;simulated?:boolean;scope?:string;truncated?:boolean};
export const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4}).format(n);
export function reorder<T>(rows:readonly T[],index:number,direction:-1|1):T[]{const copy=[...rows],next=index+direction;if(index<0||next<0||index>=copy.length||next>=copy.length)return copy;[copy[index],copy[next]]=[copy[next]!,copy[index]!];return copy;}
export function scale(values:readonly number[]){const max=Math.max(1,...values.filter(Number.isFinite).map(v=>Math.max(0,v)));return values.map(v=>Number.isFinite(v)?Math.max(0,v)/max:0);}
export function chartRows(value:unknown):{label:string;value:number}[]{if(!Array.isArray(value))return [];return value.flatMap(r=>{if(!r||typeof r!=='object')return [];const entries=Object.entries(r),label=entries.find(([,v])=>typeof v==='string')?.[1],n=entries.find(([,v])=>typeof v==='number')?.[1];return typeof label==='string'&&typeof n==='number'&&Number.isFinite(n)?[{label,value:n}]:[];});}
export function sortRows(rows:readonly Record<string,unknown>[],key:string,descending=false){return [...rows].sort((a,b)=>{const x=a[key],y=b[key],order=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''));return descending?-order:order;});}
export function validLayout(widgets:readonly Widget[],catalog:readonly Omit<Widget,'id'>[]){return widgets.length<=24&&new Set(widgets.map(w=>w.id)).size===widgets.length&&widgets.every(w=>/^[A-Za-z0-9_-]{1,64}$/.test(w.id)&&w.title.trim().length>0&&w.title.length<=100&&(w.size===undefined||w.size==="standard"||w.size==="wide")&&catalog.some(c=>c.source===w.source&&c.field===w.field&&c.type===w.type));}

const valueAt=(value:unknown,key:string):unknown=>value&&typeof value==='object'&&!Array.isArray(value)
 ?(value as Record<string,unknown>)[key]:undefined;
const finite=(value:unknown):number|null=>typeof value==='number'&&Number.isFinite(value)?value:null;

export function executiveSnapshot(widgets:Readonly<Record<string,DashboardValue>>){
 const rows=widgets.campaigns?.value;
 const campaigns=Array.isArray(rows)?rows.reduce<number>((total,row)=>total+(finite(valueAt(row,'count'))??0),0):null;
 return {
  campaigns,pending:finite(valueAt(widgets.approvals?.value,'pending')),overdue:finite(valueAt(widgets.approvals?.value,'overdue')),
  incidents:finite(valueAt(widgets.incidents?.value,'open')),notifications:finite(valueAt(widgets.notifications?.value,'unread')),
 };
}

export type BuiltinDashboardId='executive'|'campaigns'|'approvals'|'budget'|'workload'|'ai-usage'|'channels'|'custom-kpis';
export interface DashboardViewMeta{
 id:BuiltinDashboardId;
 label:string;
 labelAr:string;
 tone:JourneyTone;
 apiSource:string|null;
}

/** All 8 required Blueprint v2.6 dashboards, mapped to canonical API owners. */
export const DASHBOARD_VIEWS:readonly DashboardViewMeta[]=[
 {id:'executive',label:'Executive',labelAr:'التنفيذية',tone:'emerald',apiSource:'executive'},
 {id:'campaigns',label:'Campaigns',labelAr:'الحملات',tone:'teal',apiSource:'campaigns'},
 {id:'approvals',label:'Approvals & MLR',labelAr:'الموافقات والمراجعة',tone:'coral',apiSource:'approvals'},
 {id:'budget',label:'Budget & Finance',labelAr:'الميزانية والمالية',tone:'ochre',apiSource:null},
 {id:'workload',label:'Team & SLA',labelAr:'الفريق ومستوى الخدمة',tone:'slate',apiSource:'workload'},
 {id:'ai-usage',label:'AI Workforce',labelAr:'فريق الذكاء الاصطناعي',tone:'plum',apiSource:'ai-usage'},
 {id:'channels',label:'Channels & E16',labelAr:'القنوات والربط',tone:'teal',apiSource:null},
 {id:'custom-kpis',label:'Custom KPIs',labelAr:'مؤشرات مخصصة',tone:'ochre',apiSource:'custom-kpis'},
];

export const PHASE_FUNNEL_ORDER=['DRAFT','PROPOSED','IN_PRODUCTION','PRODUCTION','APPROVAL_PENDING','IN_REVIEW','APPROVED','LIVE','COMPLETED','LEARNED'] as const;

export function phaseFunnel(rows:readonly {status?:string}[]):{label:string;value:number}[]{
 const buckets:Record<string,number>={Proposed:0,Production:0,'In review':0,Live:0,Learned:0};
 for(const r of rows){
  const s=(r.status??'').toUpperCase();
  if(s==='LEARNED'||s==='COMPLETED'||s==='CLOSED')buckets.Learned!++;
  else if(s==='LIVE'||s==='ACTIVE'||s==='PUBLISHED')buckets.Live!++;
  else if(s.includes('REVIEW')||s.includes('APPROVAL')||s==='APPROVED')buckets['In review']!++;
  else if(s.includes('PRODUCTION')||s==='IN_PROGRESS')buckets.Production!++;
  else buckets.Proposed!++;
 }
 return Object.entries(buckets).map(([label,value])=>({label,value}));
}

export function approvalHealthPercent(pending:number|null,overdue:number|null):number|null{
 if(pending===null||overdue===null)return null;
 if(pending<=0)return 100;
 return Math.max(0,Math.min(100,Math.round(((pending-Math.min(overdue,pending))/pending)*100)));
}

export function utilizationBands(committedMinor:number,spentMinor:number,plannedMinor:number){
 if(!Number.isFinite(plannedMinor)||plannedMinor<=0)return {spentPct:0,committedExtraPct:0,totalPct:0,overThreshold:false};
 const spentRaw=Math.max(0,(spentMinor/plannedMinor)*100);
 const committedRaw=Math.max(0,(committedMinor/plannedMinor)*100);
 const totalRaw=Math.max(spentRaw,committedRaw);
 const spentPct=Math.min(100,spentRaw);
 const committedExtraPct=Math.max(0,Math.min(100-spentPct,committedRaw-spentRaw));
 return {spentPct,committedExtraPct,totalPct:Math.round(totalRaw),overThreshold:totalRaw>=90};
}

/** Smooth cubic-bezier SVG path from coordinate pairs. Pure and deterministic. */
export function smoothLinePath(points:readonly (readonly [number,number])[]):string{
 if(!points.length)return '';
 const first=points[0]!;
 let d=`M ${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
 for(let i=1;i<points.length;i++){
  const prev=points[i-1]!,curr=points[i]!;
  const mx=((prev[0]+curr[0])/2).toFixed(1);
  d+=` C ${mx} ${prev[1].toFixed(1)}, ${mx} ${curr[1].toFixed(1)}, ${curr[0].toFixed(1)} ${curr[1].toFixed(1)}`;
 }
 return d;
}
