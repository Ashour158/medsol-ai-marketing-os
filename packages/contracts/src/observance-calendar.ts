import { OBSERVANCE_CATALOG, type Industry, type LunarCalendar, type Observance, type ObservanceCategory, type ObservanceRule, type ObservanceSensitivity } from './observance-catalog.js';
import { isIndustryId, type IndustryId } from './industry-packs.js';

/**
 * Marketing-moments search over the observance catalog (and optional tenant
 * entries). Pure and deterministic: no network, no clock reads unless `asOf`
 * is omitted, no writes. Output is planning evidence; it never schedules,
 * drafts or publishes anything.
 */
export type DateCertainty=
 /** fixed civil date or deterministic rule */ 'EXACT'|
 /** computed from a lunar/lunisolar calendar; local authorities may shift it by ±1 day */ 'ESTIMATED';
export interface ObservanceOccurrence{
 observanceId:string;name:string;category:ObservanceCategory;
 startDate:string;endDate:string;durationDays:number;
 countries:'GLOBAL'|readonly string[];industries:readonly Industry[];
 sensitivity:ObservanceSensitivity;authority:string;
 dateCertainty:DateCertainty;certaintyNote:string|null;
 /** Suggested date to start preparing content (startDate − leadDays). */
 prepStartDate:string;leadDays:number;
 relevance:number;matchedBecause:readonly string[];
 note:string|null;guidance:string;
 source:'PLATFORM_CATALOG'|'TENANT_CUSTOM';
}
export interface UndatedObservance{observanceId:string;name:string;countries:'GLOBAL'|readonly string[];reason:string}
export interface ObservanceSearchInput{
 from:string;to:string;
 countries?:readonly string[];industries?:readonly string[];
 categories?:readonly string[];query?:string;
 /** Include GLOBAL observances when filtering by country (default true). */
 includeGlobal?:boolean;
 /** Hide SOMBER observances from promotional planning views (default false: shown with guidance). */
 excludeSomber?:boolean;
 custom?:readonly Observance[];
 limit?:number;
}
export interface ObservanceSearchResult{
 from:string;to:string;occurrences:ObservanceOccurrence[];undated:UndatedObservance[];
 totalMatched:number;truncated:boolean;catalogSize:number;
 schedulesCreated:false;externalEffectsAuthorized:false;
}

const DAY=86400000;
const CATEGORIES:readonly ObservanceCategory[]=['NATIONAL','RELIGIOUS','CULTURAL','COMMERCIAL','AWARENESS','PROFESSIONAL'];
const DEFAULT_LEAD:Record<ObservanceCategory,number>={NATIONAL:21,RELIGIOUS:30,CULTURAL:21,COMMERCIAL:45,AWARENESS:21,PROFESSIONAL:14};
const GUIDANCE:Record<ObservanceSensitivity,string>={
 CELEBRATORY:'Celebratory tone and promotions are generally acceptable; respect local norms.',
 AWARENESS:'Lead with education or the cause; avoid hard selling and back any claim with evidence.',
 RESPECTFUL:'Respectful greeting or reflection only; do not trivialise the religious or national meaning.',
 SOMBER:'Remembrance or sensitive day: no promotions, discounts or jokes; human review before any post.'
};
const ymd=(t:number)=>new Date(t).toISOString().slice(0,10);
const utc=(y:number,m:number,d:number)=>Date.UTC(y,m-1,d);
const parseDate=(s:string)=>{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;
 const t=Date.parse(s+'T00:00:00Z');
 return Number.isFinite(t)&&ymd(t)===s?t:NaN;
};

/** Anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function westernEaster(year:number):number{
 const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),
  g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,
  m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
 return utc(year,month,day);
}
/** Meeus Julian algorithm, converted to Gregorian (valid 1900–2099: +13 days). */
export function orthodoxEaster(year:number):number{
 const a=year%4,b=year%7,c=year%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,
  month=Math.floor((d+e+114)/31),day=((d+e+114)%31)+1;
 return utc(year,month,day)+13*DAY;
}

