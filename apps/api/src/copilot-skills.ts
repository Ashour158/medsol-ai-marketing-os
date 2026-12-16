// Blueprint: WF96
import {BadRequestException} from '@nestjs/common';
import {STRATEGY_CHANNELS,type CampaignStrategy} from './campaign-strategy.js';
import {ALLOCATION_METHOD,allocateBudget,currencyMinorExponent} from './budget-allocation.js';

/**
 * v2.8 Part XIV WF96 — marketing co-pilot skills (pure). The co-pilot only prepares structured drafts;
 * saving goes through the owning services and never approves, submits, publishes, sends or spends.
 */
export const COPILOT_SKILLS=['STRATEGY','BRIEF','STORYBOARD','COPY','REVIEW'] as const;
export type CopilotSkill=typeof COPILOT_SKILLS[number];
export const COPILOT_OBJECT_TYPES=['STRATEGY','BRIEF','STORYBOARD','COPY','CAMPAIGN','AD_LAUNCH'] as const;
export type CopilotObjectType=typeof COPILOT_OBJECT_TYPES[number];
export const GUIDED_LABEL='Guided mode (no AI provider)';

export type Question={key:string;question:string;kind:'text'|'list'|'number'|'date'|'choice';options?:readonly string[]};
export const SKILL_QUESTIONS:Record<Exclude<CopilotSkill,'REVIEW'>,readonly Question[]>={
 STRATEGY:[
  {key:'objectives',question:'What are the campaign objectives? (separate with ; or new lines)',kind:'list'},
  {key:'audience',question:'Who is the primary audience, and what do we know about them?',kind:'text'},
  {key:'messages',question:'What key messages should the campaign carry? (separate with ;)',kind:'list'},
  {key:'channels',question:'Which channels should we use? ('+STRATEGY_CHANNELS.join(', ')+')',kind:'list'},
  {key:'budget',question:'What is the total budget in major units (e.g. 50000)?',kind:'number'},
  {key:'currency',question:'Which currency (ISO code such as EGP or SAR)?',kind:'text'},
  {key:'startDate',question:'When does the campaign start? (YYYY-MM-DD)',kind:'date'},
  {key:'endDate',question:'When does it end? (YYYY-MM-DD)',kind:'date'},
 ],
 BRIEF:[
  {key:'title',question:'What is a short title for this brief?',kind:'text'},
  {key:'objective',question:'What should this work achieve?',kind:'text'},
  {key:'audience',question:'Who is it for?',kind:'text'},
  {key:'keyMessage',question:'What is the single key message?',kind:'text'},
  {key:'deliverables',question:'Which deliverables are needed (formats, sizes, languages)?',kind:'text'},
  {key:'deadline',question:'What is the deadline? (YYYY-MM-DD)',kind:'date'},
  {key:'mandatories',question:'Any mandatories (logos, legal lines, consent wording, links)?',kind:'text'},
 ],
 STORYBOARD:[
  {key:'title',question:'What is the video title?',kind:'text'},
  {key:'locale',question:'Which language: en or ar?',kind:'choice',options:['en','ar']},
  {key:'headline',question:'What is the opening line viewers should see?',kind:'text'},
  {key:'benefits',question:'List two to five benefits to show (separate with ;)',kind:'list'},
  {key:'cta',question:'What is the call to action at the end?',kind:'text'},
  {key:'durationSeconds',question:'How long should the video be, in seconds (6-60)?',kind:'number'},
 ],
 COPY:[
  {key:'channel',question:'Which channel is the copy for? (SOCIAL, EMAIL, WEB, PRINT, INTERNAL)',kind:'choice',options:['SOCIAL','EMAIL','WEB','PRINT','INTERNAL']},
  {key:'message',question:'What is the main message?',kind:'text'},
  {key:'cta',question:'What should the reader do (call to action)?',kind:'text'},
  {key:'link',question:'Which link should the copy point to? (or "none")',kind:'text'},
 ],
};

