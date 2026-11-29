import {createHash} from 'node:crypto';
const hash=(value:string)=>'sha256:'+createHash('sha256').update(value,'utf8').digest('hex');
const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
function text(value:unknown,max:number){
 if(typeof value!=='string'||!value.trim()||Array.from(value).length>max||
 /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(value))
  throw Error('Bounded plain design text required');
 return value.trim();
}
export const OFFLINE_DESIGN_LOCALES=['en-EG','en-GB','en-US','ar-EG','ar-SA','ar-AE','fr-FR','fr-MA'] as const;
export type OfflineDesignLocale=typeof OFFLINE_DESIGN_LOCALES[number];
export type MotionScene={title:string;body:string;seconds:number};
/** Close-out Z1: an image layer pins a DAM raster revision by id and digest; bytes are never stored in the source. */
export type LayeredImage={revisionId:string;digest:string};
export type OfflineLayeredSpec={format:'SQUARE'|'PORTRAIT';title:string;body:string;accent:string;locale?:OfflineDesignLocale;motion?:{openingSeconds:number;scenes:MotionScene[]};
 image?:LayeredImage};
export const IMAGE_REF_SCHEME='medsol-dam:';
export function normalizeOfflineLayeredSpec(raw:unknown):OfflineLayeredSpec{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['format','title','body','accent','locale','motion','image'].includes(k)))
  throw Error('Only structured offline design fields allowed');
 const r=raw as Record<string,unknown>;
 if(r.format!=='SQUARE'&&r.format!=='PORTRAIT')throw Error('Supported square or portrait layout required');
 if(typeof r.accent!=='string'||!/^#[0-9a-fA-F]{6}$/.test(r.accent))throw Error('Six-digit accent color required');
 const spec:OfflineLayeredSpec={format:r.format,title:text(r.title,90),body:text(r.body,400),accent:r.accent.toLowerCase()};
 // Unspecified locale is the original v1 rendering contract: preserve all
 // existing source and rendition digests exactly on rehydration.
 if(r.locale!==undefined){
  if(typeof r.locale!=='string'||!OFFLINE_DESIGN_LOCALES.includes(r.locale as OfflineDesignLocale))
   throw Error('Supported explicit draft locale required');
  if(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(spec.title+spec.body))
   throw Error('Explicit bidirectional override controls are not allowed in localized drafts');
  spec.locale=r.locale as OfflineDesignLocale;
 }
 if(r.image!==undefined){
  const i=r.image as Record<string,unknown>|null;
  if(!i||typeof i!=='object'||Array.isArray(i)||Object.keys(i).sort().join(',')!=='digest,revisionId'||typeof i.revisionId!=='string'||
   !/^[A-Za-z0-9_-]{3,160}$/.test(i.revisionId)||typeof i.digest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(i.digest))
   throw Error('Image layer requires an exact revision id and sha256 digest');
  spec.image={revisionId:i.revisionId,digest:i.digest};
 }
 if(r.motion!==undefined){
  if(spec.image)throw Error('Image layers are not available in motion drafts');
  const m=r.motion as Record<string,unknown>|null;
  const seconds=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=2&&v<=8;
  if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).sort().join(',')!=='openingSeconds,scenes'||!seconds(m.openingSeconds)||!Array.isArray(m.scenes)||m.scenes.length<1||m.scenes.length>3)
   throw Error('Motion draft requires 2–4 bounded scenes');
  const scenes=m.scenes.map(raw=>{
   if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='body,seconds,title'||!seconds(raw.seconds))throw Error('Invalid exact motion scene');
   const title=text(raw.title,90),body=text(raw.body,180);
   if(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(title+body))throw Error('Explicit bidirectional override controls not allowed');
   return{title,body,seconds:raw.seconds as number};
  });
  if(m.openingSeconds+scenes.reduce((n,s)=>n+s.seconds,0)>24)throw Error('Motion draft exceeds 24 seconds');
  spec.motion={openingSeconds:m.openingSeconds,scenes};
  if(Buffer.byteLength(JSON.stringify(spec),'utf8')>3300)throw Error('Motion source exceeds storage limit');
 }
 return spec;
}
function wrap(value:string,width:number):string[]{
 const chars=Array.from(value),lines:string[]=[];
 while(chars.length){
  let end=Math.min(width,chars.length);
  if(chars.length>width){const cut=chars.slice(0,width).lastIndexOf(' ');if(cut>width/2)end=cut;}
  const line=chars.splice(0,end).join('').trim();if(line)lines.push(line);
  while(chars[0]===' ')chars.shift();
 }
 return lines;
}
/** Pure deterministic renderer. No arbitrary SVG/HTML, fonts, image URLs,
 * network, scripts, CSS or remote asset references are accepted. */
