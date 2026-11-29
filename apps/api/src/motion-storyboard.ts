import {BadRequestException} from '@nestjs/common';

/**
 * Close-out M1: the in-house motion storyboard. A storyboard is data only (no code): an
 * ordered list of shots, each using one reviewed scene template with bounded text fields.
 * The server compiles it into a frame timeline and checks it against our motion rules
 * before anything is rendered. Templates and rules are original to this product.
 */
export const FPS=30;
export const FORMATS={LANDSCAPE:{width:1920,height:1080,label:'16:9 landscape'},PORTRAIT:{width:1080,height:1920,label:'9:16 vertical'},
 SQUARE:{width:1080,height:1080,label:'1:1 square'}} as const;
export type FormatId=keyof typeof FORMATS;
export const TRANSITIONS=['CUT','FADE','SLIDE'] as const;
export type Transition=typeof TRANSITIONS[number];
const TRANSITION_FRAMES=12;

type TextField={kind:'text';max:number;min?:number;optional?:boolean};
type ListField={kind:'list';max:number;itemMax:number;min:number};
type NumberField={kind:'number';min:number;max:number};
type RefField={kind:'image'|'rights';optional?:boolean};
type Field=TextField|ListField|NumberField|RefField;
export interface TemplateDef{id:string;label:string;description:string;fields:Record<string,Field>;minSeconds:number}

/** The reviewed scene library. Adding a template means adding its field schema here and its markup in motion-page.ts. */
export const TEMPLATES:readonly TemplateDef[]=[
 {id:'TITLE',label:'Title',description:'Opening title with an optional subtitle rising in.',minSeconds:2,
  fields:{title:{kind:'text',max:60,min:2},subtitle:{kind:'text',max:90,optional:true}}},
 {id:'KINETIC_TYPE',label:'Kinetic type',description:'One to four short lines arriving one after another.',minSeconds:2,
  fields:{lines:{kind:'list',min:1,max:4,itemMax:40}}},
 {id:'PRODUCT_HERO',label:'Product hero',description:'A product image on depth layers with a slow push-in and parallax.',minSeconds:2.5,
  fields:{image:{kind:'image'},headline:{kind:'text',max:50,min:2},caption:{kind:'text',max:80,optional:true}}},
 {id:'PRODUCT_TURN',label:'Product turn (3D)',description:'The product image as a card turning in 3D space with a reflection.',minSeconds:3,
  fields:{image:{kind:'image'},headline:{kind:'text',max:50,min:2}}},
 {id:'FEATURE_LIST',label:'Feature list',description:'A heading and two to five benefits arriving in sequence.',minSeconds:3,
  fields:{heading:{kind:'text',max:50,min:2},items:{kind:'list',min:2,max:5,itemMax:50}}},
 {id:'STAT',label:'Big number',description:'A number counting up to its value with a label.',minSeconds:2,
  fields:{value:{kind:'number',min:0,max:1_000_000_000},prefix:{kind:'text',max:4,optional:true},suffix:{kind:'text',max:6,optional:true},
   label:{kind:'text',max:60,min:2}}},
 {id:'QUOTE',label:'Testimonial',description:'A quote with attribution; needs a granted rights record for the person quoted.',minSeconds:3,
  fields:{quote:{kind:'text',max:180,min:5},attribution:{kind:'text',max:60,min:2},rights:{kind:'rights'}}},
 {id:'END_CARD',label:'End card',description:'Call to action with an optional logo and web address.',minSeconds:2,
  fields:{cta:{kind:'text',max:40,min:2},url:{kind:'text',max:60,optional:true},logo:{kind:'image',optional:true}}},
];
export const templateById=(id:string)=>TEMPLATES.find(t=>t.id===id);

export type Shot={id:string;template:string;seconds?:number;beats?:number;transition:Transition;fields:Record<string,unknown>;caption?:string};
/** Close-out Z1: per-locale text for the same storyboard (reviewed together, so one approval covers every language). */
export type ShotTranslation={fields?:Record<string,string|string[]>;caption?:string};
export type Translations=Record<string,Record<string,ShotTranslation>>;
export type Style={background:string;surface:string;text:string;accent:string};
export type Storyboard={version:1;title:string;locale:string;formats:FormatId[];style:Style;music:{trackId:string;bpm:number|null;offsetSeconds:number}|null;shots:Shot[];
 translations?:Translations};
export type Issue={code:string;shotId?:string;severity:'ERROR'|'WARNING';detail:string};