const formatters=new Map<LunarCalendar,Intl.DateTimeFormat>();
const lunarIndex=new Map<string,Map<string,number[]>>();
function lunarFormatter(cal:LunarCalendar){
 let f=formatters.get(cal);
 if(!f){f=new Intl.DateTimeFormat('en-u-ca-'+cal,{timeZone:'UTC',month:cal==='hebrew'?'long':'numeric',day:'numeric'});formatters.set(cal,f);}
 return f;
}
/** Gregorian dates in `year` whose lunar month/day matches, built once per calendar-year. */
function lunarDates(cal:LunarCalendar,year:number,month:string,day:number):number[]{
 const key=cal+':'+year;
 let index=lunarIndex.get(key);
 if(!index){
  index=new Map();
  const f=lunarFormatter(cal);
  for(let t=utc(year,1,1);t<utc(year+1,1,1);t+=DAY){
   const parts=f.formatToParts(new Date(t));
   const m=parts.find(p=>p.type==='month')?.value,d=parts.find(p=>p.type==='day')?.value;
   if(!m||!d)continue;
   const k=m+'/'+d;
   const list=index.get(k)??[];list.push(t);index.set(k,list);
  }
  if(lunarIndex.size>64)lunarIndex.clear();
  lunarIndex.set(key,index);
 }
 // Hebrew leap years have Adar I/Adar II; feasts in "Adar" fall in Adar II then.
 const hits=index.get(month+'/'+day)??(cal==='hebrew'&&month==='Adar'?index.get('Adar II/'+day):undefined)??[];
 return [...hits];
}
function nthWeekday(year:number,month:number,weekday:number,n:number):number{
 if(n>0){
  const first=utc(year,month,1),shift=(weekday-new Date(first).getUTCDay()+7)%7;
  const t=first+(shift+(n-1)*7)*DAY;
  return new Date(t).getUTCMonth()===month-1?t:NaN;
 }
 const last=utc(year,month+1,0),shift=(new Date(last).getUTCDay()-weekday+7)%7;
 return last-shift*DAY;
}
/** Start dates (UTC midnight) of a rule within one Gregorian year. */
export function ruleDatesForYear(rule:ObservanceRule,year:number):number[]{
 switch(rule.kind){
  case 'FIXED':{const t=utc(year,rule.month,rule.day);return new Date(t).getUTCDate()===rule.day?[t]:[];}
  case 'NTH_WEEKDAY':{const t=nthWeekday(year,rule.month,rule.weekday,rule.nth);return Number.isFinite(t)?[t+(rule.offsetDays??0)*DAY]:[];}
  case 'WEEKDAY_ON_OR_BEFORE':{const t=utc(year,rule.month,rule.day);return[t-((new Date(t).getUTCDay()-rule.weekday+7)%7)*DAY];}
  case 'LAST_DAY_OF_MONTH':return[utc(year,rule.month+1,0)];
  case 'WHOLE_MONTH':return[utc(year,rule.month,1)];
  case 'EASTER':return[(rule.tradition==='WESTERN'?westernEaster(year):orthodoxEaster(year))+rule.offsetDays*DAY];
  case 'LUNAR':return lunarDates(rule.calendar,year,rule.month,rule.day);
  case 'SOURCE_REQUIRED':return[];
 }
}
function durationFor(o:Observance,start:number):number{
 if(o.rule.kind==='WHOLE_MONTH'){const d=new Date(start);return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();}
 if(o.endsBefore){
  const y=new Date(start).getUTCFullYear();
  const next=[...ruleDatesForYear(o.endsBefore,y),...ruleDatesForYear(o.endsBefore,y+1)].filter(t=>t>start).sort((a,b)=>a-b)[0];
  if(next!==undefined&&next-start<=60*DAY)return Math.round((next-start)/DAY);
 }
 return o.durationDays??1;
}
const lunarNote=(o:Observance)=>{
 if(o.rule.kind!=='LUNAR')return null;
 if(o.rule.calendar==='islamic-umalqura')return 'Umm al-Qura estimate; local moon sighting or official announcement can move it by ±1 day.';
 if(o.rule.calendar==='hebrew')return 'Begins at sundown the evening before the listed date.';
 if(o.rule.calendar==='chinese')return 'Chinese calendar; Vietnamese/Korean observance can occasionally differ by one day.';
 return 'Solar Hijri calendar; the exact moment follows the March equinox.';
};
const normCountry=(c:string)=>c.trim().toUpperCase();
const fold=(s:string)=>s.toLocaleLowerCase('en').normalize('NFKD').replace(/[̀-ͯ]/g,'');