const INTENTS:readonly [CopilotSkill,RegExp][]=[
 ['REVIEW',/\b(review|check|mistake|critique|comment on|audit)\b|راجع|مراجعة|أخطاء/i],
 ['STORYBOARD',/\b(storyboard|video|scenes?|motion|reel)\b|فيديو|مشاهد/i],
 ['BRIEF',/\bbrief\b|موجز|بريف/i],
 ['COPY',/\b(copy|caption|headline|post|email text|ad text)\b|نص|كابشن/i],
 ['STRATEGY',/\b(strategy|plan|objectives?|budget split|tactics?)\b|استراتيجية|خطة/i],
];
/** Detects the skill from free text; null when nothing matches (the user is then asked to choose). */
export function detectSkill(text:string):CopilotSkill|null{
 for(const [skill,re] of INTENTS)if(re.test(text))return skill;
 return null;
}
export function parseSkill(raw:unknown):CopilotSkill{
 if(typeof raw!=='string'||!(COPILOT_SKILLS as readonly string[]).includes(raw))throw new BadRequestException('skill: one of '+COPILOT_SKILLS.join(', '));
 return raw as CopilotSkill;
}

/** Removes things that look like credentials before any text reaches a prompt or the transcript. */
export function redactSecrets(text:string):string{
 return text
  .replace(/\b(sk|pk|rk)-[A-Za-z0-9_-]{12,}\b/g,'[redacted]')
  .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi,'Bearer [redacted]')
  .replace(/\b(AKIA|ASIA)[A-Z0-9]{16}\b/g,'[redacted]')
  .replace(/\b(api[_-]?key|token|secret|password|passwd)\s*[:=]\s*\S+/gi,'$1=[redacted]')
  .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/g,'[redacted]')
  .replace(/\b[a-f0-9]{40,}\b/gi,'[redacted]');
}

export type Answers=Record<string,string>;
const splitList=(v:string)=>v.split(/[;\n]|،/).map(s=>s.trim()).filter(Boolean);
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const validDay=(v:string)=>DAY.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;

/** Validates one guided answer; returns the normalised value or an error message to show the user. */
export function acceptAnswer(q:Question,raw:string):{ok:true;value:string}|{ok:false;error:string}{
 const v=raw.trim();
 if(!v)return{ok:false,error:'Please give an answer.'};
 if(v.length>2000)return{ok:false,error:'Please keep the answer under 2000 characters.'};
 if(q.kind==='number'){const n=Number(v.replace(/[,\s]/g,''));return Number.isFinite(n)&&n>=0?{ok:true,value:String(n)}:{ok:false,error:'Please give a number.'};}
 if(q.kind==='date')return validDay(v)?{ok:true,value:v}:{ok:false,error:'Please give a date as YYYY-MM-DD.'};
 if(q.kind==='choice'){const m=q.options?.find(o=>o.toLowerCase()===v.toLowerCase());return m?{ok:true,value:m}:{ok:false,error:'Please choose one of: '+(q.options??[]).join(', ')};}
 if(q.kind==='list')return splitList(v).length?{ok:true,value:splitList(v).join('; ')}:{ok:false,error:'Please list at least one item.'};
 return{ok:true,value:v};
}
export function nextQuestion(skill:Exclude<CopilotSkill,'REVIEW'>,answers:Answers):Question|null{
 return SKILL_QUESTIONS[skill].find(q=>!answers[q.key])??null;
}

/** Prefills answers from the approved campaign context so the user is not asked what is already approved. */
export function prefillFromContext(skill:Exclude<CopilotSkill,'REVIEW'>,ctx:{strategy:{objectives:string[];audience:string;messages:string[];budgetCapMinor?:number;currency?:string}|null}|null):Answers{
 const s=ctx?.strategy;if(!s)return{};
 const a:Answers={};
 if(skill==='STRATEGY'){
  if(s.objectives.length)a.objectives=s.objectives.join('; ');
  if(s.audience)a.audience=s.audience;
  if(s.messages.length)a.messages=s.messages.join('; ');
  if(s.currency)a.currency=s.currency;
 }else if(skill==='BRIEF'){
  if(s.objectives[0])a.objective=s.objectives[0];
  if(s.audience)a.audience=s.audience;
  if(s.messages[0])a.keyMessage=s.messages[0];
 }else if(skill==='COPY'){
  if(s.messages[0])a.message=s.messages[0];
 }else if(s.messages[0])a.headline=s.messages[0].slice(0,60);
 return a;
}

