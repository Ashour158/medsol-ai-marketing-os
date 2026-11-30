export type Widget={id:string;type:string;source:string;field:string;title:string};
export type DashboardValue={source:string;value:unknown;simulated?:boolean;scope?:string;truncated?:boolean};
export const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4}).format(n);
export function reorder<T>(rows:readonly T[],index:number,direction:-1|1):T[]{const copy=[...rows],next=index+direction;if(index<0||next<0||index>=copy.length||next>=copy.length)return copy;[copy[index],copy[next]]=[copy[next]!,copy[index]!];return copy;}
export function scale(values:readonly number[]){const max=Math.max(1,...values.filter(Number.isFinite).map(v=>Math.max(0,v)));return values.map(v=>Number.isFinite(v)?Math.max(0,v)/max:0);}
export function chartRows(value:unknown):{label:string;value:number}[]{if(!Array.isArray(value))return [];return value.flatMap(r=>{if(!r||typeof r!=='object')return [];const entries=Object.entries(r),label=entries.find(([,v])=>typeof v==='string')?.[1],n=entries.find(([,v])=>typeof v==='number')?.[1];return typeof label==='string'&&typeof n==='number'&&Number.isFinite(n)?[{label,value:n}]:[];});}
export function sortRows(rows:readonly Record<string,unknown>[],key:string,descending=false){return [...rows].sort((a,b)=>{const x=a[key],y=b[key],order=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''));return descending?-order:order;});}
export function validLayout(widgets:readonly Widget[],catalog:readonly Omit<Widget,'id'>[]){return widgets.length<=24&&new Set(widgets.map(w=>w.id)).size===widgets.length&&widgets.every(w=>/^[A-Za-z0-9_-]{1,64}$/.test(w.id)&&w.title.trim().length>0&&w.title.length<=100&&catalog.some(c=>c.source===w.source&&c.field===w.field&&c.type===w.type));}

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