/** Validate a tenant-defined observance before it is accepted into a search. */
export function validateCustomObservance(raw:unknown):Observance{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid custom observance');
 const o=raw as Observance;
 if(typeof o.id!=='string'||!/^[a-z0-9-]{3,64}$/.test(o.id)||typeof o.name!=='string'||o.name.trim().length<3||o.name.length>120)
  throw Error('Custom observance requires id and name');
 if(!CATEGORIES.includes(o.category))throw Error('Invalid custom observance category');
 if(!(o.countries==='GLOBAL'||(Array.isArray(o.countries)&&o.countries.length>0&&o.countries.length<=60&&o.countries.every(c=>typeof c==='string'&&/^[A-Z]{2}$/.test(c)))))
  throw Error('Invalid custom observance countries');
 if(!Array.isArray(o.industries)||o.industries.length===0||o.industries.some(i=>i!=='ALL'&&!isIndustryId(i)))
  throw Error('Invalid custom observance industries');
 if(!['CELEBRATORY','AWARENESS','RESPECTFUL','SOMBER'].includes(o.sensitivity))throw Error('Invalid custom observance sensitivity');
 const r=o.rule as ObservanceRule|undefined;
 const okMonth=(m:unknown)=>Number.isInteger(m)&&(m as number)>=1&&(m as number)<=12;
 const ok=r&&((r.kind==='FIXED'&&okMonth(r.month)&&Number.isInteger(r.day)&&r.day>=1&&r.day<=31)||
  (r.kind==='NTH_WEEKDAY'&&okMonth(r.month)&&Number.isInteger(r.weekday)&&r.weekday>=0&&r.weekday<=6&&[1,2,3,4,5,-1].includes(r.nth))||
  (r.kind==='WHOLE_MONTH'&&okMonth(r.month))||(r.kind==='LAST_DAY_OF_MONTH'&&okMonth(r.month)));
 if(!ok)throw Error('Custom observances support FIXED, NTH_WEEKDAY, WHOLE_MONTH and LAST_DAY_OF_MONTH rules');
 if(o.durationDays!==undefined&&(!Number.isInteger(o.durationDays)||o.durationDays<1||o.durationDays>31))throw Error('Invalid custom observance duration');
 if(o.leadDays!==undefined&&(!Number.isInteger(o.leadDays)||o.leadDays<0||o.leadDays>180))throw Error('Invalid custom observance lead time');
 const {endsBefore:_ignored,...safe}=o;
 return{...safe,authority:typeof o.authority==='string'&&o.authority.trim()?o.authority.slice(0,120):'Tenant-defined'};
}

