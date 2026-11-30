import {BadRequestException,ConflictException} from '@nestjs/common';
import {exact,str,list,choice,identifier,integer,finite} from './x1-work-planning-domain.js';
import {renderOfflineLayeredSpec,OFFLINE_DESIGN_LOCALES} from './offline-layered-design.js';
import {validateMaterialContent} from './k6-compliance.js';

export const CHANNELS=['SOCIAL','EMAIL','WEB','PRINT','INTERNAL'] as const;
export const FORMATS=['ARTICLE','SOCIAL_POST','LEAFLET','DECK','EMAIL','SQUARE','PORTRAIT'] as const;
export const localeDirection=(s:string)=>/^(ar|he|fa|ur)(-|$)/i.test(s)?'rtl':'ltr';
export function locale(raw:unknown){
 const value=str(raw,20);
 if(!/^[a-z]{2,3}(-[A-Z]{2})?$/.test(value))throw new BadRequestException('Language or language-country required');
 return value;
}
export function safeText(raw:unknown,max=4000,min=1){
 const value=str(raw,max,min);
 if(/[<>]|(?:https?:|javascript:|data:|file:)|[\u202a-\u202e\u2066-\u2069]/i.test(value))
  throw new BadRequestException('Plain text only; no scripts, URLs or direction overrides');
 return value;
}
export function color(raw:unknown){
 const value=str(raw,7);
 if(!/^#[0-9a-f]{6}$/i.test(value))throw new BadRequestException('Six digit hexadecimal colour required');
 return value.toLowerCase();
}
function luminance(hex:string){
 const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
  .map(c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4));
 return .2126*channels[0]!+.7152*channels[1]!+.0722*channels[2]!;
}
export function contrast(a:string,b:string){
 const x=luminance(color(a)),y=luminance(color(b));
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export function derivativeContent(raw:unknown){
 const b=exact(raw,['headline','body','cta','direction','altText','foreground','background','claims','sections','links']);
 const claims=list(b.claims,x=>{
  const c=exact(x,['text','claimRefId']);
  return {text:safeText(c.text,600),claimRefId:c.claimRefId===null?null:identifier(c.claimRefId)};
 },60);
 const material=validateMaterialContent({headline:safeText(b.headline,300),body:safeText(b.body,12000),claims,sections:b.sections});
 const links=list(b.links,x=>{
  const l=exact(x,['text','target']);
  return {text:safeText(l.text,120),target:identifier(l.target)};
 },30);
 return {...material,cta:safeText(b.cta,180,0),direction:choice(b.direction,['rtl','ltr'] as const),
  altText:safeText(b.altText,500,0),foreground:color(b.foreground),background:color(b.background),links};
}
export type DerivativeContent=ReturnType<typeof derivativeContent>;
export function contentQuality(content:DerivativeContent,sourceText:string,language:string,activeClaims:readonly string[],
 banned:readonly string[],preferred:readonly string[]){
 const combined=[content.headline,content.body,content.cta].join(' ');
 const words=combined.toLowerCase();
 const sentences=combined.split(/[.!?؟\n]+/).map(x=>x.trim()).filter(Boolean);
 // Treat unclassified sentences as requiring human factual review, not verified facts.
 const referenced=content.claims.filter(c=>c.claimRefId&&activeClaims.includes(c.claimRefId));
 const unreferenced=sentences.filter(s=>!referenced.some(c=>s.includes(c.text)));
 const ratio=contrast(content.foreground,content.background);
 return {advisory:true,certifiesCompliance:false,directionMatches:content.direction===localeDirection(language),
  textGrowth:sourceText.length?combined.length/sourceText.length:null,contrast:ratio,contrastPass:ratio>=4.5,
  altTextPresent:!!content.altText,linkTextPass:content.links.every(l=>!/^(click here|here|link|read more)$/i.test(l.text)),
  estimatedWordsPerSentence:sentences.length?combined.split(/\s+/).length/sentences.length:0,
  unreferenced,bannedTerms:banned.filter(t=>words.includes(t.toLowerCase())),
  preferredTerms:preferred.filter(t=>words.includes(t.toLowerCase())),
  missingClaimReferences:content.claims.filter(c=>!c.claimRefId||!activeClaims.includes(c.claimRefId)).map(c=>c.text)};
}
export function evergreenProposal(status:string,sourceCurrent:boolean,rightsCurrent:boolean,reviewDueAt:Date,now:Date){
 if(status==='RETIRED'||!rightsCurrent||!sourceCurrent)return 'RETIRE';
 return reviewDueAt<=now||status==='REVIEW_REQUIRED'?'REFRESH':'KEEP';
}
export function slotDefinitions(raw:unknown){
 const slots=list(raw,x=>{
  const s=exact(x,['layer','type','maxLength']);
  const layer=choice(s.layer,['headline','body-copy','accent','image'] as const);
  const type=choice(s.type,['TEXT','COLOUR','IMAGE'] as const);
  if((layer==='accent')!==(type==='COLOUR')||(layer==='image')!==(type==='IMAGE'))throw new BadRequestException('Slot type must match the real renderer layer');
  const maxLength=integer(s.maxLength,1,layer==='headline'?90:layer==='body-copy'?400:layer==='image'?160:7);
  if(type==='COLOUR'&&maxLength!==7)throw new BadRequestException('Colour slot requires 7 characters');
  if(type==='IMAGE'&&maxLength!==160)throw new BadRequestException('Image slot takes a revision id (maxLength 160)');
  return {layer,type,maxLength};
 },4,1);
 if(new Set(slots.map(s=>s.layer)).size!==slots.length)throw new BadRequestException('Duplicate template slot');
 return slots;
}
export function templateFit(spec:unknown,slots:unknown,formats:unknown,locales:unknown){
 const source=renderOfflineLayeredSpec(spec);
 if(source.spec.motion)throw new BadRequestException('Motion template qualification is separately gated');
 const fields=slotDefinitions(slots);
 const supportedFormats=list(formats,x=>choice(x,['SQUARE','PORTRAIT'] as const),2,1);
 const supportedLocales=list(locales,x=>choice(x,OFFLINE_DESIGN_LOCALES),OFFLINE_DESIGN_LOCALES.length,1);
 if(new Set(supportedFormats).size!==supportedFormats.length||new Set(supportedLocales).size!==supportedLocales.length)
  throw new BadRequestException('Duplicate format or locale');
 // Close-out Z1: an image slot is qualified with a fixture image so the layout is proven to leave room for it.
 const fixture=fields.some(f=>f.type==='IMAGE')?{image:{revisionId:'qualification-fixture',digest:'sha256:'+'0'.repeat(64)}}:{};
 for(const format of supportedFormats)for(const locale of supportedLocales)
  renderOfflineLayeredSpec({...source.spec,format,locale,...fixture});
 return {slots:fields,formats:supportedFormats,locales:supportedLocales,sourceDigest:source.sourceDigest,
  renditionDigest:source.renditionDigest,fixtureRenderPassed:true};
}
export function populateTemplate(spec:unknown,slots:unknown,formats:unknown,locales:unknown,raw:unknown,images:Readonly<Record<string,string>>={}){
 const fit=templateFit(spec,slots,formats,locales);
 const b=exact(raw,['format','locale','values']);
 const values=exact(b.values,fit.slots.map(s=>s.layer));
 const format=choice(b.format,fit.formats),locale=choice(b.locale,fit.locales);
 const source=renderOfflineLayeredSpec(spec).spec;
 const replacements:Record<string,string>={};
 for(const slot of fit.slots)if(slot.type!=='IMAGE')replacements[slot.layer]=slot.type==='COLOUR'?color(values[slot.layer]):
  safeText(values[slot.layer],slot.maxLength);
 let image:{revisionId:string;digest:string}|undefined;
 if(fit.slots.some(s=>s.type==='IMAGE')){
  const id=values.image;
  if(typeof id!=='string'||!images[id])throw new BadRequestException('Choose a current approved image for the image slot');
  image={revisionId:id,digest:images[id]!};
 }
 const design={...source,format,locale,title:replacements.headline??source.title,
  body:replacements['body-copy']??source.body,accent:replacements.accent??source.accent,...(image?{image}:{})};
 return renderOfflineLayeredSpec(design);
}
export function copyContent(raw:unknown){
 const b=exact(raw,['headline','body','cta']);
 return {headline:safeText(b.headline,180),body:safeText(b.body,4000),cta:safeText(b.cta,180)};
}
export function assertReviewTransition(status:string,action:string){
 if(action==='SUBMIT'&&!['DRAFT','REVIEW_REQUIRED','REJECTED'].includes(status))
  throw new ConflictException('Only a draft or review-required item may be submitted');
 if(action==='DECIDE'&&status!=='IN_REVIEW')throw new ConflictException('Pending review required');
 if(action==='RETIRE'&&status==='RETIRED')throw new ConflictException('Already retired');
}
