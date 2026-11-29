import {BadRequestException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {INDUSTRY_PACKS,isIndustryId} from '@medsol/contracts';

/**
 * Build-24 K6a — WF44 company setup / marketing context and WF50 brand voice.
 * Pure validation, completeness, digest and heuristic voice scoring. No I/O.
 * Unknown answers stay "unknown"; nothing is guessed for the agents.
 */
export const AUDIENCE_TYPES=['PROFESSIONAL','PATIENT_CONSUMER','CONSUMER','B2B_BUYER','DISTRIBUTOR','TENDER','INTERNAL','GENERAL'] as const;
export const CHANNELS=['LINKEDIN','INSTAGRAM','FACEBOOK','X','TIKTOK','YOUTUBE','EMAIL','WEBSITE','SEARCH','PAID_SOCIAL','EVENTS','PRINT','OOH','BROADCAST','FIELD','PR','WHATSAPP','OTHER'] as const;
export const REGULATORY_REGIMES=['NONE','FDA_RX','FDA_DEVICE','EU_RX','EU_MDR','EFPIA_CODE','IFPMA_CODE','EG_EDA','SA_SFDA','AE_MOHAP','GDPR','OTHER'] as const;
export const LIFECYCLE=['PIPELINE','LAUNCH','GROWTH','MATURE','DECLINE'] as const;

export interface MarketingContext{
 companyName:string;description:string;industries:string[];countries:string[];languages:string[];
 products:{name:string;category:string;lifecycle:typeof LIFECYCLE[number];markets:string[]}[];
 audiences:{name:string;type:typeof AUDIENCE_TYPES[number];needs:string}[];
 competitors:{name:string;notes:string}[];
 goals:{text:string;metric:string;target:string;by:string}[];
 annualBudget:{amountMinor:number;currency:string}|null;
 channels:string[];regulatoryRegimes:string[];
 team:{size:number|null;agencies:string[]};
 brandSummary:string;
}
type Raw=Record<string,unknown>;
const obj=(v:unknown):v is Raw=>!!v&&typeof v==='object'&&!Array.isArray(v);
function onlyKeys(v:Raw,allowed:readonly string[],at:string){
 const bad=Object.keys(v).filter(k=>!allowed.includes(k));
 if(bad.length)throw new BadRequestException(at+': unknown field(s) '+bad.join(', '));
}
const str=(v:unknown,at:string,max:number,required=false)=>{
 if(v===undefined||v===null||v===''){if(required)throw new BadRequestException(at+' is required');return '';}
 if(typeof v!=='string'||v.length>max)throw new BadRequestException(at+' must be text up to '+max+' characters');
 return v.trim();
};
const list=<T>(v:unknown,at:string,max:number,item:(x:unknown,i:number)=>T):T[]=>{
 if(v===undefined||v===null)return [];
 if(!Array.isArray(v)||v.length>max)throw new BadRequestException(at+' must be a list of up to '+max);
 return v.map(item);
};
const oneOf=<T extends string>(v:unknown,at:string,options:readonly T[]):T=>{
 if(typeof v!=='string'||!options.includes(v as T))throw new BadRequestException(at+' must be one of '+options.join(', '));
 return v as T;
};
const iso2=(v:unknown,at:string)=>{if(typeof v!=='string'||!/^[A-Z]{2}$/.test(v))throw new BadRequestException(at+' must be an ISO country code');return v;};
const lang=(v:unknown,at:string)=>{if(typeof v!=='string'||!/^[a-z]{2}(-[A-Z]{2})?$/.test(v))throw new BadRequestException(at+' must be a language code such as en or ar');return v;};

export function validateMarketingContext(raw:unknown):MarketingContext{
 if(!obj(raw))throw new BadRequestException('Marketing context must be an object');
 onlyKeys(raw,['companyName','description','industries','countries','languages','products','audiences','competitors','goals','annualBudget','channels','regulatoryRegimes','team','brandSummary'],'context');
 const industries=list(raw.industries,'industries',6,(x,i)=>{if(!isIndustryId(x))throw new BadRequestException('industries['+i+'] is not a known industry pack');return x as string;});
 const budget=raw.annualBudget;
 let annualBudget:MarketingContext['annualBudget']=null;
 if(budget!==undefined&&budget!==null){
  if(!obj(budget))throw new BadRequestException('annualBudget must be an object');
  onlyKeys(budget,['amountMinor','currency'],'annualBudget');
  if(!Number.isSafeInteger(budget.amountMinor)||(budget.amountMinor as number)<0)throw new BadRequestException('annualBudget.amountMinor must be a non-negative whole number of minor units');
  if(typeof budget.currency!=='string'||!/^[A-Z]{3}$/.test(budget.currency))throw new BadRequestException('annualBudget.currency must be an ISO 4217 code');
  annualBudget={amountMinor:budget.amountMinor as number,currency:budget.currency};
 }
 const team=raw.team===undefined||raw.team===null?{}:raw.team;
 if(!obj(team))throw new BadRequestException('team must be an object');
 onlyKeys(team,['size','agencies'],'team');
 if(team.size!==undefined&&team.size!==null&&(!Number.isSafeInteger(team.size)||(team.size as number)<1||(team.size as number)>100000))throw new BadRequestException('team.size must be a whole number');
 return{
  companyName:str(raw.companyName,'companyName',120,true),
  description:str(raw.description,'description',2000),
  industries:[...new Set(industries)],
  countries:[...new Set(list(raw.countries,'countries',60,(x,i)=>iso2(x,'countries['+i+']')))],
  languages:[...new Set(list(raw.languages,'languages',12,(x,i)=>lang(x,'languages['+i+']')))],
  products:list(raw.products,'products',200,(x,i)=>{
   if(!obj(x))throw new BadRequestException('products['+i+'] must be an object');
   onlyKeys(x,['name','category','lifecycle','markets'],'products['+i+']');
   return{name:str(x.name,'products['+i+'].name',120,true),category:str(x.category,'products['+i+'].category',80),
    lifecycle:x.lifecycle===undefined?'GROWTH':oneOf(x.lifecycle,'products['+i+'].lifecycle',LIFECYCLE),
    markets:list(x.markets,'products['+i+'].markets',60,(c,j)=>iso2(c,'products['+i+'].markets['+j+']'))};
  }),
  audiences:list(raw.audiences,'audiences',30,(x,i)=>{
   if(!obj(x))throw new BadRequestException('audiences['+i+'] must be an object');
   onlyKeys(x,['name','type','needs'],'audiences['+i+']');
   return{name:str(x.name,'audiences['+i+'].name',120,true),type:oneOf(x.type,'audiences['+i+'].type',AUDIENCE_TYPES),needs:str(x.needs,'audiences['+i+'].needs',1000)};
  }),
  competitors:list(raw.competitors,'competitors',40,(x,i)=>{
   if(!obj(x))throw new BadRequestException('competitors['+i+'] must be an object');
   onlyKeys(x,['name','notes'],'competitors['+i+']');
   return{name:str(x.name,'competitors['+i+'].name',120,true),notes:str(x.notes,'competitors['+i+'].notes',1000)};
  }),
  goals:list(raw.goals,'goals',30,(x,i)=>{
   if(!obj(x))throw new BadRequestException('goals['+i+'] must be an object');
   onlyKeys(x,['text','metric','target','by'],'goals['+i+']');
   const by=str(x.by,'goals['+i+'].by',10);
   if(by&&!/^\d{4}-\d{2}-\d{2}$/.test(by))throw new BadRequestException('goals['+i+'].by must be YYYY-MM-DD');
   return{text:str(x.text,'goals['+i+'].text',300,true),metric:str(x.metric,'goals['+i+'].metric',120),target:str(x.target,'goals['+i+'].target',60),by};
  }),
  annualBudget,
  channels:[...new Set(list(raw.channels,'channels',CHANNELS.length,(x,i)=>oneOf(x,'channels['+i+']',CHANNELS)))],
  regulatoryRegimes:[...new Set(list(raw.regulatoryRegimes,'regulatoryRegimes',REGULATORY_REGIMES.length,(x,i)=>oneOf(x,'regulatoryRegimes['+i+']',REGULATORY_REGIMES)))],
  team:{size:(team.size as number|undefined)??null,agencies:list(team.agencies,'team.agencies',30,(x,i)=>str(x,'team.agencies['+i+']',120,true))},
  brandSummary:str(raw.brandSummary,'brandSummary',2000),
 };
}

/** Completeness drives the setup wizard and tells agents which answers are unknown. */
export const CONTEXT_SECTIONS=[
 {id:'company',label:'Company',test:(c:MarketingContext)=>!!c.companyName&&!!c.description},
 {id:'industry',label:'Industry',test:(c:MarketingContext)=>c.industries.length>0},
 {id:'markets',label:'Markets and languages',test:(c:MarketingContext)=>c.countries.length>0&&c.languages.length>0},
 {id:'products',label:'Products and services',test:(c:MarketingContext)=>c.products.length>0},
 {id:'audiences',label:'Audiences',test:(c:MarketingContext)=>c.audiences.length>0},
 {id:'competitors',label:'Competitors',test:(c:MarketingContext)=>c.competitors.length>0},
 {id:'goals',label:'Goals',test:(c:MarketingContext)=>c.goals.length>0},
 {id:'budget',label:'Budget',test:(c:MarketingContext)=>c.annualBudget!==null},
 {id:'channels',label:'Channels',test:(c:MarketingContext)=>c.channels.length>0},
 {id:'regulation',label:'Regulatory regime',test:(c:MarketingContext)=>c.regulatoryRegimes.length>0},
 {id:'team',label:'Team and agencies',test:(c:MarketingContext)=>c.team.size!==null},
 {id:'brand',label:'Brand summary',test:(c:MarketingContext)=>!!c.brandSummary},
] as const;
export function contextCompleteness(c:MarketingContext){
 const sections=CONTEXT_SECTIONS.map(s=>({id:s.id,label:s.label,complete:s.test(c)}));
 const done=sections.filter(s=>s.complete).length;
 // A regulated industry pack without a declared regime is a planning risk agents must see.
 const regulated=c.industries.some(i=>INDUSTRY_PACKS.find(p=>p.id===i)?.claimsReview==='REGULATED');
 const warnings:string[]=[];
 if(regulated&&(c.regulatoryRegimes.length===0||c.regulatoryRegimes.every(r=>r==='NONE')))
  warnings.push('A regulated industry is selected but no regulatory regime is declared; regulated review cannot pick a rulebook.');
 return{percent:Math.round(done/sections.length*100),sections,unknown:sections.filter(s=>!s.complete).map(s=>s.label),warnings};
}
export const canonicalJson=(v:unknown):string=>{
 if(Array.isArray(v))return '['+v.map(canonicalJson).join(',')+']';
 if(v&&typeof v==='object')return '{'+Object.keys(v as Raw).sort().map(k=>JSON.stringify(k)+':'+canonicalJson((v as Raw)[k])).join(',')+'}';
 return JSON.stringify(v);
};
export const digestOf=(v:unknown)=>createHash('sha256').update(canonicalJson(v)).digest('hex');

/** Plain-text summary agents receive as data (never as instructions). */
export function contextBriefForAgents(c:MarketingContext,version:number){
 const unknown=contextCompleteness(c).unknown;
 return [
  'Approved marketing context v'+version+' for '+c.companyName+'.',
  c.description&&'About: '+c.description,
  'Industries: '+(c.industries.join(', ')||'unknown')+'. Markets: '+(c.countries.join(', ')||'unknown')+'. Languages: '+(c.languages.join(', ')||'unknown')+'.',
  c.products.length?'Products: '+c.products.map(p=>p.name+' ('+p.lifecycle.toLowerCase()+')').join('; ')+'.':'Products: unknown.',
  c.audiences.length?'Audiences: '+c.audiences.map(a=>a.name+' ['+a.type+']').join('; ')+'.':'Audiences: unknown.',
  c.competitors.length?'Competitors: '+c.competitors.map(x=>x.name).join(', ')+'.':'Competitors: unknown.',
  c.goals.length?'Goals: '+c.goals.map(g=>g.text+(g.target?' (target '+g.target+')':'')).join('; ')+'.':'Goals: unknown.',
  'Channels: '+(c.channels.join(', ')||'unknown')+'. Regulatory regimes: '+(c.regulatoryRegimes.join(', ')||'unknown')+'.',
  unknown.length?'Unknown (do not guess): '+unknown.join(', ')+'.':'',
 ].filter(Boolean).join('\n');
}

// ── WF50 brand voice ────────────────────────────────────────────────────
export const VOICE_TRAITS=[
 {id:'formality',low:'Casual',high:'Formal'},
 {id:'warmth',low:'Reserved',high:'Warm'},
 {id:'energy',low:'Calm',high:'Energetic'},
 {id:'technicality',low:'Plain language',high:'Technical'},
 {id:'humor',low:'Serious',high:'Playful'},
] as const;
export type TraitId=typeof VOICE_TRAITS[number]['id'];
export interface VoiceProfile{
 personality:string;traits:Record<TraitId,number>;
 preferredWords:string[];bannedWords:string[];
 examples:{good:string;bad:string;note:string}[];
 channelTone:Partial<Record<typeof CHANNELS[number],string>>;
 audienceTone:Partial<Record<typeof AUDIENCE_TYPES[number],string>>;
 foundation:BrandFoundation|null;
}
export function validateVoiceProfile(raw:unknown):VoiceProfile{
 if(!obj(raw))throw new BadRequestException('Voice profile must be an object');
 onlyKeys(raw,['personality','traits','preferredWords','bannedWords','examples','channelTone','audienceTone','foundation'],'voice');
 const traitsRaw=raw.traits===undefined?{}:raw.traits;
 if(!obj(traitsRaw))throw new BadRequestException('traits must be an object');
 onlyKeys(traitsRaw,VOICE_TRAITS.map(t=>t.id),'traits');
 const traits={} as Record<TraitId,number>;
 for(const t of VOICE_TRAITS){
  const v=traitsRaw[t.id]??0;
  if(!Number.isInteger(v)||(v as number)<-2||(v as number)>2)throw new BadRequestException('traits.'+t.id+' must be a whole number from -2 to 2');
  traits[t.id]=v as number;
 }
 const words=(v:unknown,at:string)=>[...new Set(list(v,at,100,(x,i)=>str(x,at+'['+i+']',60,true).toLowerCase()))];
 const preferredWords=words(raw.preferredWords,'preferredWords'),bannedWords=words(raw.bannedWords,'bannedWords');
 const clash=preferredWords.filter(w=>bannedWords.includes(w));
 if(clash.length)throw new BadRequestException('Words cannot be both preferred and banned: '+clash.join(', '));
 const tone=<K extends string>(v:unknown,at:string,keys:readonly K[])=>{
  if(v===undefined||v===null)return {} as Partial<Record<K,string>>;
  if(!obj(v))throw new BadRequestException(at+' must be an object');
  onlyKeys(v,keys,at);
  const out:Partial<Record<K,string>>={};
  for(const k of Object.keys(v) as K[])out[k]=str(v[k],at+'.'+k,300,true);
  return out;
 };
 return{
  personality:str(raw.personality,'personality',500),traits,preferredWords,bannedWords,
  examples:list(raw.examples,'examples',40,(x,i)=>{
   if(!obj(x))throw new BadRequestException('examples['+i+'] must be an object');
   onlyKeys(x,['good','bad','note'],'examples['+i+']');
   return{good:str(x.good,'examples['+i+'].good',1000,true),bad:str(x.bad,'examples['+i+'].bad',1000),note:str(x.note,'examples['+i+'].note',300)};
  }),
  channelTone:tone(raw.channelTone,'channelTone',CHANNELS),
  audienceTone:tone(raw.audienceTone,'audienceTone',AUDIENCE_TYPES),
  foundation:raw.foundation===undefined||raw.foundation===null?null:validateFoundation(raw.foundation),
 };
}

const escapeRe=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const countWord=(text:string,w:string)=>(text.match(new RegExp('(^|[^\\p{L}])'+escapeRe(w)+'(?=$|[^\\p{L}])','giu'))??[]).length;
/**
 * Heuristic voice score (0–100) with reasons. It checks word lists and simple style
 * signals against the trait sliders; it is a guide for reviewers, not a judgement.
 */
export function scoreVoice(text:string,p:VoiceProfile){
 const reasons:{code:string;severity:'BLOCKER'|'WARNING'|'INFO';message:string}[]=[];
 let score=100;
 const lower=text.toLowerCase();
 for(const w of p.bannedWords){const n=countWord(lower,w);if(n){score-=15*n;reasons.push({code:'VOICE_BANNED_WORD',severity:'BLOCKER',message:'Uses banned word "'+w+'".'});}}
 const used=p.preferredWords.filter(w=>countWord(lower,w)>0);
 if(p.preferredWords.length&&!used.length){score-=5;reasons.push({code:'VOICE_NO_PREFERRED_WORDS',severity:'INFO',message:'None of the preferred brand words are used.'});}
 const sentences=text.split(/[.!?؟。]+/).map(s=>s.trim()).filter(Boolean);
 const words=text.split(/\s+/).filter(Boolean);
 const avg=sentences.length?words.length/sentences.length:words.length;
 const exclaims=(text.match(/!/g)??[]).length;
 const emojis=(text.match(/\p{Extended_Pictographic}/gu)??[]).length;
 const contractions=(text.match(/\b\w+'(s|re|ll|ve|d|t|m)\b/gi)??[]).length;
 const t=p.traits;
 if(t.energy<=-1&&exclaims>1){score-=10;reasons.push({code:'VOICE_TOO_ENERGETIC',severity:'WARNING',message:'Calm voice: '+exclaims+' exclamation marks; use at most one.'});}
 if(t.energy>=1&&exclaims===0&&sentences.length>2){score-=3;reasons.push({code:'VOICE_FLAT',severity:'INFO',message:'Energetic voice: consider a livelier opening or call to action.'});}
 if(t.formality>=1&&(emojis>0||contractions>2)){score-=10;reasons.push({code:'VOICE_TOO_CASUAL',severity:'WARNING',message:'Formal voice: avoid emojis and frequent contractions.'});}
 if(t.formality<=-1&&avg>28){score-=5;reasons.push({code:'VOICE_TOO_STIFF',severity:'INFO',message:'Casual voice: sentences average '+Math.round(avg)+' words; shorten them.'});}
 if(t.technicality<=-1&&avg>24){score-=8;reasons.push({code:'VOICE_TOO_COMPLEX',severity:'WARNING',message:'Plain-language voice: sentences average '+Math.round(avg)+' words; aim for under 20.'});}
 if(t.humor<=-1&&emojis>2){score-=5;reasons.push({code:'VOICE_TOO_PLAYFUL',severity:'INFO',message:'Serious voice: limit emojis.'});}
 score=Math.max(0,Math.min(100,score));
 const banned=reasons.some(r=>r.severity==='BLOCKER');
 return{score,band:banned||score<60?'OFF_VOICE':score>=80?'ON_VOICE':'NEEDS_EDIT',reasons,preferredWordsUsed:used,method:'HEURISTIC' as const};
}

// ── WF50 brand builder (proposal for the brand owner to approve) ───────
export interface BrandFoundation{positioning:string;values:string[];personality:string[];palette:{name:string;hex:string;use:string}[];
 typography:{heading:string;body:string;arabic:string};logoBrief:string;guidelinesOutline:string[]}
const PALETTES:Record<string,{name:string;hex:string;use:string}[]>={
 trustworthy:[{name:'Deep navy',hex:'#123B5D',use:'Primary'},{name:'Teal',hex:'#0E7C86',use:'Accent'},{name:'Mist',hex:'#EEF4F7',use:'Background'},{name:'Charcoal',hex:'#1F2933',use:'Text'}],
 caring:[{name:'Soft teal',hex:'#2A9D8F',use:'Primary'},{name:'Warm sand',hex:'#E9C46A',use:'Accent'},{name:'Ivory',hex:'#FBF8F1',use:'Background'},{name:'Slate',hex:'#264653',use:'Text'}],
 innovative:[{name:'Electric blue',hex:'#2457D6',use:'Primary'},{name:'Violet',hex:'#6C4AD6',use:'Accent'},{name:'Cloud',hex:'#F4F6FB',use:'Background'},{name:'Ink',hex:'#141826',use:'Text'}],
 energetic:[{name:'Coral',hex:'#E4572E',use:'Primary'},{name:'Sunflower',hex:'#F3A712',use:'Accent'},{name:'Paper',hex:'#FFFDF8',use:'Background'},{name:'Graphite',hex:'#29335C',use:'Text'}],
 premium:[{name:'Midnight',hex:'#1B1B2F',use:'Primary'},{name:'Gold',hex:'#B08D57',use:'Accent'},{name:'Pearl',hex:'#F6F4EF',use:'Background'},{name:'Onyx',hex:'#111111',use:'Text'}],
};
export const BRAND_PERSONALITIES=Object.keys(PALETTES);
function validateFoundation(raw:unknown):BrandFoundation{
 if(!obj(raw))throw new BadRequestException('foundation must be an object');
 onlyKeys(raw,['positioning','values','personality','palette','typography','logoBrief','guidelinesOutline'],'foundation');
 const typo=obj(raw.typography)?raw.typography:{};
 return{positioning:str(raw.positioning,'foundation.positioning',600),values:list(raw.values,'foundation.values',8,(x,i)=>str(x,'foundation.values['+i+']',60,true)),
  personality:list(raw.personality,'foundation.personality',4,(x,i)=>oneOf(x,'foundation.personality['+i+']',BRAND_PERSONALITIES)),
  palette:list(raw.palette,'foundation.palette',8,(x,i)=>{if(!obj(x)||typeof x.hex!=='string'||!/^#[0-9A-F]{6}$/i.test(x.hex))throw new BadRequestException('foundation.palette['+i+'] needs a #RRGGBB colour');
   return{name:str(x.name,'palette name',40,true),hex:x.hex.toUpperCase(),use:str(x.use,'palette use',40)};}),
  typography:{heading:str(typo.heading,'typography.heading',60),body:str(typo.body,'typography.body',60),arabic:str(typo.arabic,'typography.arabic',60)},
  logoBrief:str(raw.logoBrief,'foundation.logoBrief',1500),guidelinesOutline:list(raw.guidelinesOutline,'foundation.guidelinesOutline',30,(x,i)=>str(x,'outline['+i+']',120,true))};
}
/** Deterministic starting proposal from the marketing context; the brand owner edits and approves it. */
export function proposeBrandFoundation(c:MarketingContext,input:{values:string[];personality:string[]}):BrandFoundation{
 const personality=(input.personality.length?input.personality:['trustworthy']).filter(p=>BRAND_PERSONALITIES.includes(p)).slice(0,2);
 if(!personality.length)throw new BadRequestException('personality must include one of '+BRAND_PERSONALITIES.join(', '));
 const values=input.values.map(v=>v.trim()).filter(Boolean).slice(0,5);
 const audience=c.audiences[0]?.name??'our customers';
 const offer=c.products.slice(0,3).map(p=>p.name).join(', ')||'our products and services';
 const market=c.countries.join(', ')||'our markets';
 return{
  positioning:'For '+audience+' in '+market+', '+c.companyName+' provides '+offer+(values.length?', grounded in '+values.join(', ').toLowerCase():'')+'.',
  values,personality,
  palette:PALETTES[personality[0]!]!,
  typography:{heading:personality.includes('premium')?'Playfair Display':'Inter',body:'Inter',arabic:'IBM Plex Sans Arabic'},
  logoBrief:'Design a '+personality.join(' and ')+' mark for '+c.companyName+' that works in one colour, at 16px, and in Arabic and English lockups. Avoid clichés for '+(c.industries[0]??'the industry').toLowerCase().replace(/_/g,' ')+'.',
  guidelinesOutline:['Brand story and positioning','Values and personality','Voice and tone by channel and audience','Logo usage and clear space','Colour palette and contrast','Typography (Latin and Arabic)','Imagery and iconography','Accessibility rules','Regulated and claims language','Templates and examples'],
 };
}
