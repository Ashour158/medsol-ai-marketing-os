import {requestBrandScope} from '../effective-permissions.js';
import {SyntheticConversionService} from '../synthetic-conversion.service.js';
import {buildCustomerDeliveryDossier} from '../customer-delivery-dossier.js';
import {DailyBriefService} from '../daily-brief.service.js';
import {MarketingPerformanceService} from '../marketing-performance.service.js';
import {ContentDraftingService} from '../content-drafting.service.js';
import {BrandMasterService} from '../brand-master.service.js';
import {MarketingLearningService} from '../marketing-learning.service.js';
import {MarketingCatalogService} from '../marketing-catalog.service.js';
import {MarketingReadService} from '../marketing-read.service.js';
import {BadRequestException,Body,Controller,Get,Post,Param,Query,Req} from '@nestjs/common';
import {CreateCampaignCommandSchema,TransitionCampaignCommandSchema} from '@medsol/contracts';
import {CampaignService} from '../campaign.service.js';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class PlanningHttpController {
 constructor(
  private readonly campaigns:CampaignService,
  private readonly reads:MarketingReadService,
  private readonly catalog:MarketingCatalogService,
  private readonly learning:MarketingLearningService,
  private readonly brandMaster:BrandMasterService,
  private readonly performance:MarketingPerformanceService,
  private readonly conversion:SyntheticConversionService,
  private readonly briefs:DailyBriefService,
  private readonly drafting:ContentDraftingService,
 ){}

 @Get('marketing/journeys/:id')
 offlineJourney(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.reads.offlineJourney(req.identity.organizationId,id);
 }

 @Get('marketing/journeys/:id/dossier')
 async customerDeliveryDossier(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  const organizationId=req.identity.organizationId;
  const [journey,performance,market,conversion]=await Promise.all([
   this.reads.offlineJourney(organizationId,id),
   this.performance.summary(organizationId,id),
   this.learning.trendBrief(organizationId),
   this.conversion.list(organizationId,req.identity,id)
  ]);
  return buildCustomerDeliveryDossier(organizationId,journey,performance,market,new Date(),conversion);
 }

 @Get('marketing/brief/daily')
 dailyBrief(@Req() req:MarketingHttpRequest){return this.briefs.daily(req.identity,req.query)}

 @Get('marketing/overview')
 overview(@Req() req:MarketingHttpRequest){return this.reads.overview(req.headers['x-organization-id'])}

 @Get('marketing/campaigns')
 listCampaigns(@Req() req:MarketingHttpRequest){return this.reads.campaigns(req.identity.organizationId,requestBrandScope(req.identity))}

 @Get('marketing/campaigns/portfolio')
 campaignPortfolio(@Req() req:MarketingHttpRequest){return this.campaigns.portfolio(req.identity.organizationId,requestBrandScope(req.identity));}

 @Get('marketing/campaigns/:id/phase')
 campaignPhase(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.campaigns.phase(req.identity.organizationId,id,requestBrandScope(req.identity));
 }

 @Get('marketing/campaigns/:id')
 campaignDetail(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.reads.campaign(req.identity.organizationId,id,requestBrandScope(req.identity))}

 @Post('marketing/objectives')
 createObjective(@Body() b:Parameters<MarketingCatalogService['createObjective']>[2],@Req() req:MarketingHttpRequest){return this.catalog.createObjective(req.headers['x-organization-id'],req.identity,b)}

 @Get('marketing/annual-plan')
 annualPlan(@Req() req:MarketingHttpRequest,@Query('year') year:unknown){return this.catalog.annualPlan(req.identity,year)}

 @Get('marketing/annual-plan/my-targets')
 annualPlanMyTargets(@Req() req:MarketingHttpRequest,@Query('year') year:unknown){return this.catalog.annualPlanMyTargets(req.identity,year)}

 @Post('marketing/annual-plan/draft')
 saveAnnualPlan(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.catalog.saveAnnualPlan(req.identity,b)}

 @Post('marketing/annual-plan/:id/review')
 reviewAnnualPlan(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.catalog.reviewAnnualPlan(req.identity,id,b)}

 /** WF115: a template-only draft for one target, owned by the requester. It cannot approve or publish; review stays with the role holder. */
 @Post('marketing/annual-plan/targets/:targetId/produce')
 async produceTarget(@Req() req:MarketingHttpRequest,@Param('targetId') targetId:string,@Body() b:unknown){
  const body=(b??{}) as Record<string,unknown>;
  const extra=Object.keys(body).filter(k=>k!=='campaignId');if(extra.length)throw new BadRequestException('Unknown field: '+extra[0]);
  const {planId,request}=await this.catalog.productionRequest(req.identity,targetId);
  const draft=await this.drafting.generate(req.identity,{...request,...(body.campaignId?{campaignId:body.campaignId}:{})},{templateOnly:true});
  await this.catalog.recordProduction(req.identity,planId,targetId,draft.id);
  return{draft,targetId,modelCall:false as const,externalEffectsAuthorized:false as const,requiresHumanReview:true as const};
 }

 @Get('marketing/objectives/quarterly')
 quarter(@Req() req:MarketingHttpRequest,@Query('period') period:unknown){return this.catalog.quarter(req.identity,period)}

 @Post('marketing/objectives/quarterly/rollover')
 rollQuarter(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.catalog.rollQuarter(req.identity,b)}

 @Post('marketing/objectives/:id/review')
 reviewQuarter(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.catalog.reviewQuarter(req.identity,id,b)}

 @Get('marketing/objectives')
 listObjectives(@Req() req:MarketingHttpRequest){return this.reads.objectives(req.headers['x-organization-id'])}

 @Get('marketing/products/synthetic-price-proposals')
 listSyntheticPricing(@Req() req:MarketingHttpRequest){return this.catalog.syntheticPriceProposals(req.identity.organizationId,req.identity)}

 @Post('marketing/products/synthetic-price-proposals')
 proposeSyntheticPricing(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.catalog.proposeSyntheticPrice(req.identity.organizationId,req.identity,b)}

 @Get('marketing/products')
 listProducts(@Req() req:MarketingHttpRequest){return this.reads.products(req.headers['x-organization-id'])}

 @Get('marketing/brand/active')
 activeBrand(@Req() req:MarketingHttpRequest){return this.brandMaster.active(req.identity.organizationId)}

 @Get('marketing/brand/revisions')
 brandRevisions(@Req() req:MarketingHttpRequest){return this.brandMaster.revisions(req.identity.organizationId)}

 @Post('marketing/brand/propose')
 proposeBrand(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.brandMaster.propose(req.identity.organizationId,req.identity.userId,b)}

 @Post('marketing/brand/decide')
 decideBrand(@Req() req:MarketingHttpRequest,@Body() b:{revisionId:string;decision:'APPROVE'|'REJECT';reason:string}){return this.brandMaster.decide(req.identity.organizationId,req.identity.userId,b?.revisionId,b?.decision,b?.reason)}

 @Get('marketing/campaigns/:id/channel-plans')
 listChannelPlans(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.campaigns.channelPlans(req.identity.organizationId,req.identity,id)}

 @Post('marketing/campaigns/:id/channel-plans/:approvalId/rehearse')
 rehearseChannelPlan(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Param('approvalId') approvalId:string,@Body() b:MarketingHttpBody){return this.campaigns.rehearseChannelPlan(req.identity.organizationId,req.identity,id,approvalId,b)}

 @Post('marketing/campaigns/:id/channel-plans')
 proposeChannelPlan(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.campaigns.proposeChannelPlan(req.identity.organizationId,req.identity,id,b)}

 @Post('marketing/campaigns')
 create(@Body() b:unknown,@Req() req:MarketingHttpRequest){return this.campaigns.create(CreateCampaignCommandSchema.parse(b),req.identity?.userId,requestBrandScope(req.identity))}

 @Post('marketing/campaigns/transition')
 transition(@Body() b:unknown,@Req() req:MarketingHttpRequest){return this.campaigns.transition(TransitionCampaignCommandSchema.parse(b),req.identity?.userId,requestBrandScope(req.identity))}
}