function renderStill(spec:OfflineLayeredSpec){
 const height=spec.format==='PORTRAIT'?1350:1080;
 const titleLines=wrap(spec.title,23),bodyLines=wrap(spec.body,45);
 const rtl=spec.locale?.startsWith('ar-')===true;
 const direction=spec.locale?' direction="'+(rtl?'rtl':'ltr')+'" unicode-bidi="embed" text-anchor="start"':'';
 const x=rtl?'992':'88';
 const language=spec.locale?' xml:lang="'+spec.locale+'"':'';
 const title=titleLines.map((line,i)=>'<text x="'+x+'" y="'+(220+i*70)+'"'+direction+'>'+xml(line)+'</text>').join('');
 const body=bodyLines.map((line,i)=>'<text x="'+x+'" y="'+(240+titleLines.length*70+ i*45)+'"'+direction+'>'+xml(line)+'</text>').join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="'+height+'" viewBox="0 0 1080 '+height+'"'+language+'>'+ 
 '<g id="background"><rect width="1080" height="'+height+'" fill="#ffffff"/></g>'+
 '<g id="accent"><rect x="0" y="0" width="1080" height="36" fill="'+spec.accent+'"/><rect x="88" y="112" width="112" height="10" rx="5" fill="'+spec.accent+'"/></g>'+
 '<g id="headline" font-family="sans-serif" font-size="56" font-weight="700" fill="#142c47">'+title+'</g>'+
 '<g id="body-copy" font-family="sans-serif" font-size="30" fill="#334155">'+body+'</g>'+
 imageLayer(spec,240+titleLines.length*70+bodyLines.length*45,height)+
 '<g id="draft-mark"><text x="88" y="'+(height-52)+'" font-family="sans-serif" font-size="19" fill="#64748b">Internal editable draft · not approved for release</text></g></svg>';
 // Avoid silent text loss: reject content that cannot fit the selected canvas.
 if(240+titleLines.length*70+(bodyLines.length-1)*45>height-115)
  throw Error('Design text does not fit selected canvas; use portrait or shorten the copy');
 return svg;
}
/** The image sits in a framed area below the copy; it must keep at least 160px or the layout is rejected. */
function imageLayer(spec:OfflineLayeredSpec,top:number,height:number){
 if(!spec.image)return '';
 const y=top+24,h=Math.min(spec.format==='PORTRAIT'?520:420,height-115-y);
 if(h<160)throw Error('Design copy leaves no room for the image; shorten the copy or use portrait');
 return '<g id="image"><rect x="88" y="'+y+'" width="904" height="'+h+'" rx="18" fill="#e2e8f0"/>'+
  '<image x="88" y="'+y+'" width="904" height="'+h+'" preserveAspectRatio="xMidYMid slice" href="'+IMAGE_REF_SCHEME+xml(spec.image.revisionId)+'#'+spec.image.digest+'"/></g>';
}
/** Replaces pinned image references with verified bytes (digest must match) for previews and rasterisation. */
export function resolveLayeredImages(svg:string,images:Readonly<Record<string,Buffer>>){
 return svg.replace(/href="medsol-dam:([A-Za-z0-9_-]{3,160})#(sha256:[a-f0-9]{64})"/g,(_,id:string,digest:string)=>{
  const bytes=images[id];
  if(!bytes)throw Error('Pinned image '+id+' is not available');
  if(hashBytes(bytes)!==digest)throw Error('Pinned image '+id+' changed after the design was made');
  return 'href="data:image/png;base64,'+bytes.toString('base64')+'"';
 });
}
const hashBytes=(b:Buffer)=>'sha256:'+createHash('sha256').update(b).digest('hex');
export const layeredImageRefs=(svg:string)=>[...svg.matchAll(/href="medsol-dam:([A-Za-z0-9_-]{3,160})#/g)].map(m=>m[1]!);
export function renderOfflineLayeredSpec(raw:unknown){
 const spec=normalizeOfflineLayeredSpec(raw);
 if(!spec.motion){const svg=renderStill(spec);return{spec,sourceDigest:hash(JSON.stringify(spec)),renditionDigest:hash(svg),svg,motionFrames:undefined};}
 const {motion,...opening}=spec;
 const frames=[{spec:opening,seconds:motion.openingSeconds},...motion.scenes.map(s=>({spec:{...opening,title:s.title,body:s.body},seconds:s.seconds}))].map(f=>({seconds:f.seconds,svg:renderStill(f.spec)}));
 const duration=frames.reduce((n,f)=>n+f.seconds,0),height=spec.format==='PORTRAIT'?1350:1080;
 let elapsed=0;const boundaries=[0,...frames.map(f=>{elapsed+=f.seconds;return elapsed;})];
 const times=boundaries.map(t=>(t/duration).toFixed(7).replace(/0+$/,'').replace(/\.$/,'')).join(';');
 const content=frames.map((f,i)=>{
  const inner=f.svg.slice(f.svg.indexOf('>')+1,-6).replace(/id="([^"]+)"/g,(_,id)=>'id="scene-'+i+'-'+id+'"');
  const values=boundaries.map((_,j)=>j===i?'1':'0');values[values.length-1]=i===0?'1':'0';
  return '<g opacity="'+(i===0?1:0)+'">'+inner+'<animate attributeName="opacity" calcMode="discrete" values="'+values.join(';')+'" keyTimes="'+times+'" dur="'+duration+'s" repeatCount="indefinite"/></g>';
 }).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="'+height+'" viewBox="0 0 1080 '+height+'">'+content+'</svg>';
 return{spec,sourceDigest:hash(JSON.stringify(spec)),renditionDigest:hash(svg),svg,motionFrames:frames.map(f=>({seconds:f.seconds,svg:f.svg,digest:hash(f.svg)}))};
}