const HEX=/^#[0-9a-fA-F]{6}$/;
const ID=/^[A-Za-z0-9_-]{1,40}$/;
const REF=/^[A-Za-z0-9_-]{3,160}$/;
function obj(v:unknown,at:string){if(!v||typeof v!=='object'||Array.isArray(v))throw new BadRequestException(at+' must be an object');return v as Record<string,unknown>;}
function only(o:Record<string,unknown>,keys:readonly string[],at:string){const bad=Object.keys(o).filter(k=>!keys.includes(k));if(bad.length)throw new BadRequestException(at+': unknown field(s) '+bad.join(', '));}
const words=(s:string)=>s.trim().split(/\s+/).filter(Boolean).length;

/** Strict structural validation; content rules (timing, legibility, contrast) are compile issues instead. */
export function parseStoryboard(raw:unknown):Storyboard{
 const v=obj(raw,'storyboard');only(v,['version','title','locale','formats','style','music','shots','translations'],'storyboard');
 if(v.version!==1)throw new BadRequestException('storyboard.version must be 1');
 if(typeof v.title!=='string'||v.title.trim().length<2||v.title.length>120)throw new BadRequestException('storyboard.title: 2-120 characters');
 if(typeof v.locale!=='string'||!/^[a-z]{2}(-[A-Z]{2})?$/.test(v.locale))throw new BadRequestException('storyboard.locale such as en or ar-EG');
 if(!Array.isArray(v.formats)||!v.formats.length||v.formats.length>3||v.formats.some(f=>!Object.hasOwn(FORMATS,f as string))||new Set(v.formats).size!==v.formats.length)
  throw new BadRequestException('storyboard.formats: one to three of '+Object.keys(FORMATS).join(', '));
 const s=obj(v.style,'storyboard.style');only(s,['background','surface','text','accent'],'storyboard.style');
 for(const k of ['background','surface','text','accent'])if(typeof s[k]!=='string'||!HEX.test(s[k] as string))throw new BadRequestException('storyboard.style.'+k+' must be a #rrggbb colour');
 let music:Storyboard['music']=null;
 if(v.music!==null&&v.music!==undefined){
  const m=obj(v.music,'storyboard.music');only(m,['trackId','bpm','offsetSeconds'],'storyboard.music');
  if(typeof m.trackId!=='string'||!REF.test(m.trackId))throw new BadRequestException('storyboard.music.trackId required');
  const bpm=m.bpm===null||m.bpm===undefined?null:m.bpm;
  if(bpm!==null&&(typeof bpm!=='number'||bpm<40||bpm>220))throw new BadRequestException('storyboard.music.bpm: 40-220');
  const off=m.offsetSeconds??0;
  if(typeof off!=='number'||off<0||off>600)throw new BadRequestException('storyboard.music.offsetSeconds: 0-600');
  music={trackId:m.trackId,bpm:bpm as number|null,offsetSeconds:off};
 }
 if(!Array.isArray(v.shots)||v.shots.length<1||v.shots.length>24)throw new BadRequestException('storyboard.shots: 1-24 shots');
 const ids=new Set<string>();
 const shots=v.shots.map((rawShot,i)=>{
  const at='shots['+i+']',x=obj(rawShot,at);only(x,['id','template','seconds','beats','transition','fields','caption'],at);
  if(typeof x.id!=='string'||!ID.test(x.id)||ids.has(x.id))throw new BadRequestException(at+'.id: unique, letters, digits, - and _');
  ids.add(x.id);
  const tpl=typeof x.template==='string'?templateById(x.template):undefined;
  if(!tpl)throw new BadRequestException(at+'.template must be one of '+TEMPLATES.map(t=>t.id).join(', '));
  if((x.seconds===undefined)===(x.beats===undefined))throw new BadRequestException(at+': give either seconds or beats');
  if(x.seconds!==undefined&&(typeof x.seconds!=='number'||x.seconds<0.5||x.seconds>20))throw new BadRequestException(at+'.seconds: 0.5-20');
  if(x.beats!==undefined&&(!Number.isInteger(x.beats)||(x.beats as number)<1||(x.beats as number)>64))throw new BadRequestException(at+'.beats: 1-64');
  if(x.beats!==undefined&&!music?.bpm)throw new BadRequestException(at+'.beats needs music with a bpm');
  const transition=(x.transition??'FADE') as Transition;
  if(!TRANSITIONS.includes(transition))throw new BadRequestException(at+'.transition: '+TRANSITIONS.join(', '));
  const f=obj(x.fields,at+'.fields');only(f,Object.keys(tpl.fields),at+'.fields');
  const fields:Record<string,unknown>={};
  for(const [name,def] of Object.entries(tpl.fields)){
   const val=f[name],fat=at+'.fields.'+name;
   const optional='optional' in def&&def.optional;
   if(val===undefined||val===null||val===''){if(optional)continue;throw new BadRequestException(fat+' is required');}
   if(def.kind==='text'){if(typeof val!=='string'||val.trim().length<(def.min??1)||val.length>def.max)throw new BadRequestException(fat+': '+(def.min??1)+'-'+def.max+' characters');fields[name]=val.trim();}
   else if(def.kind==='list'){if(!Array.isArray(val)||val.length<def.min||val.length>def.max||val.some(s=>typeof s!=='string'||!s.trim()||s.length>def.itemMax))
    throw new BadRequestException(fat+': '+def.min+'-'+def.max+' items of up to '+def.itemMax+' characters');fields[name]=val.map(s=>(s as string).trim());}
   else if(def.kind==='number'){if(typeof val!=='number'||!Number.isFinite(val)||val<def.min||val>def.max)throw new BadRequestException(fat+': '+def.min+'-'+def.max);fields[name]=val;}
   else{if(typeof val!=='string'||!REF.test(val))throw new BadRequestException(fat+': a record id');fields[name]=val;}
  }
  const shot:Shot={id:x.id,template:tpl.id,transition,fields};
  if(x.caption!==undefined&&x.caption!==null&&x.caption!==''){
   if(typeof x.caption!=='string'||x.caption.trim().length<2||x.caption.length>CAPTION_MAX)throw new BadRequestException(at+'.caption: 2-'+CAPTION_MAX+' characters');
   shot.caption=x.caption.trim();
  }
  if(x.seconds!==undefined)shot.seconds=x.seconds as number;else shot.beats=x.beats as number;
  return shot;
 });
 const sb:Storyboard={version:1,title:v.title.trim(),locale:v.locale,formats:v.formats as FormatId[],style:s as unknown as Style,music,shots};
 if(v.translations!==undefined&&v.translations!==null)sb.translations=parseTranslations(v.translations,sb);
 return sb;
}
const CAPTION_MAX=120;
const LOCALE=/^[a-z]{2}(-[A-Z]{2})?$/;
/** Translations may only replace text and list fields (and captions) of shots that exist, within the same limits. */
function parseTranslations(raw:unknown,sb:Storyboard):Translations{
 const t=obj(raw,'storyboard.translations'),out:Translations={};
 const locales=Object.keys(t);
 if(locales.length>6)throw new BadRequestException('storyboard.translations: at most 6 extra languages');
 for(const loc of locales){
  if(!LOCALE.test(loc)||loc===sb.locale)throw new BadRequestException('storyboard.translations: '+loc+' must be a language code other than the main one');
  const per=obj(t[loc],'translations.'+loc);out[loc]={};
  for(const shotId of Object.keys(per)){
   const shot=sb.shots.find(s=>s.id===shotId);
   if(!shot)throw new BadRequestException('translations.'+loc+': unknown shot '+shotId);
   const at='translations.'+loc+'.'+shotId,x=obj(per[shotId],at);only(x,['fields','caption'],at);
   const tr:ShotTranslation={};
   if(x.caption!==undefined){if(typeof x.caption!=='string'||x.caption.trim().length<2||x.caption.length>CAPTION_MAX)throw new BadRequestException(at+'.caption: 2-'+CAPTION_MAX+' characters');tr.caption=x.caption.trim();}
   if(x.fields!==undefined){
    const f=obj(x.fields,at+'.fields'),defs=templateById(shot.template)!.fields;tr.fields={};
    for(const [k,val] of Object.entries(f)){
     const d=defs[k];
     if(!d||(d.kind!=='text'&&d.kind!=='list'))throw new BadRequestException(at+'.fields.'+k+': only text and list fields can be translated');
     if(d.kind==='text'){if(typeof val!=='string'||val.trim().length<(d.min??1)||val.length>d.max)throw new BadRequestException(at+'.fields.'+k+': '+(d.min??1)+'-'+d.max+' characters');tr.fields[k]=val.trim();}
     else{if(!Array.isArray(val)||val.length<d.min||val.length>d.max||val.some(i=>typeof i!=='string'||!i.trim()||i.length>d.itemMax))
      throw new BadRequestException(at+'.fields.'+k+': '+d.min+'-'+d.max+' items of up to '+d.itemMax+' characters');tr.fields[k]=(val as string[]).map(i=>i.trim());}
    }
   }
   out[loc]![shotId]=tr;
  }
 }
 return out;
}
/** The storyboard as seen in one language: translated text replaces the original; references, timing and style stay. */
export function localize(sb:Storyboard,locale:string):Storyboard{
 if(locale===sb.locale)return sb;
 const tr=sb.translations?.[locale];
 if(!tr)throw new BadRequestException('This storyboard has no '+locale+' version');
 const {translations:_t,...base}=sb;
 return{...base,locale,shots:sb.shots.map(s=>{const x=tr[s.id];if(!x)return s;
  const shot:Shot={...s,fields:{...s.fields,...(x.fields??{})}};if(x.caption!==undefined)shot.caption=x.caption;return shot;})};
}
/** Text fields and captions a translation is missing (each must be translated before that language can be rendered). */
export function missingTranslations(sb:Storyboard,locale:string):string[]{
 const tr=sb.translations?.[locale]??{},out:string[]=[];
 for(const s of sb.shots){
  const defs=templateById(s.template)!.fields;
  for(const [k,d] of Object.entries(defs))if((d.kind==='text'||d.kind==='list')&&s.fields[k]!==undefined&&tr[s.id]?.fields?.[k]===undefined)out.push(s.id+'.'+k);
  if(s.caption&&tr[s.id]?.caption===undefined)out.push(s.id+'.caption');
 }
 return out;
}