export type StrategyDraft={kind:'STRATEGY';objectives:string[];audience:string;messages:string[];currency:string;budgetMinor:number;startDate:string;endDate:string;
 tactics:{name:string;channel:string;objective:string;budgetMinor:number;
  kpi:{name:string;target:number;unit:string;basis:{method:string;assumption:string}}}[];budgetSplit:{channel:string;percent:number;amountMinor:number}[]};
export type BriefDraft={kind:'BRIEF';title:string;fields:{objective:string;audience:string;keyMessage:string;deliverables:string;deadline:string;mandatories:string}};
export type StoryboardDraft={kind:'STORYBOARD';title:string;locale:string;scenes:{id:string;template:'TITLE'|'FEATURE_LIST'|'END_CARD';seconds:number;fields:Record<string,unknown>}[];totalSeconds:number};
export type CopyDraft={kind:'COPY';channel:string;headline:string;body:string;cta:string;link:string|null};
export type CopilotDraft=StrategyDraft|BriefDraft|StoryboardDraft|CopyDraft;

/** Splits a total across channels deterministically (whole minor units, remainder to the first channel). */
export function splitBudget(totalMinor:number,channels:readonly string[]){
 if(!channels.length)return[];
 const each=Math.floor(totalMinor/channels.length),rest=totalMinor-each*channels.length;
 return channels.map((channel,i)=>({channel,amountMinor:each+(i===0?rest:0),percent:Math.round(((each+(i===0?rest:0))/(totalMinor||1))*1000)/10}));
}
const clip=(s:string,max:number)=>s.length>max?s.slice(0,max-1).trimEnd()+'…':s;

export function buildDraft(skill:Exclude<CopilotSkill,'REVIEW'>,a:Answers):CopilotDraft{
 if(skill==='STRATEGY'){
  const channels=[...new Set(splitList(a.channels??'').map(c=>c.toUpperCase()).filter(c=>(STRATEGY_CHANNELS as readonly string[]).includes(c)))];
  const use=channels.length?channels:['SOCIAL'];
  const currency=(a.currency??'EGP').toUpperCase(),budgetMinor=Math.round(Number(a.budget??0)*10**currencyMinorExponent(currency)),objectives=splitList(a.objectives??'');
  // Part XVII (XVII.3): the split comes from the allocator, so the display split and the tactics cannot disagree.
  // splitBudget stays as the equal-split fallback for a plan the allocator cannot place.
  const allocation=allocateBudget({totalMinor:budgetMinor,currency,channels:use,objective:objectives[0]??''});
  const allocated=new Map(allocation.allocations.map(x=>[x.channel,x]));
  const split=allocation.unplannable?splitBudget(budgetMinor,use):allocation.allocations.map(x=>({channel:x.channel,amountMinor:x.amountMinor,percent:x.sharePct}));
  return{kind:'STRATEGY',objectives,audience:a.audience??'',messages:splitList(a.messages??''),currency,budgetMinor,
   startDate:a.startDate??'',endDate:a.endDate??'',budgetSplit:split,
   tactics:split.map(s=>{const x=allocated.get(s.channel);
    return{name:s.channel.charAt(0)+s.channel.slice(1).toLowerCase()+' activation',channel:s.channel,objective:objectives[0]??'Support the campaign objective',budgetMinor:s.amountMinor,
     kpi:x?{name:x.kpi.name,target:x.kpi.target,unit:x.kpi.unit,basis:{method:ALLOCATION_METHOD,assumption:x.basis.assumption}}
      :{name:'Reach',target:0,unit:'people',basis:{method:ALLOCATION_METHOD,assumption:'No allocation was possible: '+(allocation.reason??'the plan could not be allocated')}}};})};
 }
 if(skill==='BRIEF')return{kind:'BRIEF',title:a.title??'Campaign brief',fields:{objective:a.objective??'',audience:a.audience??'',keyMessage:a.keyMessage??'',
  deliverables:a.deliverables??'',deadline:a.deadline??'',mandatories:a.mandatories??''}};
 if(skill==='STORYBOARD'){
  const total=Math.min(60,Math.max(6,Number(a.durationSeconds??15)||15));
  const benefits=splitList(a.benefits??'').slice(0,5).map(b=>clip(b,50));
  while(benefits.length<2)benefits.push(benefits.length?'Learn more':'Trusted care');
  const first=Math.max(2,Math.round(total*0.25*2)/2),last=Math.max(2,Math.round(total*0.2*2)/2),mid=Math.min(20,Math.max(3,total-first-last));
  const scenes:StoryboardDraft['scenes']=[
   {id:'s1-title',template:'TITLE',seconds:Math.min(20,first),fields:{title:clip(a.headline??a.title??'Title',60)}},
   {id:'s2-benefits',template:'FEATURE_LIST',seconds:mid,fields:{heading:clip(a.title??'Why it matters',50),items:benefits}},
   {id:'s3-end',template:'END_CARD',seconds:Math.min(20,last),fields:{cta:clip(a.cta??'Learn more',40)}},
  ];
  return{kind:'STORYBOARD',title:clip(a.title??'Storyboard',120),locale:a.locale==='ar'?'ar':'en',scenes,totalSeconds:scenes.reduce((t,s)=>t+s.seconds,0)};
 }
 const link=a.link&&!/^none$/i.test(a.link)?a.link:null,message=a.message??'';
 return{kind:'COPY',channel:a.channel??'SOCIAL',headline:clip(message.split(/[.!?]/)[0]??message,180),body:clip(message+(link?'\n'+link:''),4000),cta:clip(a.cta??'Learn more',180),link};
}

