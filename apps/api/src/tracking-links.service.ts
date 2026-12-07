// Blueprint: WF94
import {BadRequestException,ConflictException,HttpException,NotFoundException} from '@nestjs/common';
import type {Prisma,PrismaClient,MarketingTrackingLink} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize,assertVersion} from './x1-work-planning-domain.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {allowedDomainsFrom,destinationWithUtm,generateTrackingCode,isBotUserAgent,isTrackingCode,linkChannel,publicLinkUrl,utmFor,validateDestination,LEAD_CONSENT_TEXT_SETTING} from './tracking-links.js';
import {consentDigest} from './lead-capture.js';

/** v2.7 Part XIII WF94 tracking links. Authenticated management + session-less public resolution by code. */
const offline={externalEffectsAuthorized:false as const};
const id=(v:unknown,name:string)=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(v))throw new BadRequestException(name+' is invalid');return v;};
const optId=(v:unknown,name:string)=>v===undefined||v===null||v===''?null:id(v,name);
export const PUBLIC_ACTOR='public-lead-page';
export async function growthAudit(tx:Prisma.TransactionClient,org:string,actor:{type:'HUMAN'|'SYSTEM';id:string},action:string,objectType:string,objectId:string,data:Record<string,unknown>){
 await tx.auditEvent.create({data:{organizationId:org,actorType:actor.type,actorId:actor.id,action:'WF94_'+action,objectType,objectId,correlationId:randomUUID(),after:{...data,...offline} as Prisma.InputJsonValue}});
}
export function linkView(l:MarketingTrackingLink,visits=0,botVisits=0){
 return {id:l.id,code:l.code,url:publicLinkUrl(l.code),leadFormUrl:publicLinkUrl(l.code)+'?form=1',campaignId:l.campaignId,channel:l.channel,publicationId:l.publicationId,adRef:l.adRef,
  variant:l.variant,destinationUrl:l.destinationUrl,utm:l.utm,status:l.status,version:l.version,createdAt:l.createdAt.toISOString(),visits,botVisits,...offline};
}
/** Opens a transaction scoped to the tenant that owns `code`. The tenant never comes from the request body. */
export async function withLinkTenant<T>(db:PrismaClient,code:unknown,work:(tx:Prisma.TransactionClient,link:MarketingTrackingLink)=>Promise<T>):Promise<T>{
 if(!isTrackingCode(code))throw new NotFoundException('Link not found');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT set_config('app.marketing_link_code', ${code}, true)`;
  const link=await tx.marketingTrackingLink.findFirst({where:{code,status:'ACTIVE'}});
  if(!link)throw new NotFoundException('Link not found');
  await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${link.organizationId}, true)`;
  await tx.$queryRaw`SELECT set_config('app.marketing_link_code', '', true)`;
  return work(tx,link);
 });
}
export type GrowthSettingsReader=(tx:Prisma.TransactionClient,organizationId:string)=>Promise<Record<string,unknown>>;
export class TrackingLinkOperations{
 constructor(private readonly db:PrismaClient,private readonly codes:()=>string=()=>generateTrackingCode(),private readonly settingsOf:GrowthSettingsReader=effectiveSettingsInTransaction){}
 async list(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'leads:view');
   const links=await tx.marketingTrackingLink.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:200});
   const sums=await tx.marketingTrackingLinkVisitDay.groupBy({by:['linkId'],where:{organizationId:org,linkId:{in:links.map(l=>l.id)}},_sum:{visits:true,botVisits:true}});
   const by=new Map(sums.map(s=>[s.linkId,s._sum]));
   const settings=await this.settingsOf(tx,org);
   return {links:links.map(l=>linkView(l,by.get(l.id)?.visits??0,by.get(l.id)?.botVisits??0)),allowedDomains:allowedDomainsFrom(settings),
    consentTextConfigured:typeof settings[LEAD_CONSENT_TEXT_SETTING]==='string'&&!!(settings[LEAD_CONSENT_TEXT_SETTING] as string).trim(),...offline};
  });
 }
 async create(a:VerifiedIdentity,raw:unknown){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Body required');
  const b=raw as Record<string,unknown>,allowed=['campaignId','channel','publicationId','adRef','variant','destinationUrl'];
  if(Object.keys(b).some(k=>!allowed.includes(k)))throw new BadRequestException('Unexpected fields');
  const campaignId=id(b.campaignId,'campaignId'),channel=linkChannel(b.channel),publicationId=optId(b.publicationId,'publicationId'),adRef=optId(b.adRef,'adRef');
  const variant=b.variant===undefined||b.variant===null||b.variant===''?null:(typeof b.variant==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(b.variant)?b.variant:(()=>{throw new BadRequestException('variant must be 1-40 letters, digits, - or _');})());
  if(publicationId&&adRef)throw new BadRequestException('A link points to one publication or one ad, not both');
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'leads:manage');
   const settings=await this.settingsOf(tx,org);
   const destination=validateDestination(b.destinationUrl,allowedDomainsFrom(settings)).toString();
   if(!await tx.campaign.findFirst({where:{organizationId:org,id:campaignId},select:{id:true}}))throw new NotFoundException('Campaign not found');
   if(publicationId&&!await tx.campaignPublication.findFirst({where:{organizationId:org,id:publicationId,campaignId},select:{id:true}}))throw new NotFoundException('Publication not found in this campaign');
   const utm=utmFor({campaignId,channel,publicationId,adRef,variant});
   for(let attempt=0;attempt<4;attempt++){
    const code=this.codes();
    if(await tx.marketingTrackingLink.findUnique({where:{code},select:{id:true}}))continue; // invisible across tenants; unique index is the backstop
    const link=await tx.marketingTrackingLink.create({data:{organizationId:org,code,campaignId,channel,publicationId,adRef,variant,destinationUrl:destination,utm,createdBy:a.userId}});
    await growthAudit(tx,org,{type:'HUMAN',id:a.userId},'LINK_CREATED','MarketingTrackingLink',link.id,{campaignId,channel,publicationId,adRef,variant});
    return linkView(link);
   }
   throw new ConflictException('Could not allocate a unique link code; retry');
  });
 }
 async disable(a:VerifiedIdentity,linkId:unknown,raw:unknown){
  const b=(raw??{}) as Record<string,unknown>,org=a.organizationId,lid=id(linkId,'id');
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'leads:manage');
   const l=await tx.marketingTrackingLink.findFirst({where:{organizationId:org,id:lid}});if(!l)throw new NotFoundException('Link not found');
   assertVersion(l,b.expectedVersion);
   const row=await tx.marketingTrackingLink.update({where:{id:l.id},data:{status:'DISABLED',version:{increment:1}}});
   await growthAudit(tx,org,{type:'HUMAN',id:a.userId},'LINK_DISABLED','MarketingTrackingLink',l.id,{});
   return linkView(row);
  });
 }
 /** Public: count one visit (no IP, no PII; bots counted separately) and return the UTM-tagged destination. */
 async visit(code:unknown,userAgent:unknown,now=new Date()){
  return withLinkTenant(this.db,code,async(tx,link)=>{
   const day=now.toISOString().slice(0,10),bot=isBotUserAgent(userAgent);
   await tx.$executeRaw`INSERT INTO "MarketingTrackingLinkVisitDay" ("id","organizationId","linkId","day","visits","botVisits","updatedAt")
    VALUES (${randomUUID()},${link.organizationId},${link.id},${day},${bot?0:1},${bot?1:0},now())
    ON CONFLICT ("organizationId","linkId","day") DO UPDATE SET "visits"="MarketingTrackingLinkVisitDay"."visits"+${bot?0:1},
     "botVisits"="MarketingTrackingLinkVisitDay"."botVisits"+${bot?1:0},"updatedAt"=now()`;
   return {redirectUrl:destinationWithUtm(link.destinationUrl,link.utm as Record<string,string>),counted:!bot};
  });
 }
 /** Public: what the hosted lead page needs. Never returns tenant ids. */
 async form(code:unknown){
  return withLinkTenant(this.db,code,async(tx,link)=>{
   const settings=await this.settingsOf(tx,link.organizationId);
   const text=typeof settings[LEAD_CONSENT_TEXT_SETTING]==='string'?(settings[LEAD_CONSENT_TEXT_SETTING] as string).trim():'';
   const displayName=typeof settings['org.displayName']==='string'?settings['org.displayName'] as string:'';
   return {available:!!text,companyName:displayName,consentText:text||null,consentDigest:text?consentDigest(text):null};
  });
 }
}
export class GrowthRateLimited extends HttpException{constructor(retryAfter:number){super({message:'Too many submissions. Try again shortly.',retryAfter},429);}}
