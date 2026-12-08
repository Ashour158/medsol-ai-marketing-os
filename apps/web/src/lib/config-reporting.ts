import {currencyPrecision} from "./ui-format";
/** Close-out K10: pure helpers for configuration release, custom field values and custom KPIs. */
export type ServiceReleaseChange={id:string;name:string;version:number;enabled:boolean;before:boolean};
export type ConfigPackage={
 id:string;title:string;status:string;version:number;createdBy:string;
 changes:{baseVersion:number;before:Record<string,unknown>;patch:Record<string,unknown>;serviceChanges?:ServiceReleaseChange[]};
};
export type FieldDefinition={id:string;key:string;label:string;fieldType:"TEXT"|"NUMBER"|"DATE"|"ENUM"|"BOOLEAN";required:boolean;options:string[];sectionLabel?:string;position?:number};
export type Metric={id:string;label:string;unit:"count"|"minor_currency"|"hours"|"ratio";source:string;permission:string;filters:string[];simulated:boolean;description:string};
export type KpiResult={value:number|null;status:"ON_TRACK"|"AT_RISK"|"OFF_TRACK"|"NO_DATA";unit:string;period:{from:string;to:string};lineage:{source:string;computedAt:string;simulatedSource:boolean}}
 |{status:"PERMISSION_REQUIRED";permission:string|null};
export type Kpi={id:string;name:string;status:string;version:number;createdBy:string;
 definition:{name:string;description:string;metricId:string;filters:Record<string,string>;windowDays:number;direction:"INCREASE"|"DECREASE";target:number;warnAt:number|null;per?:{metricId:string;filters:Record<string,string>}};
 metric:Pick<Metric,"id"|"label"|"unit"|"source"|"simulated">|null;result:KpiResult|null};

export function releaseStatusLabel(s:string){
 return({DRAFT:"Draft",IN_REVIEW:"Waiting for independent review",REVIEW_ACCEPTED_NOT_APPLIED:"Approved — not applied yet",APPLIED:"Applied",ROLLED_BACK:"Rolled back",
  REJECTED:"Rejected",CANARY_APPLIED:"Canary applied"} as Record<string,string>)[s]??s.toLowerCase().replace(/_/g," ");
}
export function changeSummary(p:Pick<ConfigPackage,"changes">){
 const settings=Object.entries(p.changes.patch).map(([key,value])=>
  key.replace(/^org\./,"")+": "+JSON.stringify(p.changes.before[key]??null)+" → "+JSON.stringify(value));
 const services=(p.changes.serviceChanges??[]).map((service,index)=>
  service.name+" · "+(service.enabled?"Enable":"Disable")+(index===0?" · Canary":""));
 return [...settings,...services];
}

export function releaseServiceInputs(services:readonly {id:string;version:number;enabled:boolean}[],form:FormData){
 const canary=String(form.get('canary')??'');
 if(!canary&&form.getAll('remaining').length)throw Error('Select a canary service first');
 if(!canary)return [];
 const ids=[...new Set([canary,...form.getAll('remaining').map(String)])];
 return ids.map(id=>{
  const service=services.find(entry=>entry.id===id);
  if(!service)throw Error('A selected service is no longer available');
  return {id,expectedVersion:service.version,enabled:!service.enabled};
 });
}
export function kpiStatusLabel(s:string){
 return({ON_TRACK:"On track",AT_RISK:"At risk",OFF_TRACK:"Off track",NO_DATA:"No data yet (not zero)",PERMISSION_REQUIRED:"You lack access to this source"} as Record<string,string>)[s]??s;
}
export function formatKpiValue(value:number|null,unit:string,currency?:string){
 if(value===null)return "No data";
 if(unit==="minor_currency"){const d=currency?currencyPrecision(currency):2;return (value/10**d).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d})+(currency?" "+currency:"");}
 if(unit==="hours")return value+" h";
 return value.toLocaleString("en-US");
}
/** Display unit of a KPI: money ÷ count stays money, any other ratio is unitless. */
export function kpiUnit(metric:Metric|undefined,per:Metric|undefined){
 if(!per)return metric?.unit??"count";
 return metric?.unit==="minor_currency"&&per.unit!=="minor_currency"?"minor_currency":"ratio";
}
/** Builds the KPI definition body from form values; returns an error message instead of throwing. */
/** Part XV WF75: `per` makes the KPI a ratio of two catalog metrics (shares the currency; target is a plain ratio). */
export function kpiDefinition(f:{name:string;description:string;metricId:string;windowDays:string;direction:string;target:string;warnAt:string;currency:string},metric:Metric|undefined,per?:Metric)
 :{ok:true;value:Record<string,unknown>}|{ok:false;error:string}{
 if(!metric)return{ok:false,error:"Choose a metric"};
 const target=Number(f.target),windowDays=Number(f.windowDays);
 if(!f.name.trim())return{ok:false,error:"Name is required"};
 if(!Number.isFinite(target)||f.target.trim()==="")return{ok:false,error:"Target must be a number"};
 if(!Number.isInteger(windowDays)||windowDays<1||windowDays>366)return{ok:false,error:"Window must be 1–366 days"};
 const warnAt=f.warnAt.trim()===""?null:Number(f.warnAt);
 if(warnAt!==null&&!Number.isFinite(warnAt))return{ok:false,error:"Warning level must be a number"};
 const filters:Record<string,string>={};
 if(metric.filters.includes("currency")){if(!/^[A-Z]{3}$/.test(f.currency))return{ok:false,error:"This metric needs a currency such as USD"};filters.currency=f.currency;}
 const perFilters:Record<string,string>={};
 if(per?.filters.includes("currency")){if(!/^[A-Z]{3}$/.test(f.currency))return{ok:false,error:"This metric needs a currency such as USD"};perFilters.currency=f.currency;}
 const money=metric.unit==="minor_currency"&&per?.unit!=="minor_currency";
 return{ok:true,value:{name:f.name.trim(),description:f.description.trim(),metricId:metric.id,filters,windowDays,direction:f.direction==="DECREASE"?"DECREASE":"INCREASE",
  target:money?Math.round(target*100):target,warnAt:warnAt===null?null:money?Math.round(warnAt*100):warnAt,...(per?{per:{metricId:per.id,filters:perFilters}}:{})}};
}
/** Converts form strings to typed custom field values; empty optional fields are omitted. */
export function fieldValues(defs:readonly FieldDefinition[],form:Record<string,string>){
 const out:Record<string,unknown>={};
 for(const d of defs){
  const raw=(form[d.key]??"").trim();
  if(raw==="")continue;
  out[d.key]=d.fieldType==="NUMBER"?Number(raw):d.fieldType==="BOOLEAN"?raw==="true":raw;
 }
 return out;
}

// Close-out Z5b
export const ownerFieldPermissions={
 CAMPAIGN:'campaign:view',TASK:'tasks:view',EVENT:'events:view',ASSET:'creative:view',LEAD:'leads:view',ENGAGEMENT:'engagements:view',
} as const;
export type OwnerFieldType=keyof typeof ownerFieldPermissions;
export function groupOwnerFields(definitions:readonly FieldDefinition[]){
 const groups=new Map<string,FieldDefinition[]>();
 for(const field of [...definitions].sort((a,b)=>(a.position??100)-(b.position??100)||a.key.localeCompare(b.key))){
  const section=field.sectionLabel??'Additional details';
  const group=groups.get(section)??[];
  group.push(field);
  groups.set(section,group);
 }
 return [...groups];
}
