import {BadRequestException} from '@nestjs/common';
import {INDUSTRY_PACKS} from '@medsol/contracts';
import type {MarketingContext} from './k6-context.js';

/**
 * Build-24 K6c — E44 trend radar, WF77 competitor benchmarking, WF47 fast lane.
 * Inputs are observations recorded by people or imported with a named source.
 * Nothing is scraped. Every figure is labelled as an observation or an estimate.
 */
export const TREND_METRICS=['mentions','engagement','searchInterest'] as const;
export const COMPETITOR_METRICS=['postsPerWeek','avgEngagementRate','followers','activeAds','shareOfVoicePct','priceIndex'] as const;
export interface Observation{kind:'TREND'|'COMPETITOR';subject:string;sourceLabel:string;sourceRef:string|null;observedAt:Date;metrics:Record<string,number>;notes:string|null}
export function validateObservation(raw:unknown,now=new Date()):Observation{
 const r=raw as Record<string,unknown>;
 if(!r||typeof r!=='object'||Array.isArray(r))throw new BadRequestException('Observation must be an object');
 const bad=Object.keys(r).filter(k=>!['kind','subject','sourceLabel','sourceRef','observedAt','metrics','notes'].includes(k));
 if(bad.length)throw new BadRequestException('Unknown observation field(s) '+bad.join(', '));
 if(r.kind!=='TREND'&&r.kind!=='COMPETITOR')throw new BadRequestException('kind must be TREND or COMPETITOR');
 const s=(v:unknown,at:string,max:number,req=true)=>{if(v===undefined||v===null||v===''){if(req)throw new BadRequestException(at+' is required');return null;}
  if(typeof v!=='string'||v.trim().length>max)throw new BadRequestException(at+' must be text up to '+max+' characters');return v.trim();};
 const subject=s(r.subject,'subject',120)!,sourceLabel=s(r.sourceLabel,'sourceLabel',120)!;
 if(typeof r.observedAt!=='string'||!/^\d{4}-\d{2}-\d{2}/.test(r.observedAt)||!Number.isFinite(Date.parse(r.observedAt)))throw new BadRequestException('observedAt must be a date');
 const at=new Date(r.observedAt);
 if(at.getTime()>now.getTime()+86400000)throw new BadRequestException('observedAt cannot be in the future');
 const allowed:readonly string[]=r.kind==='TREND'?TREND_METRICS:COMPETITOR_METRICS;
 const m=r.metrics as Record<string,unknown>;
 if(!m||typeof m!=='object'||Array.isArray(m)||!Object.keys(m).length)throw new BadRequestException('metrics required: '+allowed.join(', '));
 const metrics:Record<string,number>={};
 for(const [k,v] of Object.entries(m)){
  if(!allowed.includes(k))throw new BadRequestException('Unknown metric '+k+' for '+r.kind);
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e12)throw new BadRequestException('Metric '+k+' must be a non-negative number');
  if((k==='shareOfVoicePct'||k==='avgEngagementRate')&&v>100)throw new BadRequestException(k+' is a percentage (0–100)');
  metrics[k]=v;
 }
 return{kind:r.kind,subject,sourceLabel,sourceRef:s(r.sourceRef,'sourceRef',500,false),observedAt:at,metrics,notes:s(r.notes,'notes',2000,false)};
}
const SENSITIVE=/\b(death|died|killed|war|attack|disaster|earthquake|flood|tragedy|shooting|outbreak|funeral|crash|scandal|lawsuit)\b|وفاة|حرب|كارثة/i;
const words=(t:string)=>t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2);
/** Trend cards: velocity (last 7 days vs prior 7; with no prior week there is no baseline, so the card is NEW and never RISING, and opens no window), relevance to the approved context, brand safety, window to act. */
export function trendCards(obs:readonly Observation[],ctx:MarketingContext|null,now=new Date()){
 const DAY=86400000,cut1=now.getTime()-7*DAY,cut2=now.getTime()-14*DAY;
 const bySubject=new Map<string,Observation[]>();
 for(const o of obs)if(o.kind==='TREND'){const k=o.subject.toLowerCase();bySubject.set(k,[...(bySubject.get(k)??[]),o]);}
 const vocab=new Set(ctx?[ctx.companyName,ctx.description,ctx.brandSummary,...ctx.products.flatMap(p=>[p.name,p.category]),...ctx.audiences.flatMap(a=>[a.name,a.needs]),
  ...ctx.industries.map(i=>INDUSTRY_PACKS.find(p=>p.id===i)?.label??i)].flatMap(words):[]);
 const sensitiveTopics=ctx?INDUSTRY_PACKS.filter(p=>ctx.industries.includes(p.id)).flatMap(p=>p.sensitiveClaimTopics.map(t=>t.toLowerCase())):[];
 return [...bySubject.values()].map(list=>{
  const subject=list[0]!.subject;
  const sum=(from:number,to:number)=>list.filter(o=>o.observedAt.getTime()>from&&o.observedAt.getTime()<=to).reduce((a,o)=>a+(o.metrics.mentions??o.metrics.searchInterest??0),0);
  const recent=sum(cut1,now.getTime()),prior=sum(cut2,cut1);
  const hasBaseline=prior>0,velocityPct=hasBaseline?Math.round((recent-prior)/prior*100):0;
  const overlap=words(subject+' '+list.map(o=>o.notes??'').join(' ')).filter(w=>vocab.has(w));
  const relevance=ctx?Math.min(100,overlap.length*25):null;
  const flags:string[]=[];
  if(SENSITIVE.test(subject+' '+list.map(o=>o.notes??'').join(' ')))flags.push('SENSITIVE_TOPIC: do not use for promotion; consider respectful or no response.');
  for(const t of sensitiveTopics)if(subject.toLowerCase().includes(t))flags.push('REGULATED_CLAIM_TOPIC: "'+t+'" needs claims review before any content.');
  const windowDays=!hasBaseline?null:velocityPct>=50?3:velocityPct>0?7:null;
  return{subject,observations:list.length,recentVolume:recent,priorVolume:prior,velocityPct,
   hasBaseline,
   status:!hasBaseline?(recent>0?'NEW':'STEADY'):velocityPct>=50?'RISING_FAST':velocityPct>0?'RISING':velocityPct<0?'COOLING':'STEADY',
   relevance,relevanceTerms:[...new Set(overlap)].slice(0,8),safetyFlags:flags,
   actBy:windowDays&&!flags.some(f=>f.startsWith('SENSITIVE'))?new Date(now.getTime()+windowDays*DAY).toISOString().slice(0,10):null,
   sources:[...new Set(list.map(o=>o.sourceLabel))],basis:'RECORDED_OBSERVATIONS' as const};
 }).sort((a,b)=>(b.relevance??0)-(a.relevance??0)||b.velocityPct-a.velocityPct);
}
/** Competitor benchmark: latest observation per competitor vs our own (subject equal to the company name). */
export function competitorBenchmark(obs:readonly Observation[],ownName:string|null){
 const latest=new Map<string,Observation>();
 for(const o of obs)if(o.kind==='COMPETITOR'){const k=o.subject.toLowerCase();const cur=latest.get(k);if(!cur||cur.observedAt<o.observedAt)latest.set(k,o);}
 const own=ownName?latest.get(ownName.toLowerCase())??null:null;
 const rows=[...latest.values()].filter(o=>o!==own).map(o=>{
  const gaps:string[]=[];
  if(own){
   const cmp=(k:string,label:string,pct=false)=>{const a=o.metrics[k],b=own.metrics[k];
    if(a!==undefined&&b!==undefined&&b>0&&a>=b*1.5)gaps.push(label+' is '+(pct?(a-b).toFixed(1)+' points':Math.round((a/b-1)*100)+'%')+' higher than ours');};
   cmp('postsPerWeek','Posting frequency');cmp('avgEngagementRate','Engagement rate',true);cmp('activeAds','Active ads');cmp('shareOfVoicePct','Share of voice',true);
  }
  return{competitor:o.subject,observedAt:o.observedAt.toISOString().slice(0,10),metrics:o.metrics,source:o.sourceLabel,gaps,
   responseIdeas:gaps.map(g=>g.startsWith('Posting')?'Plan a steadier posting cadence in the editorial calendar.':g.startsWith('Engagement')?'Test formats this competitor uses most; review their top posts.':
    g.startsWith('Active ads')?'Review paid coverage for the overlapping audience (proposal only).':'Increase earned and owned reach on the overlapping topics.')};
 });
 return{own:own?{name:own.subject,observedAt:own.observedAt.toISOString().slice(0,10),metrics:own.metrics}:null,competitors:rows,
  note:own?'Compared with your latest own observation.':'Add an observation with your company name as the subject to compare.',basis:'RECORDED_OBSERVATIONS' as const};
}
/** WF47 fast lane: the draft brief generated from a trend card (still a normal reviewed draft). */
export function trendDraftBrief(card:{subject:string;velocityPct:number;relevanceTerms:string[];safetyFlags:string[]},ctx:MarketingContext|null){
 if(card.safetyFlags.some(f=>f.startsWith('SENSITIVE')))throw new BadRequestException('This trend is flagged sensitive; the fast lane is closed. Discuss a respectful response with a reviewer instead.');
 const who=ctx?.audiences[0]?.name??'our audience';
 return ('Timely post connecting the rising topic "'+card.subject+'" to '+(ctx?.companyName??'our brand')+' for '+who+'. '+
  (card.relevanceTerms.length?'Relevant angles: '+card.relevanceTerms.join(', ')+'. ':'')+'Be factual; no unsupported claims; link to existing approved content where possible.').slice(0,1000);
}