/** All on-screen text of a shot, for timing checks and the regulated claims gate. */
export function shotText(s:Shot):string[]{
 const out:string[]=[];
 for(const [k,v] of Object.entries(s.fields)){
  const def=templateById(s.template)!.fields[k]!;
  if(def.kind==='text'&&typeof v==='string')out.push(v);
  if(def.kind==='list'&&Array.isArray(v))out.push(...(v as string[]));
  if(def.kind==='number'&&typeof v==='number')out.push(String(v));
 }
 if(s.caption)out.push(s.caption);
 return out;
}
/** References a shot makes to DAM revisions (images) and rights records (testimonial consent). */
export function shotRefs(s:Shot){
 const images:string[]=[],rights:string[]=[];
 for(const [k,v] of Object.entries(s.fields)){const d=templateById(s.template)!.fields[k]!;if(d.kind==='image')images.push(v as string);if(d.kind==='rights')rights.push(v as string);}
 return{images,rights};
}

/** WCAG relative-luminance contrast ratio between two #rrggbb colours. */
export function contrast(a:string,b:string){
 const lum=(h:string)=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4);return 0.2126*c[0]!+0.7152*c[1]!+0.0722*c[2]!;};
 const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p) as [number,number];
 return Math.round((x+0.05)/(y+0.05)*100)/100;
}