const slug=(s:string,i:number)=>{const b=s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,30);return /^[a-z0-9][a-z0-9-]{1,39}$/.test(b+'-'+(i+1))?b+'-'+(i+1):'tactic-'+(i+1);};
const pad=(s:string,min:number,fallback:string)=>s.trim().length>=min?s.trim():fallback;
/** Maps a strategy draft onto the E06 CampaignStrategy owner shape (validated by the owner on save). */
export function toCampaignStrategy(d:StrategyDraft,capMinor:number|null,today=new Date()):CampaignStrategy{
 const start=d.startDate,end=d.endDate;
 if(!validDay(start)||!validDay(end))throw new BadRequestException('The draft needs a start and end date before it can be saved');
 // Part XVII (XVII.3): a plan whose every tactic carries the allocator's basis is the deterministic allocation;
 // anything else came from a model response that passed schema validation. The label is what a reviewer reads.
 const tactics=d.tactics.slice(0,30).map((t,i)=>({id:slug(t.name,i),name:clip(pad(t.name,2,'Tactic '+(i+1)),120),channel:t.channel as CampaignStrategy['tactics'][number]['channel'],
  objective:clip(pad(t.objective,5,'Support the campaign objective'),300),startDate:start,endDate:end,budgetMinor:t.budgetMinor,
  kpi:{name:clip(pad(t.kpi?.name??'',2,'Reach'),80),target:Number.isFinite(t.kpi?.target)?t.kpi.target:0,unit:clip(pad(t.kpi?.unit??'',1,'people'),20),
   ...(t.kpi?.basis?{basis:{method:clip(t.kpi.basis.method,64),assumption:clip(pad(t.kpi.basis.assumption,3,'Planning assumption'),300)}}:{})}}));
 const allocated=tactics.every(t=>t.kpi.basis?.method===ALLOCATION_METHOD);
 const unplannable=tactics.some(t=>t.kpi.target<=0);
 const basisLines=[...new Set(tactics.map(t=>t.kpi.basis?.assumption).filter((a):a is string=>!!a))];
 const assumptions=basisLines.length?basisLines:['No allocation basis was recorded with this draft'];
 const rationale=clip('Allocated by planning weight with a stated assumption per channel. An equal split by channel count and a manual split were both rejected because neither explains the number behind each line. Assumptions: '+assumptions.join('; '),1000);
 return{program:clip(pad(d.objectives[0]??'',2,'Campaign program'),120),
  positioning:clip(pad(d.messages.join(' · '),10,'Positioning to be refined with the team'),1000),currency:d.currency,budgetCapMinor:capMinor,
  method:{allocation:unplannable?'UNPLANNABLE':ALLOCATION_METHOD,version:'1',source:allocated?'DETERMINISTIC':'MODEL',assumptions,confidence:unplannable?'LOW':allocated?'MEDIUM':'LOW'},
  audiences:[{name:clip(pad(d.audience,2,'Primary audience'),120),insight:clip(pad(d.audience,5,'Insight to be confirmed'),500)}],
  keyMessages:(d.messages.length?d.messages:['Key message to be confirmed']).slice(0,10).map(m=>({message:clip(pad(m,5,'Key message to be confirmed'),300),proofPoint:null})),
  tactics,
  scenarios:[
   {kind:'BASE',assumptions:['Planning assumption: the prior cost per unit holds'],expectedOutcome:'The KPI target is reached for the planned budget',probability:0.6},
   {kind:'UPSIDE',assumptions:['Planning assumption: cost per unit lands below the prior'],expectedOutcome:'More of the objective for the same budget',probability:0.25},
   {kind:'DOWNSIDE',assumptions:['Planning assumption: cost per unit lands above the prior'],expectedOutcome:'Less of the objective for the same budget',probability:0.15}],
  decisions:[{id:'budget-allocation',question:'How is the budget split across channels?',options:['Equal split','Prior-weighted ('+ALLOCATION_METHOD+')','Manual'],
   chosen:'Prior-weighted ('+ALLOCATION_METHOD+')',rationale,decidedOn:today.toISOString().slice(0,10)}],risks:[]};
}
/** Maps a storyboard draft onto the M1 motion storyboard owner shape. */
export function toMotionStoryboard(d:StoryboardDraft){
 return{version:1,title:d.title,locale:d.locale,formats:['PORTRAIT'],style:{background:'#0f172a',surface:'#1e293b',text:'#f8fafc',accent:'#38bdf8'},music:null,
  shots:d.scenes.map(s=>({id:s.id,template:s.template,seconds:s.seconds,fields:s.fields}))};
}
/** Maps a brief draft onto a work-service request's required fields (matching by name, then by meaning). */
export function toBriefDetails(d:BriefDraft,required:readonly string[]){
 const f=d.fields as Record<string,string>,details:Record<string,string>={},missing:string[]=[];
 const syn:Record<string,string>={goal:'objective',objective:'objective',audience:'audience',target:'audience',message:'keyMessage',keymessage:'keyMessage',
  deliverables:'deliverables',formats:'deliverables',deadline:'deadline',duedate:'deadline',date:'deadline',mandatories:'mandatories',notes:'mandatories'};
 for(const r of required){
  const k=r.toLowerCase().replace(/[^a-z]/g,''),src=f[r]??f[syn[k]??'']??'';
  if(src.trim())details[r]=src.trim();else missing.push(r);
 }
 return{details,missing};
}

