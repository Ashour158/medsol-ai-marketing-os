import {createHash} from 'node:crypto';
import {parseWorkControl,type WorkControl} from './wf54-work-control.js';
export const DAG_SERIES='DAG_RECURRING_SERIES';
export const dagRecurringConfigured=()=>process.env.MARKETING_DAG_RECURRING_ENABLED==='true'&&process.env.MARKETING_BRAIN_WORKER_ENABLED==='true'&&process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED==='true'&&process.env.MARKETING_AI_REASONING_ENABLED!=='true';
const DAY=86400000;
const rec=(v:unknown):Record<string,unknown>=>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid recurring workflow contract');
 return v as Record<string,unknown>;
};
const utc=(v:unknown)=>{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw Error('Canonical UTC start required');
 return v;
};
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export type Recurrence={firstAt:string;intervalDays:number;count:number;windowMinutes:number};
export function parseRecurrence(raw:unknown):Recurrence|null{
 if(raw===undefined)return null;
 const v=rec(raw);
 if(Object.keys(v).length!==4||!['firstAt','intervalDays','count','windowMinutes'].every(k=>Object.hasOwn(v,k)))throw Error('Exact bounded recurrence fields required');
 const firstAt=utc(v.firstAt);
 const {intervalDays,count,windowMinutes}=v;
 if(typeof intervalDays!=='number'||!Number.isSafeInteger(intervalDays)||intervalDays<1||intervalDays>7||
    typeof count!=='number'||!Number.isSafeInteger(count)||count<2||count>7||
    typeof windowMinutes!=='number'||!Number.isSafeInteger(windowMinutes)||windowMinutes<5||windowMinutes>720)throw Error('Require 2-7 occurrences, 1-7 UTC days, 5-720 minute windows');
 return{firstAt,intervalDays,count,windowMinutes};
}
export function recurrenceWindows(r:Recurrence,now?:Date){
 const first=Date.parse(r.firstAt);
 const windows=Array.from({length:r.count},(_,i)=>({notBefore:new Date(first+i*r.intervalDays*DAY).toISOString(),expiresAt:new Date(first+i*r.intervalDays*DAY+r.windowMinutes*60000).toISOString()}));
 if(now&&(first<now.getTime()||Date.parse(windows.at(-1)!.expiresAt)>now.getTime()+30*DAY))throw Error('Recurring series must start in the future and finish within 30 days');
 return windows;
}
export const seriesIdFor=(org:string,blueprintId:string,key:string)=>'dag-series-'+hash(['wf54-series-v1',org,blueprintId,key]);
export const ownerSubjectDigest=(org:string,subject:string)=>'sha256:'+hash(['wf54-owner-binding-v1',org,subject]);
export const occurrenceKey=(seriesId:string,index:number)=>'dag-occ-'+hash([seriesId,index]);
export type SeriesGrant={schema:'medsol.wf54-recurring.v1';seriesId:string;ownerId:string;ownerSubjectDigest:string;blueprintId:string;deploymentId:string;releaseDigest:string;revision:number;objective:string;market:string;knowledgeMode:string;agentPins:Record<string,number>;recurrence:Recurrence;workControl:WorkControl|null;digest:string};
const canonical=(g:Omit<SeriesGrant,'digest'>,org:string)=>[g.schema,org,g.seriesId,g.ownerId,g.ownerSubjectDigest,g.blueprintId,g.deploymentId,g.releaseDigest,g.revision,g.objective,g.market,g.knowledgeMode,Object.entries(g.agentPins).sort(([a],[b])=>a<b?-1:a>b?1:0),parseRecurrence(g.recurrence),parseWorkControl(g.workControl??undefined)];
export function sealSeries(org:string,g:Omit<SeriesGrant,'digest'>):SeriesGrant{return{...g,digest:'sha256:'+hash(canonical(g,org))};}
export function readSeries(org:string,raw:unknown,id:string):SeriesGrant{
 const g=rec(raw) as unknown as SeriesGrant;
 if(g.schema!=='medsol.wf54-recurring.v1'||g.seriesId!==id||!g.ownerId||!/^sha256:[a-f0-9]{64}$/.test(g.ownerSubjectDigest)||!g.blueprintId||!g.deploymentId||!/^sha256:[a-f0-9]{64}$/.test(g.releaseDigest)||!Number.isSafeInteger(g.revision)||g.revision<1||
    typeof g.objective!=='string'||typeof g.market!=='string'||!['DISABLED','CITATIONS_REQUIRED'].includes(g.knowledgeMode)||
    !g.agentPins||Object.values(g.agentPins).some(v=>!Number.isSafeInteger(v)||v<1)||g.digest!==sealSeries(org,g).digest)throw Error('Invalid recurring series evidence');
 return g;
}
export function occurrenceControl(g:SeriesGrant,index:number):WorkControl{
 const w=recurrenceWindows(g.recurrence)[index];
 if(!w)throw Error('Invalid recurring occurrence index');
 return parseWorkControl({schema:'medsol.wf54-work-control.v1',startWindow:w,deadlines:g.workControl?.deadlines??[],...(g.workControl?.assignments?.length?{assignments:g.workControl.assignments}:{})})!;
}
export function matchesOccurrence(org:string,g:SeriesGrant,raw:unknown,correlationId:string,causationId:string|null){
 try{
  const i=rec(raw),p=rec(i.recurrence);
  const index=p.index;
  if(typeof index!=='number'||!Number.isSafeInteger(index)||index<0||index>=g.recurrence.count)return false;
  const key=occurrenceKey(g.seriesId,index);
  return g.seriesId===causationId&&p.schema===g.schema&&p.seriesId===g.seriesId&&p.digest===g.digest&&i.requestedBy===g.ownerId&&i.blueprintId===g.blueprintId&&i.deploymentId===g.deploymentId&&i.releaseDigest===g.releaseDigest&&i.revision===g.revision&&i.requestKey===key&&i.objective===g.objective&&i.market===g.market&&i.knowledgeMode===g.knowledgeMode&&i.offlineOnly===true&&i.externalEffectsAuthorized===false&&i.outputPinRequired===true&&
   JSON.stringify(Object.entries(rec(i.agentPins)).sort())===JSON.stringify(Object.entries(g.agentPins).sort())&&
   JSON.stringify(parseWorkControl(i.workControl))===JSON.stringify(occurrenceControl(g,index))&&
   correlationId==='r3g-'+hash(['medsol-r3g-run-v1',org,g.blueprintId,key]);
 }catch{return false;}
}
