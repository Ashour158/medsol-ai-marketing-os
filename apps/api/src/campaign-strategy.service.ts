import {BadRequestException,ConflictException,Injectable,NotFoundException} from '@nestjs/common';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {RevenueBriefOperations} from './revenue-brief.service.js';
import {proposeFromResults} from './strategy-feedback.js';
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

 /** Part XV (E23/WF11): results → strategy proposal. Preview only; nothing is stored. Needs analytics:view (revenue brief owner). */
 async resultsProposal(identity:VerifiedIdentity,campaignId:unknown,now=new Date()){
  const c=await this.campaign(identity.organizationId,campaignId);
  const s=await this.profiles.state(identity,'CAMPAIGN_STRATEGY',c.id);
  if(!s.approved)return{campaign:c,status:'NO_APPROVED_STRATEGY' as const,reason:'Approve a campaign strategy before results can propose changes to it.',
   evidence:[],changes:[],proposed:null,basedOnVersion:null,workingDraftExists:!!s.working,aiGenerated:false,autoApplied:false,requiresHumanApproval:true,externalEffectsAuthorized:false};
  const brief=await new RevenueBriefOperations(this.db).brief(identity,{days:90},now);
  const rows=brief.rows.filter(r=>r.level==='SOURCE'&&r.campaignId===c.id);
  const f=proposeFromResults(s.approved.content as CampaignStrategy,rows.map(r=>({linkChannel:r.channel,leads:r.leads,simulatedLeads:r.simulatedLeads,qualified:r.qualified})),now.toISOString().slice(0,10));
  return{campaign:c,...f,basedOnVersion:s.approved.version,windowDays:brief.windowDays,workingDraftExists:!!s.working};
 }
 /** Saves the proposal as a new DRAFT through the governed-profile owner (audited there). The normal submit → independent decide applies. */
 async draftFromResults(identity:VerifiedIdentity,campaignId:unknown,now=new Date()){
  const p=await this.resultsProposal(identity,campaignId,now);
  if(p.status!=='PROPOSED'||!p.proposed)throw new BadRequestException('No proposal to save: '+p.reason);
  if(p.workingDraftExists)throw new ConflictException('A strategy draft or review is already open; finish or discard it before saving a results proposal');
  const latest=await this.profiles.state(identity,'CAMPAIGN_STRATEGY',p.campaign.id);
  const version=latest.history[0]?.version??0;
  const saved=await this.profiles.saveDraft(identity,'CAMPAIGN_STRATEGY',p.campaign.id,p.proposed,version,validateCampaignStrategy,
   {source:'RESULTS_FEEDBACK',basedOnVersion:p.basedOnVersion,changes:p.changes.map(x=>({...x})),reason:p.reason,aiGenerated:false});
  return{...saved,summary:strategySummary(saved.content as CampaignStrategy),changes:p.changes,reason:p.reason,requiresHumanApproval:true as const,externalEffectsAuthorized:false as const};
 }
}