/** Prompt for a model-assisted draft. Context is the approved-only campaign block; user text is redacted. */
export function buildSkillPrompt(skill:Exclude<CopilotSkill,'REVIEW'>,answers:Answers,contextBlock:string,userText:string){
 return['You are an internal marketing co-pilot. You only prepare drafts for human review; you never approve, publish, send or spend.',
  'Use only approved context below. Do not invent claims, prices or statistics. Reply with one JSON object only.',
  'Skill: '+skill,'Approved context:\n'+(contextBlock||'(no campaign selected)'),
  'Answers so far: '+redactSecrets(JSON.stringify(answers)),'Latest user message: '+redactSecrets(userText).slice(0,2000),
  'JSON shape: '+JSON.stringify(buildDraft(skill,{}))].join('\n\n');
}
/** Accepts a model draft only when it keeps the deterministic shape; otherwise the guided draft is used. */
export function parseModelDraft(skill:Exclude<CopilotSkill,'REVIEW'>,text:string,fallback:CopilotDraft):CopilotDraft|null{
 const m=text.match(/\{[\s\S]*\}/);if(!m)return null;
 let v:unknown;try{v=JSON.parse(m[0]);}catch{return null;}
 if(!v||typeof v!=='object'||Array.isArray(v)||(v as {kind?:unknown}).kind!==skill)return null;
 const o=v as Record<string,unknown>,f=fallback as unknown as Record<string,unknown>;
 for(const k of Object.keys(f))if(typeof o[k]!==typeof f[k]||Array.isArray(o[k])!==Array.isArray(f[k]))return null;
 return Object.fromEntries(Object.keys(f).map(k=>[k,o[k]])) as unknown as CopilotDraft;
}

