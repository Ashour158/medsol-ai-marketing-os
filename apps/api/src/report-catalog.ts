import {BadRequestException} from '@nestjs/common';
import type {PermissionId} from '@medsol/contracts';

/** K2 report catalog: read-only reports over canonical owners. Reports never mutate state. */
export type ReportParams={from:string;to:string;countries?:string[];industries?:string[];status?:string;brandId?:string};
export interface ReportDefinition{id:string;title:string;description:string;permission:PermissionId;maxDays:number;
 params:readonly ('countries'|'industries'|'status'|'brandId')[];simulated:boolean}
export const REPORT_CATALOG:readonly ReportDefinition[]=[
 {id:'campaign-portfolio',title:'Campaign portfolio',description:'Campaigns updated in the period with status, risk and brand.',permission:'campaign:view',maxDays:366,params:['status','brandId'],simulated:false},
 {id:'approvals-sla',title:'Approvals and decision times',description:'Approvals requested in the period, decisions and hours to decision.',permission:'approvals:view',maxDays:366,params:[],simulated:false},
 {id:'marketing-moments',title:'Marketing moments plan',description:'National, religious, commercial and awareness moments with prep dates.',permission:'calendar:view',maxDays:366,params:['countries','industries'],simulated:false},
 {id:'ai-usage',title:'AI usage and cost',description:'Model requests, tokens and cost per agent. Estimated cost is separate from verified billed cost.',permission:'budget:view',maxDays:366,params:[],simulated:false},
 {id:'audit-activity',title:'Audit activity',description:'Audited actions in the period by type and actor.',permission:'audit:view',maxDays:92,params:[],simulated:false},
 {id:'publication-simulations',title:'Publication simulations',description:'Sandbox publication intents by status. No real posts are made at launch.',permission:'social:view',maxDays:366,params:[],simulated:true},
 // Close-out K10 (WF75): approved custom KPIs over the governed metric catalog.
 {id:'cmo-summary',title:'CMO summary',description:'Plan against reviewed spend per currency, leads, approvals waiting, campaigns by phase and how AI drafts were received. Internal recipients only.',permission:'dashboard:view',maxDays:92,params:[],simulated:false},
 {id:'custom-kpis',title:'Custom KPIs',description:'Approved custom KPIs with value, target, status and source lineage. No data is never shown as zero.',permission:'reports:view',maxDays:366,params:[],simulated:false},
 // Part XV WF21: reviewed market watches, delivered in-app by existing schedules.
 {id:'market-watches',title:'Market watches',description:'Reviewed market watches evaluated in the period: evidence changes, freshness and source spread. Not independently verified; no market share or sizing claims. Internal recipients only.',permission:'audit:view',maxDays:366,params:[],simulated:false}
];
export function reportDefinition(id:string):ReportDefinition{
 const d=REPORT_CATALOG.find(r=>r.id===id);
 if(!d)throw new BadRequestException('Unknown report');
 return d;
}
const DAY=86400000;
const day=(s:unknown,name:string)=>{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw new BadRequestException(name+' must be YYYY-MM-DD');
 return s;
};
const list=(v:unknown,re:RegExp,max:number)=>{
 if(v===undefined||v==='')return undefined;
 const arr=Array.isArray(v)?v:typeof v==='string'?v.split(','):null;
 if(!arr||arr.length>max||arr.some(x=>typeof x!=='string'||!re.test(x.trim())))throw new BadRequestException('Invalid report filter');
 return [...new Set(arr.map(x=>(x as string).trim()))];
};
export function parseReportParams(def:ReportDefinition,raw:Record<string,unknown>|undefined,now=new Date()):ReportParams{
 const q=raw??{};
 const to=q.to===undefined?now.toISOString().slice(0,10):day(q.to,'to');
 const from=q.from===undefined?new Date(Date.parse(to)-29*DAY).toISOString().slice(0,10):day(q.from,'from');
 const span=(Date.parse(to)-Date.parse(from))/DAY;
 if(span<0||span>def.maxDays)throw new BadRequestException('Report period must be 0–'+def.maxDays+' days');
 const p:ReportParams={from,to};
 const countries=def.params.includes('countries')?list(q.countries,/^[A-Z]{2}$/,60):undefined;
 const industries=def.params.includes('industries')?list(q.industries,/^[A-Z_]{3,40}$/,22):undefined;
 if(countries)p.countries=countries;
 if(industries)p.industries=industries;
 if(def.params.includes('status')&&q.status!==undefined&&q.status!==''){
  if(typeof q.status!=='string'||!/^[A-Z_]{2,40}$/.test(q.status))throw new BadRequestException('Invalid status');p.status=q.status;}
 if(def.params.includes('brandId')&&q.brandId!==undefined&&q.brandId!==''){
  if(typeof q.brandId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(q.brandId))throw new BadRequestException('Invalid brandId');p.brandId=q.brandId;}
 return p;
}
export interface ReportResult{reportId:string;title:string;organizationId:string;generatedAt:string;from:string;to:string;
 columns:{key:string;label:string}[];rows:Record<string,string|number|null>[];summary:Record<string,string|number>;
 simulated:boolean;notes:string[];truncated:boolean;mutatesState:false}
const csvCell=(v:unknown)=>{const s=v===null||v===undefined?'':String(v);const safe=/^[=+\-@\t\r]/.test(s)?"'"+s:s;return '"'+safe.replace(/"/g,'""')+'"';};
export function reportCsv(r:Pick<ReportResult,'columns'|'rows'>&{simulated?:boolean}):string{
 // A simulated report keeps its provenance in every row people share: a "Data source" column marks it.
 const columns=r.simulated?[...r.columns,{key:'__source',label:'Data source'}]:r.columns;
 const value=(row:Record<string,string|number|null>,key:string)=>key==='__source'?'SIMULATED (not real activity)':row[key];
 return [columns.map(c=>csvCell(c.label)).join(','),...r.rows.map(row=>columns.map(c=>csvCell(value(row,c.key))).join(','))].join('\r\n')+'\r\n';
}
export type Cadence='DAILY'|'WEEKLY'|'MONTHLY';
/** Next run at 07:00 UTC after `from` for the cadence (Mondays for weekly, 1st of month for monthly). */
export function nextRunAt(cadence:Cadence,from:Date):Date{
 const d=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth(),from.getUTCDate(),7));
 if(d<=from)d.setUTCDate(d.getUTCDate()+1);
 if(cadence==='WEEKLY')while(d.getUTCDay()!==1)d.setUTCDate(d.getUTCDate()+1);
 if(cadence==='MONTHLY'&&d.getUTCDate()!==1){d.setUTCMonth(d.getUTCMonth()+1,1);}
 return d;
}
/** Period a scheduled run reports on: yesterday (daily), previous 7 days (weekly), previous calendar month (monthly). */
export function scheduledPeriod(cadence:Cadence,runAt:Date):{from:string;to:string}{
 const iso=(t:number)=>new Date(t).toISOString().slice(0,10);
 const today=Date.UTC(runAt.getUTCFullYear(),runAt.getUTCMonth(),runAt.getUTCDate());
 if(cadence==='DAILY')return{from:iso(today-DAY),to:iso(today-DAY)};
 if(cadence==='WEEKLY')return{from:iso(today-7*DAY),to:iso(today-DAY)};
 const first=Date.UTC(runAt.getUTCFullYear(),runAt.getUTCMonth()-1,1);
 return{from:iso(first),to:iso(Date.UTC(runAt.getUTCFullYear(),runAt.getUTCMonth(),0))};
}
