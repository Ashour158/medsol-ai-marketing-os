import {BadRequestException} from '@nestjs/common';
import {digestOf,validateMarketingContext,validateVoiceProfile,type MarketingContext,type VoiceProfile} from './k6-context.js';
import {finite,str,offline} from './x1-work-planning-domain.js';
// Close-out Z5
import {parseCsv} from './y2-admin-domain.js';

export function voiceEditScopeDigest(
 evidence:{id:string;draftId:string;draftVersion:number;beforeContent:unknown;afterContent:unknown},version:number
){
 return digestOf([evidence.id,version,evidence.draftId,evidence.draftVersion,evidence.beforeContent,evidence.afterContent]);
}

const keys:Record<string,keyof MarketingContext>={
 'company':'companyName','company name':'companyName','description':'description','brand summary':'brandSummary',
 'industries':'industries','countries':'countries','languages':'languages','channels':'channels',
 'regulatory regimes':'regulatoryRegimes','competitors':'competitors','products':'products',
 'audiences':'audiences','goals':'goals','team size':'team','annual budget':'annualBudget',
};
export type ContextField={line:number;field:keyof MarketingContext;value:unknown;source:string};
type ContextEntry={line:number;key:string;value:string|undefined;source:string};
export function extractContext(text:unknown,format:'TEXT'|'CSV'='TEXT'){
 const source=str(text,24000);
 const entries:ContextEntry[]=[];
 if(format==='CSV'){
  const [headers,...rows]=parseCsv(source);
  const columns=headers!.map(header=>header.toLowerCase());
  if(columns.length!==2||!columns.includes('field')||!columns.includes('value'))
   throw new BadRequestException('Company context CSV requires field and value columns');
  if(rows.length>999)throw new BadRequestException('Company context CSV accepts up to 999 data rows');
  const fieldColumn=columns.indexOf('field');
  const valueColumn=columns.indexOf('value');
  for(const [i,row] of rows.entries()){
   const label=row[fieldColumn]!.trim();
   const value=row[valueColumn]!.trim();
   entries.push({line:i+2,key:label.toLowerCase(),value,source:label+': '+value});
  }
 }else{
  let heading='';
  for(const [i,raw] of source.split(/\r?\n/).entries()){
   if(i>=1000)throw new BadRequestException('Maximum 1000 lines');
   const line=raw.trim();
   if(!line)continue;
   const head=line.match(/^#{1,6}\s+(.+)$/);
   if(head){heading=head[1]!.toLowerCase();continue;}
   const pair=line.match(/^([^:]{1,50}):\s*(.+)$/);
   const bullet=line.match(/^[-*]\s+(.+)$/);
   const key=pair?.[1]?.trim().toLowerCase()??(bullet?heading:'');
   entries.push({line:i+1,key,value:pair?.[2]??bullet?.[1],source:line});
  }
 }
 const fields:ContextField[]=[];
 const rejected:{line:number;reason:string}[]=[];
 for(const {line,key,value,source} of entries){
  const field=Object.hasOwn(keys,key)?keys[key]:undefined;
  if(!field||!value){rejected.push({line,reason:'Unrecognized field'});continue;}
  let parsed:unknown=value;
  if(['industries','countries','languages','channels','regulatoryRegimes'].includes(field))parsed=value.split(/[,;]/).map(v=>v.trim()).filter(Boolean);
  if(field==='competitors')parsed=value.split(/[,;]/).map(name=>({name:name.trim(),notes:''}));
  if(field==='products')parsed=value.split(/[,;]/).map(name=>({name:name.trim(),category:'',markets:[]}));
  if(field==='goals')parsed=[{text:value}];
  if(field==='audiences'){rejected.push({line,reason:'Audience type must be set explicitly in the normal wizard'});continue;}
  if(field==='team')parsed={size:Number(value),agencies:[]};
  if(field==='annualBudget'){
   const m=value.match(/^([A-Z]{3})\s+(\d+)$/);
   if(!m){rejected.push({line,reason:'Use ISO currency and amount in minor units'});continue;}
   parsed={currency:m[1],amountMinor:Number(m[2])};
  }
  try{
   const checked=validateMarketingContext({companyName:'Preview', [field]:parsed});
   fields.push({line,field,value:checked[field],source});
  }catch{rejected.push({line,reason:'Invalid value for '+field});}
 }
 return{fields,rejected,...offline};
}
export function selectedContext(fields:ContextField[],selected:number[],base:MarketingContext|null){
 const draft:Record<string,unknown>={...(base??{})};
 const used=new Set<string>();
 for(const f of fields.filter(f=>selected.includes(f.line))){
  if(used.has(f.field)){
   if(!Array.isArray(draft[f.field])||!Array.isArray(f.value))throw new BadRequestException('Choose one value for '+f.field);
   draft[f.field]=[...(draft[f.field] as unknown[]),...f.value];
  }else draft[f.field]=f.value;
  used.add(f.field);
 }
 if(!used.size||selected.some(n=>!fields.some(f=>f.line===n)))throw new BadRequestException('Select valid source lines');
 return validateMarketingContext(draft);
}
export function contextAge(lastReviewedAt:Date|null,now=new Date()){
 return{lastReviewedAt:lastReviewedAt?.toISOString()??null,stale:!lastReviewedAt||now.getTime()-lastReviewedAt.getTime()>180*86400000};
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function voiceGuidelines(profile:VoiceProfile){
 const p=validateVoiceProfile(profile);
 const rows=[['Personality',p.personality],['Preferred words',p.preferredWords.join(', ')],['Banned words',p.bannedWords.join(', ')],
  ['Traits',Object.entries(p.traits).map(([k,v])=>k+': '+v).join('; ')],
  ['Channel tone',Object.entries(p.channelTone).map(([k,v])=>k+': '+v).join('; ')],
  ['Audience tone',Object.entries(p.audienceTone).map(([k,v])=>k+': '+v).join('; ')],
  ['Examples',p.examples.map(e=>'Good: '+e.good+' / Avoid: '+e.bad+' / '+e.note).join('\n')],
  ['Foundation',p.foundation?JSON.stringify(p.foundation):'Not configured']];
 const plain=(s:string)=>s.replace(/[<>]/g,c=>c==='<'?'&lt;':'&gt;');
 return{markdown:'# Approved brand voice\n'+rows.map(([k,v])=>'## '+k+'\n'+plain(v??'')).join('\n\n'),
 html:'<!doctype html><html lang="en"><meta charset="utf-8"><title>Brand voice</title><body><h1>Approved brand voice</h1>'+
 rows.map(([k,v])=>'<h2>'+esc(k??'')+'</h2><p>'+esc(v??'')+'</p>').join('')+'</body></html>',...offline};
}
export function trendBaseline(samples:readonly {at:Date;value:number}[],now=new Date()){
 const sorted=samples.filter(s=>Number.isFinite(s.value)&&s.at<=now).sort((a,b)=>a.at.getTime()-b.at.getTime());
 const latest=sorted.at(-1);
 const history=latest?sorted.filter(s=>s.at<latest.at&&s.at.getTime()>=latest.at.getTime()-90*86400000):[];
 const mean=history.length?history.reduce((n,s)=>n+s.value,0)/history.length:null;
 const sd=mean!==null&&history.length>1?Math.sqrt(history.reduce((n,s)=>n+(s.value-mean)**2,0)/(history.length-1)):null;
 const z=latest&&mean!==null&&sd!==null&&sd>0?(latest.value-mean)/sd:null;
 const previous=latest?sorted.filter(s=>Math.abs(s.at.getTime()-(latest.at.getTime()-364*86400000))<=3*86400000):[];
 return{sampleCount:history.length,latest:latest?.value??null,mean,sd,z,
  rising:history.length>=7&&z!==null&&z>=2,
  seasonalMean:previous.length?previous.reduce((n,s)=>n+s.value,0)/previous.length:null,
  seasonality:previous.length?'Comparable prior-year week':'Insufficient history',
  evidenceLabel:'Estimate from stored observations',...offline};
}
export function reconcileMetric(a:bigint|null,b:bigint|null,tolerance:bigint){
 if(tolerance<0n)throw new BadRequestException('Tolerance must be nonnegative');
 const delta=a===null||b===null?null:a-b;
 return{left:a?.toString()??null,right:b?.toString()??null,delta:delta?.toString()??null,
  tolerance:tolerance.toString(),status:delta===null?'MISSING':(delta<0n?-delta:delta)>tolerance?'DISCREPANCY':'MATCH',...offline};
}
export function conflictFacts(rows:readonly {id:string;authority:number;content:string}[]){
 const map=new Map<string,{id:string;authority:number;value:string}[]>();
 for(const row of rows){
  for(const line of row.content.split(/\r?\n/)){
   const m=line.match(/^([A-Za-z][A-Za-z0-9 _.-]{1,79}):\s*(\S.{0,299})$/);
   if(!m)continue;
   const subject=m[1]!.trim().toLowerCase();
   const entries=map.get(subject)??[];
   entries.push({id:row.id,authority:row.authority,value:m[2]!.trim()});
   map.set(subject,entries);
  }
 }
 return [...map].flatMap(([subject,entries])=>{
  if(new Set(entries.map(e=>e.id)).size<2||new Set(entries.map(e=>e.value.toLowerCase())).size<2)return [];
  const max=Math.max(...entries.map(e=>e.authority));
  const preferred=entries.filter(e=>e.authority===max);
  return[{subject,entries,proposedSourceId:new Set(preferred.map(e=>e.value.toLowerCase())).size===1?preferred[0]!.id:null,
   reviewRequired:true,...offline}];
 });
}
export function rcaTemplate(method:unknown,answers:unknown){
 if(!Array.isArray(answers))throw new BadRequestException('Answer list required');
 const prompts=method==='FIVE_WHYS'?['Why 1','Why 2','Why 3','Why 4','Why 5']:
  method==='FISHBONE'?['People','Process','Equipment','Materials','Measurement','Environment']:null;
 if(!prompts||answers.length!==prompts.length)throw new BadRequestException('Use the selected root cause template');
 return prompts.map((prompt,i)=>({prompt,answer:str(answers[i],1000)}));
}
export function loyaltyJournal(entries:readonly {approvalId:string;kind:string;points:number}[]){
 const journal=entries.flatMap(e=>{
  const points=finite(e.points);
  if(!Number.isSafeInteger(points)||points<=0||!['EARN','REDEEM'].includes(e.kind))throw new BadRequestException('Invalid approved fixture entry');
  return[{approvalId:e.approvalId,account:'MEMBER_POINTS',debit:e.kind==='REDEEM'?points:0,credit:e.kind==='EARN'?points:0},
   {approvalId:e.approvalId,account:'PROGRAM_CLEARING',debit:e.kind==='EARN'?points:0,credit:e.kind==='REDEEM'?points:0}];
 });
 return{journal,debits:journal.reduce((n,e)=>n+e.debit,0),credits:journal.reduce((n,e)=>n+e.credit,0),
  outstandingPoints:journal.filter(e=>e.account==='MEMBER_POINTS').reduce((n,e)=>n+e.credit-e.debit,0),
  synthetic:true,financialLiabilityCreated:false,...offline};
}