export type CopilotState={skill:CopilotSkill|null;answers:Answers;pendingKey:string|null;draft:CopilotDraft|null};
export const initialState=(skill:CopilotSkill|null=null):CopilotState=>({skill,answers:{},pendingKey:null,draft:null});
export function parseState(raw:unknown):CopilotState{
 const o=(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{}) as Record<string,unknown>;
 const skill=typeof o.skill==='string'&&(COPILOT_SKILLS as readonly string[]).includes(o.skill)?o.skill as CopilotSkill:null;
 const answers=o.answers&&typeof o.answers==='object'&&!Array.isArray(o.answers)?Object.fromEntries(Object.entries(o.answers).filter(([,v])=>typeof v==='string')) as Answers:{};
 return{skill,answers,pendingKey:typeof o.pendingKey==='string'?o.pendingKey:null,draft:o.draft&&typeof o.draft==='object'?o.draft as CopilotDraft:null};
}
export type TurnResult={state:CopilotState;reply:string;draft:CopilotDraft|null;question:Question|null;runReview:boolean};
const CHOOSE='What would you like to do? I can build a strategy, write a brief, build a storyboard, draft copy, or review a draft or campaign for mistakes.';

/**
 * Deterministic guided turn (used with or without a model): records the answer to the pending question, asks the next
 * missing one, and builds the structured draft once every answer is in. "field: value" edits a finished draft.
 */
export function guidedTurn(state:CopilotState,text:string,opts:{skill?:CopilotSkill|null;prefill?:Answers}={}):TurnResult{
 const t=text.trim();
 if(/^(start over|restart|reset|ابدأ من جديد)$/i.test(t))return{state:initialState(),reply:CHOOSE,draft:null,question:null,runReview:false};
 const detected=detectSkill(t),chosen=opts.skill??null;
 const switched=(chosen&&chosen!==state.skill)||(!state.pendingKey&&!state.draft&&detected&&detected!==state.skill)?(chosen??detected):null;
 const skill=switched??state.skill??detected;
 if(!skill)return{state,reply:CHOOSE,draft:null,question:null,runReview:false};
 if(skill==='REVIEW')return{state:{...state,skill},reply:'Running the review checks.',draft:null,question:null,runReview:true};
 const qs=SKILL_QUESTIONS[skill];
 let answers:Answers={...(opts.prefill??{}),...(switched?{}:state.answers)};
 let error:string|null=null;
 if(!switched&&state.skill===skill){
  const pending=state.pendingKey?qs.find(q=>q.key===state.pendingKey):undefined;
  const edit=t.match(/^([A-Za-z]+)\s*[:=]\s*([\s\S]+)$/),editQ=edit?qs.find(q=>q.key.toLowerCase()===edit[1]!.toLowerCase()):undefined;
  const q=editQ??pending,value=editQ?edit![2]!:t;
  if(q){const r=acceptAnswer(q,value);if(r.ok)answers={...answers,[q.key]:r.value};else error=r.error;}
 }
 const next=nextQuestion(skill,answers);
 if(next)return{state:{skill,answers,pendingKey:next.key,draft:null},reply:(error?error+' ':'')+next.question,draft:null,question:next,runReview:false};
 const draft=buildDraft(skill,answers);
 return{state:{skill,answers,pendingKey:null,draft},reply:(error?error+' ':'')+'Here is the draft. Review it, change any answer with "field: value", or choose Save as draft. Saving never submits or publishes.',draft,question:null,runReview:false};
}