export type TimelineShot={id:string;template:string;start:number;end:number;transitionIn:Transition};
export type CompiledStoryboard={ok:boolean;issues:Issue[];fps:number;totalFrames:number;seconds:number;timeline:TimelineShot[];
 formats:{id:FormatId;width:number;height:number}[];refs:{images:string[];rights:string[]};text:string[];locales:string[]};

/** Builds the frame timeline and applies the motion rules (our own house rules for legible, well-paced video). */
export function compileStoryboard(sb:Storyboard,trackSeconds:number|null=null):CompiledStoryboard{
 const issues:Issue[]=[];
 const err=(code:string,detail:string,shotId?:string)=>issues.push({code,detail,severity:'ERROR',...(shotId?{shotId}:{})});
 const warn=(code:string,detail:string,shotId?:string)=>issues.push({code,detail,severity:'WARNING',...(shotId?{shotId}:{})});
 const timeline:TimelineShot[]=[];
 let cursor=0;
 sb.shots.forEach((s,i)=>{
  const seconds=s.seconds??(s.beats!*60/sb.music!.bpm!);
  const frames=Math.round(seconds*FPS);
  const overlap=i>0&&s.transition!=='CUT'?Math.min(TRANSITION_FRAMES,Math.floor(frames/3)):0;
  const start=Math.max(0,cursor-overlap),end=start+frames;
  timeline.push({id:s.id,template:s.template,start,end,transitionIn:i===0?'CUT':s.transition});
  cursor=end;
  const tpl=templateById(s.template)!;
  if(seconds<tpl.minSeconds)err('SHOT_TOO_SHORT',tpl.label+' needs at least '+tpl.minSeconds+'s; this shot has '+seconds.toFixed(1)+'s',s.id);
  // Reading time: about 3 words per second plus one second to find the text.
  const w=shotText(s).reduce((n,t)=>n+words(t),0);
  const need=1+w/3;
  if(seconds<need)err('READING_TIME',w+' words need about '+need.toFixed(1)+'s on screen; this shot has '+seconds.toFixed(1)+'s',s.id);
  if(s.template==='KINETIC_TYPE'&&shotText(s).some(t=>words(t)>6))warn('LONG_LINE','Kinetic lines read best at six words or fewer',s.id);
 });
 const totalFrames=cursor,seconds=totalFrames/FPS;
 if(seconds>90)err('TOO_LONG','Videos are limited to 90 seconds; this one is '+seconds.toFixed(1)+'s');
 if(sb.shots[sb.shots.length-1]?.template!=='END_CARD')warn('NO_END_CARD','End with an end card so viewers know what to do next');
 const textOnBg=contrast(sb.style.text,sb.style.background),textOnSurface=contrast(sb.style.text,sb.style.surface);
 if(textOnBg<4.5)err('LOW_CONTRAST','Text on background contrast is '+textOnBg+':1; it must be at least 4.5:1');
 if(textOnSurface<4.5)err('LOW_CONTRAST','Text on surface contrast is '+textOnSurface+':1; it must be at least 4.5:1');
 if(sb.music&&trackSeconds!==null&&sb.music.offsetSeconds+seconds>trackSeconds)
  err('MUSIC_TOO_SHORT','The track has '+(trackSeconds-sb.music.offsetSeconds).toFixed(1)+'s after the offset; the video needs '+seconds.toFixed(1)+'s');
 if(sb.formats.includes('PORTRAIT')){
  for(const s of sb.shots)if(shotText(s).some(t=>t.split(/\s+/).some(word=>word.length>16)))
   warn('LONG_WORD','A word longer than 16 characters may not fit the vertical format',s.id);
 }
 for(const loc of Object.keys(sb.translations??{})){
  const miss=missingTranslations(sb,loc);
  if(miss.length)err('MISSING_TRANSLATION',loc+': translate '+miss.slice(0,6).join(', ')+(miss.length>6?' and '+(miss.length-6)+' more':''));
  const l=compileStoryboard(localize(sb,loc),trackSeconds);
  for(const i of l.issues)if(i.code==='READING_TIME'||i.code==='LONG_WORD'||i.code==='LONG_LINE')issues.push({...i,detail:loc+': '+i.detail});
 }
 const refs={images:[...new Set(sb.shots.flatMap(s=>shotRefs(s).images))],rights:[...new Set(sb.shots.flatMap(s=>shotRefs(s).rights))]};
 return{ok:!issues.some(i=>i.severity==='ERROR'),issues,fps:FPS,totalFrames,seconds:Math.round(seconds*100)/100,timeline,
  formats:sb.formats.map(id=>({id,width:FORMATS[id].width,height:FORMATS[id].height})),refs,text:[...sb.shots.flatMap(shotText),...Object.keys(sb.translations??{}).flatMap(loc=>localize(sb,loc).shots.flatMap(shotText))],
  locales:[sb.locale,...Object.keys(sb.translations??{})]};
}

