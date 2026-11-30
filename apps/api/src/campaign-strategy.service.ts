import {BadRequestException,Injectable,NotFoundException} from '@nestjs/common';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {strategySummary,validateCampaignStrategy,type CampaignStrategy} from './campaign-strategy.js';

const ID=/^[A-Za-z0-9_-]{1,128}$/;
/** Close-out round 2 (E06): campaign strategy plans, stored and approved by the governed-profile owner (one per campaign). */
@Injectable()
export class CampaignStrategyService{
 constructor(private readonly db:PrismaService,private readonly profiles:GovernedProfileService){}
 private async campaign(org:string,campaignId:unknown){
  if(typeof campaignId!=='string'||!ID.test(campaignId))throw new BadRequestException('Invalid campaign');
  const c=await withMarketingTenant(this.db,org,tx=>tx.campaign.findFirst({where:{organizationId:org,id:campaignId},select:{id:true,name:true,status:true}}));
  if(!c)throw new NotFoundException('Campaign not found');
  return c;
 }
 async state(identity:VerifiedIdentity,campaignId:unknown){
  const c=await this.campaign(identity.organizationId,campaignId);
  const s=await this.profiles.state(identity,'CAMPAIGN_STRATEGY',c.id);
  const sum=(p:{content:unknown}|null)=>p?strategySummary(p.content as CampaignStrategy):null;
  return{...s,campaign:c,approvedSummary:sum(s.approved),workingSummary:sum(s.working),plannedOnly:true as const,externalEffectsAuthorized:false as const};
 }
 async save(identity:VerifiedIdentity,campaignId:unknown,body:unknown){
  const c=await this.campaign(identity.organizationId,campaignId);
  const b=(body&&typeof body==='object'&&!Array.isArray(body)?body:{}) as Record<string,unknown>;
  if(Object.hasOwn(b,'organizationId'))throw new BadRequestException('organizationId comes from your sign-in, not the request');
  const saved=await this.profiles.saveDraft(identity,'CAMPAIGN_STRATEGY',c.id,b.strategy,b.expectedVersion,validateCampaignStrategy);
  return{...saved,summary:strategySummary(saved.content as CampaignStrategy)};
 }
 async submit(identity:VerifiedIdentity,campaignId:unknown,profileId:unknown){
  await this.campaign(identity.organizationId,campaignId);
  // The plan must pass its own readiness checks before an approver spends time on it.
  return this.profiles.submit(identity,'CAMPAIGN_STRATEGY',profileId,content=>{
   const failed=strategySummary(content as CampaignStrategy).checks.filter(x=>!x.ok);
   if(failed.length)throw new BadRequestException('Fix before review: '+failed.map(x=>x.id+' ('+x.detail+')').join('; '));
  });
 }
 async decide(identity:VerifiedIdentity,campaignId:unknown,profileId:unknown,body:unknown){
  await this.campaign(identity.organizationId,campaignId);
  return this.profiles.decide(identity,'CAMPAIGN_STRATEGY',profileId,body);
 }
}
