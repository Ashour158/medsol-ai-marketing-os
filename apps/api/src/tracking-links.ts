// Blueprint: WF94
import {BadRequestException} from '@nestjs/common';
import {randomInt} from 'node:crypto';

/** v2.7 Part XIII WF94: pure rules for first-party tracking links (no I/O). */
export const TRACKING_CODE_LENGTH=12;
const BASE62='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** Unguessable code: 12 base62 chars from the CSPRNG (~71 bits). */
export function generateTrackingCode(rand:(max:number)=>number=randomInt,length=TRACKING_CODE_LENGTH){
 if(length<10)throw new Error('Tracking codes need at least 10 characters');
 let code='';for(let i=0;i<length;i++)code+=BASE62[rand(62)];return code;
}
export function isTrackingCode(v:unknown):v is string{return typeof v==='string'&&/^[A-Za-z0-9]{12,32}$/.test(v);}
export const ALLOWED_LINK_DOMAINS_SETTING='growth.allowedLinkDomains';
export const LEAD_CONSENT_TEXT_SETTING='growth.leadConsentText';
export function allowedDomainsFrom(settings:Record<string,unknown>):string[]{
 const raw=settings[ALLOWED_LINK_DOMAINS_SETTING];
 return Array.isArray(raw)?raw.filter((d):d is string=>typeof d==='string').map(d=>d.trim().toLowerCase().replace(/^\.+|\.+$/g,'')).filter(d=>/^[a-z0-9.-]{3,253}$/.test(d)&&d.includes('.')):[];
}
/** Destination must be https, credential-free, fragment-free and on an owner-approved domain (or its subdomain). */
export function validateDestination(raw:unknown,allowedDomains:readonly string[]):URL{
 if(typeof raw!=='string'||raw.length>2000)throw new BadRequestException('destinationUrl must be an HTTPS URL');
 let url:URL;try{url=new URL(raw);}catch{throw new BadRequestException('destinationUrl must be an HTTPS URL');}
 if(url.protocol!=='https:'||url.username||url.password||url.port)throw new BadRequestException('destinationUrl must be HTTPS without credentials or custom port');
 const host=url.hostname.toLowerCase();
 if(!allowedDomains.length)throw new BadRequestException('No approved link domains: an owner must set '+ALLOWED_LINK_DOMAINS_SETTING);
 if(!allowedDomains.some(d=>host===d||host.endsWith('.'+d)))throw new BadRequestException('destinationUrl domain is not on the approved link domains list');
 url.hash='';return url;
}
export function linkChannel(raw:unknown){
 if(typeof raw!=='string'||!/^[a-z0-9_-]{2,40}$/.test(raw.trim().toLowerCase()))throw new BadRequestException('channel must be 2-40 lowercase letters, digits, - or _');
 return raw.trim().toLowerCase();
}
export interface LinkAttribution{campaignId:string;channel:string;publicationId:string|null;adRef:string|null;variant:string|null}
export function utmFor(a:LinkAttribution):Record<string,string>{
 const content=[a.adRef?'ad-'+a.adRef:a.publicationId?'pub-'+a.publicationId:null,a.variant].filter(Boolean).join('.');
 return {utm_source:a.channel,utm_medium:a.adRef?'paid':'organic',utm_campaign:a.campaignId,...(content?{utm_content:content}:{})};
}
const UTM_ORDER=['utm_source','utm_medium','utm_campaign','utm_content'] as const;
/** Destination with UTM parameters appended (link UTM values win over any existing utm_*). */
export function destinationWithUtm(destination:string,utm:Record<string,string>){
 const url=new URL(destination);for(const k of UTM_ORDER)if(typeof utm[k]==='string')url.searchParams.set(k,utm[k]!);return url.toString();
}
const BOT_UA=/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|curl|wget|python-requests|httpclient|headless|lighthouse|monitor/i;
/** Basic bot filter: empty or known crawler/preview user agents are counted separately and never as visits. */
export function isBotUserAgent(ua:unknown){return typeof ua!=='string'||ua.trim().length<8||BOT_UA.test(ua);}
export function publicLinkUrl(code:string){return '/l/'+code;}