export function searchObservances(input:ObservanceSearchInput):ObservanceSearchResult{
 const from=parseDate(input.from),to=parseDate(input.to);
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<from||to-from>400*DAY)
  throw Error('Observance search needs from/to dates (YYYY-MM-DD) spanning at most 400 days');
 const y0=new Date(from).getUTCFullYear(),y1=new Date(to).getUTCFullYear();
 if(y0<1900||y1>2099)throw Error('Observance search supports years 1900–2099');
 const countries=[...new Set((input.countries??[]).map(normCountry))];
 if(countries.length>60||countries.some(c=>!/^[A-Z]{2}$/.test(c)))throw Error('Countries must be ISO 3166-1 alpha-2 codes');
 const industries=[...new Set(input.industries??[])];
 if(industries.length>22||industries.some(i=>!isIndustryId(i)))throw Error('Unknown industry filter');
 const categories=[...new Set(input.categories??[])];
 if(categories.some(c=>!CATEGORIES.includes(c as ObservanceCategory)))throw Error('Unknown observance category');
 const query=(input.query??'').trim();
 if(query.length>100)throw Error('Search query too long');
 const terms=fold(query).split(/\s+/).filter(Boolean);
 const limit=input.limit??500;
 if(!Number.isInteger(limit)||limit<1||limit>1000)throw Error('Invalid result limit');
 const custom=(input.custom??[]).map(validateCustomObservance);
 if(custom.length>200)throw Error('Too many custom observances');
 const includeGlobal=input.includeGlobal!==false;

 const matched:ObservanceOccurrence[]=[];const undated:UndatedObservance[]=[];
 const sources:[Observance,'PLATFORM_CATALOG'|'TENANT_CUSTOM'][]=[
  ...OBSERVANCE_CATALOG.map(o=>[o,'PLATFORM_CATALOG'] as [Observance,'PLATFORM_CATALOG']),
  ...custom.map(o=>[o,'TENANT_CUSTOM'] as [Observance,'TENANT_CUSTOM'])];
 const seen=new Set<string>();
 for(const [o,source] of sources){
  const key=source+':'+o.id;
  if(seen.has(key))throw Error('Duplicate observance id '+o.id);
  seen.add(key);
  const why:string[]=[];let score=0;
  if(categories.length&&!categories.includes(o.category))continue;
  if(input.excludeSomber&&o.sensitivity==='SOMBER')continue;
  if(countries.length){
   if(o.countries==='GLOBAL'){if(!includeGlobal)continue;score+=1;why.push('global observance');}
   else{const hit=o.countries.filter(c=>countries.includes(c));if(!hit.length)continue;score+=3;why.push('country '+hit.join(', '));}
  }
  if(industries.length){
   const hit=o.industries.filter(i=>i!=='ALL'&&industries.includes(i as IndustryId));
   if(hit.length){score+=3;why.push('industry '+hit.join(', '));}
   else if(o.industries.includes('ALL')){score+=1;why.push('relevant to all industries');}
   else continue;
  }
  if(terms.length){
   const hay=fold([o.name,o.id,o.authority,o.category,...(o.aliases??[]),...(o.countries==='GLOBAL'?['global']:o.countries)].join(' '));
   if(!terms.every(t=>hay.includes(t)))continue;
   score+=2;why.push('matches "'+query+'"');
  }
  if(o.rule.kind==='SOURCE_REQUIRED'){undated.push({observanceId:o.id,name:o.name,countries:o.countries,reason:o.rule.reason});continue;}
  for(let y=y0-1;y<=y1;y++){
   for(const start of ruleDatesForYear(o.rule,y)){
    const duration=durationFor(o,start),end=start+(duration-1)*DAY;
    if(end<from||start>to)continue;
    const lead=o.leadDays??(o.rule.kind==='WHOLE_MONTH'?45:DEFAULT_LEAD[o.category]);
    matched.push({observanceId:o.id,name:o.name,category:o.category,startDate:ymd(start),endDate:ymd(end),durationDays:duration,
     countries:o.countries,industries:o.industries,sensitivity:o.sensitivity,authority:o.authority,
     dateCertainty:o.rule.kind==='LUNAR'&&o.rule.calendar!=='hebrew'&&o.rule.calendar!=='persian'?'ESTIMATED':'EXACT',
     certaintyNote:lunarNote(o),prepStartDate:ymd(start-lead*DAY),leadDays:lead,relevance:score,
     matchedBecause:why.length?why:['in date range'],note:o.note??null,guidance:GUIDANCE[o.sensitivity],source});
   }
  }
 }
 matched.sort((a,b)=>a.startDate.localeCompare(b.startDate)||b.relevance-a.relevance||a.name.localeCompare(b.name));
 return{from:input.from,to:input.to,occurrences:matched.slice(0,limit),undated,totalMatched:matched.length,
  truncated:matched.length>limit,catalogSize:OBSERVANCE_CATALOG.length,schedulesCreated:false,externalEffectsAuthorized:false};
}

const icsEscape=(s:string)=>s.replace(/[\\;,]/g,m=>'\\'+m).replace(/\r?\n/g,'\\n');
/** RFC 5545 all-day events for import into Google/Outlook/Apple calendars. */
export function observancesToIcs(occurrences:readonly ObservanceOccurrence[],calendarName='Marketing moments'):string{
 const stamp='20260101T000000Z';
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Marketing OS//Observance Calendar//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:'+icsEscape(calendarName)];
 for(const o of occurrences){
  const endExclusive=ymd(Date.parse(o.endDate+'T00:00:00Z')+DAY);
  lines.push('BEGIN:VEVENT','UID:'+o.observanceId+'-'+o.startDate+'@marketing-os','DTSTAMP:'+stamp,
   'DTSTART;VALUE=DATE:'+o.startDate.replace(/-/g,''),'DTEND;VALUE=DATE:'+endExclusive.replace(/-/g,''),
   'SUMMARY:'+icsEscape(o.name),
   'DESCRIPTION:'+icsEscape([o.category+' · '+o.authority,o.dateCertainty==='ESTIMATED'?'Estimated date: '+(o.certaintyNote??''):'','Prep from '+o.prepStartDate,o.guidance,o.note??''].filter(Boolean).join('\n')),
   'CATEGORIES:'+o.category,'TRANSP:TRANSPARENT','END:VEVENT');
 }
 lines.push('END:VCALENDAR');
 return lines.join('\r\n')+'\r\n';
}