/** Close-out Z1: caption cues from the frame timeline (each caption shows after its shot's transition until the shot ends). */
export type Cue={startSeconds:number;endSeconds:number;text:string};
export function captionCues(sb:Storyboard,compiled:Pick<CompiledStoryboard,'timeline'|'fps'>):Cue[]{
 return sb.shots.flatMap((s,i)=>{const t=compiled.timeline[i];if(!s.caption||!t)return[];
  const lead=t.transitionIn==='CUT'?0:Math.min(TRANSITION_FRAMES,Math.floor((t.end-t.start)/3));
  return[{startSeconds:(t.start+lead)/compiled.fps,endSeconds:t.end/compiled.fps,text:s.caption}];});
}
const stamp=(sec:number,sep:string)=>{const ms=Math.round(sec*1000),h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,x=Math.floor(ms/1000)%60;
 return [h,m,x].map(n=>String(n).padStart(2,'0')).join(':')+sep+String(ms%1000).padStart(3,'0');};
const cueText=(t:string)=>t.replace(/\r?\n/g,' ').replace(/-->/g,'→');
export function toSrt(cues:readonly Cue[]){return cues.map((c,i)=>(i+1)+'\n'+stamp(c.startSeconds,',')+' --> '+stamp(c.endSeconds,',')+'\n'+cueText(c.text)+'\n').join('\n');}
export function toVtt(cues:readonly Cue[]){return 'WEBVTT\n\n'+cues.map(c=>stamp(c.startSeconds,'.')+' --> '+stamp(c.endSeconds,'.')+'\n'+cueText(c.text)+'\n').join('\n');}
