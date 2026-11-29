/** Close-out M1: pure helpers for the in-house Motion Studio screen (storyboard editing, labels, upload checks). */
export type FieldDef={kind:"text"|"list"|"number"|"image"|"rights";min?:number;max?:number;itemMax?:number;optional?:boolean};
export type TemplateDef={id:string;label:string;description:string;fields:Record<string,FieldDef>;minSeconds:number};
export type Shot={id:string;template:string;seconds:number;transition:"CUT"|"FADE"|"SLIDE";fields:Record<string,unknown>};
export type Storyboard={version:1;title:string;locale:string;formats:string[];style:{background:string;surface:string;text:string;accent:string};
 music:{trackId:string;bpm:number|null;offsetSeconds:number}|null;shots:Shot[]};
export type Issue={code:string;shotId?:string;severity:"ERROR"|"WARNING";detail:string};

export const DEFAULT_STYLE={background:"#0b1530",surface:"#14224a",text:"#ffffff",accent:"#3cc8b4"};
export const AUDIO_TYPES:Record<string,string>={mp3:"audio/mpeg",wav:"audio/wav",m4a:"audio/mp4",aac:"audio/aac"};
export const MAX_AUDIO_BYTES=10_000_000;

export function newStoryboard(title="New video"):Storyboard{
 return{version:1,title,locale:"en",formats:["LANDSCAPE"],style:{...DEFAULT_STYLE},music:null,shots:[
  {id:"shot-1",template:"TITLE",seconds:3,transition:"CUT",fields:{title:title}},
  {id:"shot-2",template:"END_CARD",seconds:3,transition:"FADE",fields:{cta:"Learn more"}}]};
}
/** A fresh shot with the template's minimum length and placeholder copy for its required text. */
export function newShot(t:TemplateDef,existing:readonly Shot[]):Shot{
 let n=existing.length+1;while(existing.some(s=>s.id==="shot-"+n))n++;
 const fields:Record<string,unknown>={};
 for(const [k,d] of Object.entries(t.fields)){
  if(d.optional)continue;
  if(d.kind==="text")fields[k]=k==="cta"?"Learn more":"Your "+k+" here";
  else if(d.kind==="list")fields[k]=Array.from({length:Math.max(d.min??1,1)},(_,i)=>"Point "+(i+1));
  else if(d.kind==="number")fields[k]=100;
  else fields[k]="";
 }
 return{id:"shot-"+n,template:t.id,seconds:Math.max(3,t.minSeconds),transition:existing.length?"FADE":"CUT",fields};
}
export function moveShot(shots:readonly Shot[],index:number,delta:-1|1):Shot[]{
 const to=index+delta;if(index<0||index>=shots.length||to<0||to>=shots.length)return[...shots];
 const out=[...shots];[out[index],out[to]]=[out[to]!,out[index]!];return out;
}
/** Changing template keeps fields that still exist and fills the rest. */
export function retemplate(s:Shot,t:TemplateDef,all:readonly Shot[]):Shot{
 const fresh=newShot(t,all.filter(x=>x.id!==s.id));
 const fields:Record<string,unknown>={...fresh.fields};
 for(const k of Object.keys(t.fields))if(s.fields[k]!==undefined)fields[k]=s.fields[k];
 return{...s,template:t.id,seconds:Math.max(s.seconds,t.minSeconds),fields};
}
/** Removes empty optional fields so the strict server parser accepts the storyboard. */
export function cleanStoryboard(sb:Storyboard,templates:readonly TemplateDef[]):Storyboard{
 return{...sb,shots:sb.shots.map(s=>{const t=templates.find(x=>x.id===s.template);const fields:Record<string,unknown>={};
  for(const [k,v] of Object.entries(s.fields)){if(!t?.fields[k])continue;if(v===""||v===null||v===undefined||(Array.isArray(v)&&!v.length))continue;fields[k]=v;}
  return{...s,fields};})};
}
export const totalSeconds=(sb:Pick<Storyboard,"shots">)=>Math.round(sb.shots.reduce((t,s)=>t+s.seconds,0)*10)/10;
export const linesToList=(text:string)=>text.split("\n").map(l=>l.trim()).filter(Boolean);
export function projectStatusLabel(s:string){
 return({DRAFT:"Draft",IN_REVIEW:"Waiting for review",APPROVED:"Approved"} as Record<string,string>)[s]??s;
}
export function jobStatusLabel(j:{status:string;proof:boolean;error?:string|null}){
 const kind=j.proof?"Proof":"Final";
 return({QUEUED:kind+" queued",RENDERING:kind+" rendering…",DONE:kind+" ready",FAILED:kind+" failed"+(j.error?": "+j.error:"")} as Record<string,string>)[j.status]??j.status;
}
export const jobActive=(j:{status:string})=>j.status==="QUEUED"||j.status==="RENDERING";
export function issueSummary(issues:readonly Issue[]){
 const e=issues.filter(i=>i.severity==="ERROR").length,w=issues.length-e;
 return e?e+" problem"+(e>1?"s":"")+" to fix"+(w?", "+w+" suggestion"+(w>1?"s":""):""):w?"Ready · "+w+" suggestion"+(w>1?"s":""):"Ready to submit";
}
/** Client-side upload check (the server re-checks type, signature, size, duration and licence). */
export function audioUploadProblem(name:string,size:number){
 const ext=(name.split(".").pop()??"").toLowerCase();
 if(!AUDIO_TYPES[ext])return "Use an MP3, WAV, M4A or AAC file";
 if(size>MAX_AUDIO_BYTES)return "Music files must be 10 MB or smaller";
 return null;
}
export const audioMime=(name:string)=>AUDIO_TYPES[(name.split(".").pop()??"").toLowerCase()]??"";
