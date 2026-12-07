// Blueprint: WF96
import type {CopilotDraft,CopilotObjectType} from './copilot-skills.js';

/**
 * v2.8 Part XIV WF96 — co-pilot review ("comment on mistakes"). Deterministic checks always run first and
 * need no model. Comments are advisory: they never block, approve or change the reviewed object.
 */
export type Severity='BLOCKER'|'WARNING'|'INFO';
export type ReviewComment={code:string;severity:Severity;field:string;message:string;source:'RULE'|'AI_MODEL';/** Part XV (E13/WF96): a concrete suggested fix; never applied automatically. */fix?:string};
export type ReviewSubject={
 objectType:CopilotObjectType;locale:string|null;
 required:{field:string;value:unknown}[];
 texts:{field:string;text:string}[];
 window:{startField:string;start:string|null;endField:string;end:string|null}|null;
 deadline:{field:string;value:string|null}|null;
 budget:{field:string;amountMinor:number;currency:string|null}|null;
 cta:{field:string;value:string|null}|null;
 link:{field:string;value:string|null}|null;
 consent:{field:string;value:boolean|null}|null;
};
export type ReviewContext={budgetCapMinor:number|null;currency:string|null;approvedClaims:readonly string[];bannedPhrases:readonly string[];
 strategyApproved:boolean;campaignSelected:boolean;today:string;
 /** Part XV: sensitive topics from the approved company context's industry packs. */
 regulatedTopics?:readonly {topic:string;industry:string;reviewer:string;regulated:boolean}[]};

