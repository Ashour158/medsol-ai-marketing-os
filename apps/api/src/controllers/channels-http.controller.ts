import {SettingsService} from '../settings.service.js';
import {SocialCommunityCaseService} from '../social-community-case.service.js';
import {triageSocialDiscussion} from '@medsol/agent-runtime';
import {BadRequestException} from '@nestjs/common';
import {observanceSearchFromQuery,observanceIcsFromQuery,industryPackList} from '../observance-calendar-api.js';
import {ContentDraftingService} from '../content-drafting.service.js';
import {ProviderContractTrialService} from '../provider-contract-trial.service.js';
import {GovernedToolRegistryService} from '../governed-tool-registry.service.js';
import {PlatformIntegrationHubService} from '../platform-integration-hub.service.js';
import {VerifiedMediaEvidenceService} from '../verified-media-evidence.service.js';
import {CampaignPublicationService} from '../campaign-publication.service.js';
import {SyntheticAudienceEmailService} from '../synthetic-audience-email.service.js';
import {CreativeAssetService} from '../creative-asset.service.js';
import {MarketingPerformanceService} from '../marketing-performance.service.js';
import {Body,Controller,Get,Post,Param,Req} from '@nestjs/common';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class ChannelsHttpController {
 constructor(
  private readonly performance:MarketingPerformanceService,
  private readonly creativeAssets:CreativeAssetService,
  private readonly publications:CampaignPublicationService,
  private readonly integrationHub:PlatformIntegrationHubService,
  private readonly verifiedMedia:VerifiedMediaEvidenceService,
  private readonly syntheticEmail:SyntheticAudienceEmailService,
  private readonly governedTools:GovernedToolRegistryService,
  private readonly providerTrials:ProviderContractTrialService,
  private readonly communityCases:SocialCommunityCaseService,
  private readonly drafting:ContentDraftingService,
  private readonly settings:SettingsService,
 ){}

 @Post('marketing/social/discussions/triage-preview')
 triageDiscussion(@Req() req:MarketingHttpRequest,@Body() body:unknown){
  try{return triageSocialDiscussion(req.identity.organizationId,body);}
  catch(error){throw new BadRequestException(error instanceof Error?
   error.message:'Invalid simulated discussion input');}
 }

 @Get('marketing/social/cases')
 communityCaseList(@Req() req:MarketingHttpRequest){
  return this.communityCases.list(req.identity?.organizationId,req.identity,req.query?.brandId);
 }

 @Post('marketing/social/cases')
 communityCaseCreate(@Req() req:MarketingHttpRequest,@Body() b:unknown){
  return this.communityCases.create(req.identity?.organizationId,req.identity,b);
 }

 @Post('marketing/social/cases/:id/transition')
 communityCaseTransition(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){
  return this.communityCases.transition(req.identity?.organizationId,req.identity,id,b);
 }

 @Get('marketing/tools/registrations')
 toolRegistrations(@Req() req:MarketingHttpRequest){return this.governedTools.list(req.identity.organizationId,req.identity)}

 @Post('marketing/tools/registrations')
 registerTool(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.governedTools.register(req.identity.organizationId,req.identity,b)}

 @Post('marketing/tools/registrations/:id/approve')
 approveTool(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.governedTools.approve(req.identity.organizationId,req.identity,id,b?.expectedVersion)}

 @Post('marketing/tools/registrations/:id/revoke')
 revokeTool(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.governedTools.revoke(req.identity.organizationId,req.identity,id,b?.expectedVersion,b?.reason)}

 @Post('marketing/tools/registrations/:id/inspect')
 inspectTool(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.governedTools.inspect(req.identity.organizationId,req.identity,id,b?.toolKey,b?.requestedScope)}

 @Get('marketing/integrations/trials/history')
 trialHistory(@Req() req:MarketingHttpRequest){return this.providerTrials.history(req.identity.organizationId,req.identity)}

 @Get('marketing/integrations/trials/catalog')
 trialCatalog(@Req() req:MarketingHttpRequest){return this.providerTrials.catalog(req.identity.organizationId,req.identity)}

 @Post('marketing/integrations/trials/run')
 runProviderTrial(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.providerTrials.run(req.identity.organizationId,req.identity,b)}

 @Get('marketing/integrations/catalog')
 integrationProviderCatalog(){return this.integrationHub.catalog()}

 @Get('marketing/integrations')
 integrationConnections(@Req() req:MarketingHttpRequest){return this.integrationHub.list(req.identity.organizationId,req.query?.brandId)}

 @Post('marketing/integrations')
 registerIntegration(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.integrationHub.register(req.identity.organizationId,req.identity.userId,b)}

 @Get('marketing/integrations/:id/health')
 integrationHealth(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.integrationHub.connectionHealth(req.identity.organizationId,id)}

 @Get('marketing/integrations/:id')
 integrationConnection(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.integrationHub.get(req.identity.organizationId,id)}

 @Post('marketing/integrations/:id/suspend')
 suspendIntegration(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.integrationHub.change(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,'SUSPEND',b?.reason)}

 @Post('marketing/integrations/:id/revoke')
 revokeIntegration(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.integrationHub.change(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,'REVOKE',b?.reason)}

 @Post('marketing/media/evidence/:id/verify-offline')
 verifyOfflineRaster(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.verifiedMedia.verifyOfflineRaster(req.identity.organizationId,id);
 }

 @Post('marketing/media/evidence/:id/verify-motion-video')
 verifyMotionVideo(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.verifiedMedia.verifyOfflineMotionVideo(req.identity.organizationId,id);
 }

 @Get('marketing/media/evidence')
 mediaEvidenceList(@Req() req:MarketingHttpRequest){return this.verifiedMedia.list(req.identity.organizationId)}

 @Get('marketing/media/evidence/:id')
 mediaEvidence(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.verifiedMedia.get(req.identity.organizationId,id)}

 @Post('marketing/media/evidence/:id/revoke')
 revokeMediaEvidence(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.verifiedMedia.revoke(req.identity.organizationId,req.identity.userId,id,b?.reason)}

 @Get('marketing/audience/synthetic-contacts')
 syntheticAudienceList(@Req() req:MarketingHttpRequest){return this.syntheticEmail.listSyntheticContacts(req.identity.organizationId,req.identity,req.query?.brandId,req.query?.channel)}

 @Get('marketing/audience/loyalty/:id')
 loyaltyAccount(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.syntheticEmail.readLoyaltyAccount(req.identity.organizationId,req.identity,id)}

 @Post('marketing/audience/loyalty')
 proposeLoyalty(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.syntheticEmail.proposeLoyalty(req.identity.organizationId,req.identity,b)}

 @Get('marketing/audience/message-rehearsals')
 listMessageRehearsals(@Req() req:MarketingHttpRequest){return this.syntheticEmail.listMessageRehearsals(req.identity.organizationId,req.identity)}

 @Post('marketing/audience/message-rehearsals')
 rehearseMessage(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.syntheticEmail.rehearseMessage(req.identity.organizationId,req.identity,b)}

 @Post('marketing/audience/synthetic-contacts')
 createSyntheticAudienceContact(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.syntheticEmail.createSyntheticContact(req.identity.organizationId,req.identity,b)}

 @Post('marketing/audience/synthetic-contacts/:id/consent')
 syntheticConsent(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.syntheticEmail.recordSyntheticConsent(req.identity.organizationId,req.identity,id,b)}

 @Get('marketing/email/simulations')
 emailSimulationList(@Req() req:MarketingHttpRequest){return this.syntheticEmail.listEmailSimulations(req.identity.organizationId,req.identity)}

 @Post('marketing/email/simulations')
 simulateEmailJourney(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.syntheticEmail.simulateEmailJourney(req.identity.organizationId,req.identity,b)}

 @Get('marketing/publications')
 listPublicationIntents(@Req() req:MarketingHttpRequest){return this.publications.list(req.identity.organizationId,req.query?.campaignId)}

 @Post('marketing/publications')
 createPublicationIntent(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.publications.prepare(req.identity.organizationId,req.identity.userId,b)}

 @Get('marketing/calendar/observances')
 async observances(@Req() req:MarketingHttpRequest){const settings=await this.settings.effectiveSettings(req.identity.organizationId);return observanceSearchFromQuery(req.identity.organizationId,req.query,settings)}

 @Get('marketing/calendar/observances/ics')
 async observancesIcs(@Req() req:MarketingHttpRequest){const settings=await this.settings.effectiveSettings(req.identity.organizationId);return observanceIcsFromQuery(req.identity.organizationId,req.query,settings)}

 @Get('marketing/calendar/industry-packs')
 industryPacks(){return industryPackList()}

 @Get('marketing/drafts')
 listDrafts(@Req() req:MarketingHttpRequest){return this.drafting.list(req.identity,req.query)}

 @Post('marketing/drafts/generate')
 generateDraft(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.drafting.generate(req.identity,b)}

 @Get('marketing/drafts/:id')
 getDraft(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.drafting.get(req.identity,id)}

 @Post('marketing/drafts/:id/revise')
 reviseDraft(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.drafting.revise(req.identity,id,b)}

 @Post('marketing/drafts/:id/archive')
 archiveDraft(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.drafting.archive(req.identity,id)}

 @Post('marketing/calendar/plan-proposals')
 momentPlan(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.drafting.generate(req.identity,{...(b&&typeof b==='object'?b:{}),kind:'MOMENT_PLAN'})}

 @Get('marketing/publications/reschedules')
 calendarReschedules(@Req() req:MarketingHttpRequest){return this.publications.reschedules(req.identity.organizationId,req.identity)}

 @Post('marketing/publications/reschedules')
 requestCalendarReschedule(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.publications.requestReschedule(req.identity.organizationId,req.identity,b)}

 @Post('marketing/publications/reschedules/propose')
 proposeCalendarReschedules(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.publications.proposeRescheduleFixes(req.identity.organizationId,req.identity,b)}

 @Get('marketing/publications/editorial-calendar')
 editorialCalendar(@Req() req:MarketingHttpRequest){
  return this.publications.calendar(req.identity.organizationId,req.identity,req.query);
 }

 @Get('marketing/publications/creative-choices')
 publicationCreativeChoices(@Req() req:MarketingHttpRequest){return this.publications.creativeChoices(req.identity,req.query)}

 @Get('marketing/publications/:id')
 getPublicationIntent(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.publications.detail(req.identity.organizationId,id)}

 @Get('marketing/publications/:id/preflight')
 getPublicationPreflight(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.publications.preflight(req.identity.organizationId,id)}

 @Get('marketing/publications/:id/reconciliation')
 getPublicationReconciliation(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.publications.reconcileProviderDelivery(req.identity.organizationId,id)}

 @Get('marketing/publications/:id/release-readiness')
 getPublicationReleaseReadiness(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.publications.releaseReadiness(req.identity.organizationId,req.identity,id)}

 @Post('marketing/publications/:id/simulate')
 simulatePublication(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.publications.simulate(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,b?.scenario,b?.requestKey)}

 /** E16 live dispatch: blocked unless the five-condition live connector gate allows (off by default). */
 @Post('marketing/publications/:id/live-dispatch')
 dispatchPublicationLive(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.publications.dispatchLive(req.identity.organizationId,req.identity,id,b?.expectedVersion,b?.requestKey)}

 @Post('marketing/publications/:id/live-readback')
 verifyPublicationLive(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.publications.verifyLiveDispatch(req.identity.organizationId,req.identity,id)}

 @Post('marketing/publications/:id/cancel')
 cancelPublication(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.publications.cancel(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,b?.reason)}

 @Post('marketing/publications/:id/dispatch-hold')
 holdPublicationEgress(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.publications.placeDispatchHold(req.identity.organizationId,req.identity,id,b)}

 @Post('marketing/publications/:id/dispatch-reservation')
 stagePublicationDispatch(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.publications.reserveDispatchPreauthorization(req.identity.organizationId,req.identity,id,b)}

 @Post('marketing/publications/:id/dispatch-reservation/expire')
 expirePublicationDispatch(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.publications.expireDispatchPreauthorization(req.identity.organizationId,req.identity,id,b?.expectedVersion)}

 @Get('marketing/publications/:id/dispatch-reservation')
 readPublicationDispatch(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.publications.dispatchReservationStatus(req.identity.organizationId,id)}

 @Get('marketing/publications/:id/performance')
 async publicationPerformance(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  const publication=await this.publications.detail(req.identity.organizationId,id);
  const evidence=await this.performance.summary(req.identity.organizationId,publication.campaignId);
  return{publicationId:publication.id,publicationStatus:publication.status,
   measuredPlatformDelivery:false,providerReceiptVerified:false,
   performance:evidence};
 }

 @Post('marketing/assets/offline-raster')
 offlineRaster(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.creativeAssets.createOfflineRasterDraft(req.identity.organizationId,req.identity.userId,b);
 }

 @Post('marketing/assets/:id/offline-revisions')
 reviseOfflineCreative(@Req() req:MarketingHttpRequest,
  @Param('id') id:string,@Body() b:MarketingHttpBody){
  return this.creativeAssets.reviseOfflineRasterDraft(
   req.identity.organizationId,req.identity.userId,id,b);
 }

 @Post('marketing/assets/:id/offline-motion-video')
 saveOfflineMotionVideo(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){
  return this.creativeAssets.saveOfflineMotionVideo(req.identity.organizationId,req.identity.userId,id,b);
 }

 @Post('marketing/assets/:id/offline-layered-revisions')
 appendOfflineLayeredDraft(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){
  return this.creativeAssets.appendOfflineLayeredDraft(req.identity.organizationId,req.identity.userId,id,b);
 }

 @Get('marketing/assets/revisions/:id/layered-preview')
 offlineLayeredPreview(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.creativeAssets.offlineLayeredPreview(req.identity.organizationId,id);
 }

 @Get('marketing/assets/revisions/:id/motion-video-preview')
 motionVideoPreview(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.creativeAssets.offlineMotionVideoPreview(req.identity.organizationId,id);
 }

 @Get('marketing/assets/revisions/:id/offline-preview')
 offlineRasterPreview(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.creativeAssets.offlinePreview(req.identity.organizationId,id);
 }

 @Get('marketing/assets')
 listCreativeAssets(@Req() req:MarketingHttpRequest){return this.creativeAssets.list(req.identity.organizationId,req.query?.brandId)}

 @Post('marketing/assets')
 createCreativeAsset(@Req() req:MarketingHttpRequest,@Body() body:MarketingHttpBody){return this.creativeAssets.create(req.identity.organizationId,req.identity.userId,body)}

 @Get('marketing/assets/:id')
 getCreativeAsset(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.creativeAssets.detail(req.identity.organizationId,id)}

 @Post('marketing/assets/:id/revisions')
 createCreativeRevision(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() body:MarketingHttpBody){return this.creativeAssets.addRevision(req.identity.organizationId,req.identity.userId,id,body)}

 @Post('marketing/assets/revisions/:id/rights-review')
 reviewCreativeRights(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() body:MarketingHttpBody){return this.creativeAssets.reviewRights(req.identity.organizationId,req.identity.userId,id,body?.reason,body?.comparison)}

 @Post('marketing/assets/revisions/:id/submit-approval')
 submitCreativeApproval(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() body:MarketingHttpBody){return this.creativeAssets.submitForApproval(req.identity.organizationId,req.identity.userId,id,body)}

 @Get('marketing/assets/approvals/:id')
 creativeApprovalState(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.creativeAssets.reviewApprovalState(req.identity.organizationId,id)}
}