const empty=(v:unknown)=>v===null||v===undefined||(typeof v==='string'&&!v.trim())||(Array.isArray(v)&&!v.length);
const DAY=/^\d{4}-\d{2}-\d{2}/;
const day=(v:string|null)=>v&&DAY.test(v)?v.slice(0,10):null;
const CLAIM=/(\d+(\.\d+)?\s?%|\b(clinically|proven|guarantee[sd]?|cures?|#1|number one|best|safest|fastest|100%|risk[- ]free|no side effects)\b|مضمون|الأفضل|يعالج|مثبت)/i;
const ARABIC=/[؀-ۿ]/g,LATIN=/[A-Za-z]/g;

/** Share of Arabic letters among letters (0..1), or null when there are too few letters to judge. */
export function arabicShare(text:string):number|null{
 const a=(text.match(ARABIC)??[]).length,l=(text.match(LATIN)??[]).length;
 return a+l<12?null:a/(a+l);
}
/** Sentences that read as claims (numbers, superlatives, efficacy words). */
export function claimSentences(text:string):string[]{
 return text.split(/(?<=[.!?؟\n])\s*/).map(s=>s.trim()).filter(s=>s&&CLAIM.test(s));
}
const norm=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu,' ').trim();
export function isApprovedClaim(sentence:string,approved:readonly string[]){
 const n=norm(sentence);
 return approved.some(c=>{const a=norm(c);return a.length>=4&&(n.includes(a)||a.includes(n));});
}

const words=(s:string)=>new Set(norm(s).split(' ').filter(w=>w.length>2));
/** The approved claim sharing the most words with a sentence (at least two), for a suggested fix. Pure. */
export function closestApprovedClaim(sentence:string,approved:readonly string[]):string|null{
 const w=words(sentence);let best:string|null=null,score=1;
 for(const c of approved){const o=[...words(c)].filter(x=>w.has(x)).length;if(o>score){score=o;best=c;}}
 return best;
}
export function deterministicReview(s:ReviewSubject,ctx:ReviewContext):ReviewComment[]{
 const out:ReviewComment[]=[];
 const add=(code:string,severity:Severity,field:string,message:string,fix?:string)=>out.push(fix?{code,severity,field,message,source:'RULE',fix}:{code,severity,field,message,source:'RULE'});
 for(const r of s.required)if(empty(r.value))add('MISSING_FIELD','BLOCKER',r.field,'“'+r.field+'” is empty.');
 if(s.window){
  const st=day(s.window.start),en=day(s.window.end);
  if(!st)add('MISSING_DATE','BLOCKER',s.window.startField,'Start date is missing or not a date.');
  if(!en)add('MISSING_DATE','BLOCKER',s.window.endField,'End date is missing or not a date.');
  if(st&&en&&en<st)add('DATES_REVERSED','BLOCKER',s.window.endField,'End date '+en+' is before start date '+st+'.');
  if(st&&st<ctx.today)add('START_IN_PAST','WARNING',s.window.startField,'Start date '+st+' is in the past.');
 }
 if(s.deadline){
  const d=day(s.deadline.value);
  if(!d)add('MISSING_DATE','BLOCKER',s.deadline.field,'Deadline is missing or not a date.');
  else if(d<ctx.today)add('DEADLINE_PASSED','WARNING',s.deadline.field,'Deadline '+d+' has already passed.');
 }
 if(s.budget){
  if(ctx.budgetCapMinor!==null&&s.budget.amountMinor>ctx.budgetCapMinor)
   add('BUDGET_OVER_CAP','BLOCKER',s.budget.field,'Planned '+s.budget.amountMinor+' exceeds the approved cap of '+ctx.budgetCapMinor+' (minor units'+(ctx.currency?', '+ctx.currency:'')+').');
  if(ctx.campaignSelected&&ctx.budgetCapMinor===null)add('NO_APPROVED_BUDGET','WARNING',s.budget.field,'There is no approved budget cap to compare against.');
  if(ctx.currency&&s.budget.currency&&ctx.currency!==s.budget.currency)
   add('CURRENCY_MISMATCH','WARNING',s.budget.field,'Currency '+s.budget.currency+' differs from the approved plan ('+ctx.currency+').');
 }
 if(ctx.campaignSelected&&!ctx.strategyApproved&&s.objectType!=='STRATEGY')
  add('STRATEGY_NOT_APPROVED','WARNING','campaign','The campaign strategy is not approved yet; this work may change.');
 const banned=ctx.bannedPhrases.map(p=>p.trim()).filter(p=>p.length>=2);
 for(const t of s.texts){
  const low=t.text.toLowerCase();
  for(const p of banned)if(low.includes(p.toLowerCase()))add('OFF_BRAND_PHRASE','WARNING',t.field,'Uses “'+p+'”, which the brand rules ban.','Remove “'+p+'” or replace it with approved brand wording.');
  for(const c of claimSentences(t.text))if(!isApprovedClaim(c,ctx.approvedClaims))
   {const near=closestApprovedClaim(c,ctx.approvedClaims);
   add('UNAPPROVED_CLAIM','BLOCKER',t.field,'“'+(c.length>120?c.slice(0,117)+'…':c)+'” reads as a claim that is not in the approved claims.',
    near?'Use the approved wording: “'+near+'”, or remove the claim.':'Remove the claim, or ask the claims owner to approve it with evidence first.');}
  for(const r of ctx.regulatedTopics??[])if(r.topic.trim().length>=3&&low.includes(r.topic.toLowerCase()))
   add('REGULATED_TOPIC',r.regulated?'BLOCKER':'WARNING',t.field,'Mentions “'+r.topic+'” ('+r.industry+'), a sensitive topic.','Route to '+r.reviewer+' with evidence before use, or remove the mention.');
  const share=arabicShare(t.text),loc=s.locale?.slice(0,2)??null;
  if(loc==='ar'&&share!==null&&share<0.5)add('LANGUAGE_MISMATCH','WARNING',t.field,'The item is Arabic but this text is mostly English.');
  if(loc==='en'&&share!==null&&share>0.5)add('LANGUAGE_MISMATCH','WARNING',t.field,'The item is English but this text is mostly Arabic.');
 }
 if(s.cta&&empty(s.cta.value))add('MISSING_CTA','WARNING',s.cta.field,'There is no call to action.','Add one clear next step, e.g. “Book a consultation” or “Learn more”.');
 if(s.link){
  const v=s.link.value?.trim()??'';
  if(!v)add('MISSING_LINK','WARNING',s.link.field,'There is no destination link.');
  else if(!/^https:\/\/[^\s/$.?#][^\s]*$/i.test(v))add('INVALID_LINK','WARNING',s.link.field,'The link should be a full https:// address.',/^http:\/\//i.test(v)?'Use '+v.replace(/^http:/i,'https:'):'Start the link with https://');
 }
 if(s.consent&&s.consent.value!==true)add('MISSING_CONSENT','BLOCKER',s.consent.field,'Consent wording or a consent basis is missing.');
 const rank={BLOCKER:0,WARNING:1,INFO:2} as const;
 return out.sort((a,b)=>rank[a.severity]-rank[b.severity]);
}

const str=(v:unknown)=>typeof v==='string'?v:v===null||v===undefined?null:String(v);
const rec=(v:unknown)=>(v&&typeof v==='object'&&!Array.isArray(v)?v:{}) as Record<string,unknown>;
const arr=(v:unknown)=>Array.isArray(v)?v:[];
const base=(objectType:CopilotObjectType):ReviewSubject=>({objectType,locale:null,required:[],texts:[],window:null,deadline:null,budget:null,cta:null,link:null,consent:null});

/** Builds a review subject from a stored E06 strategy plan (CampaignStrategy content). */
export function subjectFromStrategyPlan(raw:unknown):ReviewSubject{
 const s=rec(raw),tactics=arr(s.tactics).map(rec),sb=base('STRATEGY');
 sb.required=[{field:'program',value:s.program},{field:'audiences',value:s.audiences},{field:'keyMessages',value:s.keyMessages},{field:'tactics',value:s.tactics}];
 sb.texts=[{field:'positioning',text:str(s.positioning)??''},...arr(s.keyMessages).map((m,i)=>({field:'keyMessages['+i+'].message',text:str(rec(m).message)??''}))];
 const starts=tactics.map(t=>str(t.startDate)).filter(Boolean).sort() as string[],ends=tactics.map(t=>str(t.endDate)).filter(Boolean).sort() as string[];
 sb.window={startField:'tactics.startDate',start:starts[0]??null,endField:'tactics.endDate',end:ends.at(-1)??null};
 tactics.forEach((t,i)=>{const a=day(str(t.startDate)),b=day(str(t.endDate));if(a&&b&&b<a)sb.required.push({field:'tactics['+i+'].endDate',value:null});});
 sb.budget={field:'tactics.budgetMinor',amountMinor:tactics.reduce((t,x)=>t+(Number(x.budgetMinor)||0),0),currency:str(s.currency)};
 return sb;
}
/** Builds a review subject from a co-pilot draft (before it is saved). */
export function subjectFromDraft(d:CopilotDraft):ReviewSubject{
 if(d.kind==='STRATEGY'){
  const sb=base('STRATEGY');
  sb.required=[{field:'objectives',value:d.objectives},{field:'audience',value:d.audience},{field:'messages',value:d.messages},{field:'tactics',value:d.tactics}];
  sb.texts=d.messages.map((m,i)=>({field:'messages['+i+']',text:m}));
  sb.window={startField:'startDate',start:d.startDate||null,endField:'endDate',end:d.endDate||null};
  sb.budget={field:'budgetMinor',amountMinor:d.tactics.reduce((t,x)=>t+x.budgetMinor,0),currency:d.currency};
  return sb;
 }
 if(d.kind==='BRIEF')return subjectFromBrief({title:d.title,details:d.fields});
 if(d.kind==='STORYBOARD')return subjectFromStoryboard({title:d.title,locale:d.locale,shots:d.scenes});
 return subjectFromCopy({channel:d.channel,content:{headline:d.headline,body:d.body,cta:d.cta},link:d.link});
}
export function subjectFromBrief(row:{title:unknown;details:unknown}):ReviewSubject{
 const d=rec(row.details),sb=base('BRIEF');
 sb.required=[{field:'title',value:row.title},...Object.entries(d).filter(([k])=>k!=='mandatories').map(([field,value])=>({field,value}))];
 sb.texts=Object.entries(d).filter(([,v])=>typeof v==='string').map(([field,v])=>({field,text:v as string}));
 const dl=Object.keys(d).find(k=>/deadline|due/i.test(k));
 if(dl)sb.deadline={field:dl,value:str(d[dl])};
 return sb;
}
export function subjectFromStoryboard(sbRaw:unknown):ReviewSubject{
 const v=rec(sbRaw),shots=arr(v.shots).map(rec),sb=base('STORYBOARD');
 sb.locale=str(v.locale);
 sb.required=[{field:'title',value:v.title},{field:'shots',value:v.shots}];
 shots.forEach((s,i)=>{for(const [k,x] of Object.entries(rec(s.fields))){
  if(typeof x==='string')sb.texts.push({field:'shots['+i+'].fields.'+k,text:x});
  else if(Array.isArray(x))sb.texts.push({field:'shots['+i+'].fields.'+k,text:x.filter(y=>typeof y==='string').join('. ')});
 }if(typeof s.caption==='string')sb.texts.push({field:'shots['+i+'].caption',text:s.caption});});
 const end=shots.findIndex(s=>s.template==='END_CARD');
 sb.cta={field:end<0?'shots':'shots['+end+'].fields.cta',value:end<0?null:str(rec(shots[end]!.fields).cta)};
 const total=shots.reduce((t,s)=>t+(Number(s.seconds)||0),0);
 if(shots.length&&total>0&&total<3)sb.required.push({field:'shots.seconds',value:null});
 return sb;
}
export function subjectFromCopy(row:{channel:unknown;content:unknown;link?:string|null}):ReviewSubject{
 const c=rec(row.content),sb=base('COPY');
 sb.required=[{field:'headline',value:c.headline},{field:'body',value:c.body}];
 sb.texts=[{field:'headline',text:str(c.headline)??''},{field:'body',text:str(c.body)??''}];
 sb.locale=(arabicShare((str(c.headline)??'')+' '+(str(c.body)??''))??0)>0.5?'ar':null;
 sb.cta={field:'cta',value:str(c.cta)};
 const body=str(c.body)??'',url=row.link??body.match(/https?:\/\/\S+/)?.[0]??null;
 if(row.channel==='EMAIL'||row.channel==='SOCIAL'||row.channel==='WEB')sb.link={field:'body',value:url};
 if(row.channel==='EMAIL')sb.consent={field:'body',value:/unsubscribe|opt[- ]?out|إلغاء الاشتراك/i.test(body)};
 return sb;
}
export function subjectFromCampaign(row:{name:unknown;status:unknown;brandId:unknown;metadata:unknown}):ReviewSubject{
 const m=rec(row.metadata),sb=base('CAMPAIGN');
 sb.required=[{field:'name',value:row.name},{field:'brandId',value:row.brandId}];
 const st=str(m.startDate),en=str(m.endDate);
 if(st||en)sb.window={startField:'metadata.startDate',start:st,endField:'metadata.endDate',end:en};
 return sb;
}
export function subjectFromAdLaunch(row:{headline:string;body:string;cta:string;destinationUrl:string;currency:string;dailyBudgetMinor:number;
 startsAt:Date;endsAt:Date;audience:unknown}):ReviewSubject{
 const sb=base('AD_LAUNCH'),days=Math.max(1,Math.ceil((row.endsAt.getTime()-row.startsAt.getTime())/86400000));
 sb.required=[{field:'headline',value:row.headline},{field:'body',value:row.body},{field:'audience',value:Object.keys(rec(row.audience)).length?row.audience:null}];
 sb.texts=[{field:'headline',text:row.headline},{field:'body',text:row.body}];
 sb.window={startField:'startsAt',start:row.startsAt.toISOString(),endField:'endsAt',end:row.endsAt.toISOString()};
 sb.budget={field:'dailyBudgetMinor',amountMinor:row.dailyBudgetMinor*days,currency:row.currency};
 sb.cta={field:'cta',value:row.cta};sb.link={field:'destinationUrl',value:row.destinationUrl};
 return sb;
}

/** Banned phrases from approved brand rules ("Never use: a, b" / "Avoid: …" / "Banned: …") plus voice banned words. */
export function bannedPhrasesFrom(rules:readonly string[],voiceBanned:readonly string[]=[]){
 const out=new Set(voiceBanned.map(w=>w.trim()).filter(Boolean));
 for(const r of rules){const m=r.match(/^\s*(never use|avoid|banned|do not say|don't say)\s*:\s*(.+)$/i);if(m)for(const p of m[2]!.split(/[,;،]/))if(p.trim())out.add(p.trim().replace(/^["“']|["”']$/g,''));}
 return[...out];
}

export function buildCritiquePrompt(subject:ReviewSubject,contextBlock:string,rules:readonly ReviewComment[]){
 return['You review internal marketing drafts for mistakes. Reply with JSON only: {"comments":[{"field":"…","severity":"WARNING|INFO","message":"…"}]} (max 8).',
  'Do not repeat these rule findings: '+JSON.stringify(rules.map(r=>r.code+'@'+r.field)),
  'Approved context:\n'+(contextBlock||'(no campaign selected)'),'Item ('+subject.objectType+'):\n'+JSON.stringify(subject.texts.map(t=>({field:t.field,text:t.text.slice(0,600)})))].join('\n\n');
}
/** Model critique is advisory: at most WARNING, bounded length, only known fields. */
export function parseCritique(text:string,subject:ReviewSubject):ReviewComment[]{
 const m=text.match(/\{[\s\S]*\}/);if(!m)return[];
 let v:unknown;try{v=JSON.parse(m[0]);}catch{return[];}
 const fields=new Set([...subject.texts.map(t=>t.field),...subject.required.map(r=>r.field),'general']);
 return arr(rec(v).comments).slice(0,8).map(rec).filter(c=>typeof c.message==='string'&&c.message.trim()).map(c=>({
  code:'MODEL_CRITIQUE',severity:c.severity==='INFO'?'INFO' as const:'WARNING' as const,
  field:typeof c.field==='string'&&fields.has(c.field)?c.field:'general',message:(c.message as string).trim().slice(0,400),source:'AI_MODEL' as const}));
}
