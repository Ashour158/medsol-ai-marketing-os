import {OperationsReadinessController} from './controllers/r3e-operations.controller.js';
import {OperationsReadiness,requiredWorkers} from './operations-readiness.js';
import {requestTelemetry,SafeJsonLogger} from './request-telemetry.js';
// Close-out Z7
import {Z7bAgentLearningController} from './controllers/z7b-agent-learning.controller.js';
import {Z7WorkforceRuntimeController} from './controllers/z7-workforce-runtime.controller.js';
import {Y3WorkFinanceController} from './controllers/y3-work-finance.controller.js';
// Close-out Z4b
import {Z4bCadenceController} from './controllers/z4b-cadence.controller.js';
// Close-out Y1
import {Y1ContentController} from './controllers/y1-content.controller.js';
// Close-out Y2
// Close-out Z5b
import {Z5bConfigurationController} from './controllers/z5b-configuration.controller.js';
import {Y2AdminController} from './controllers/y2-admin.controller.js';
import type {NestExpressApplication} from '@nestjs/platform-express';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {Y5Controller} from './controllers/y5.controller.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {CloseoutMediaController} from './controllers/co-y6-media.controller.js';
import {X3CreativeController} from './controllers/x3-creative.controller.js';
import {X4AdminController} from './controllers/x4-admin.controller.js';
import {X5WorkforceController} from './controllers/x5-workforce.controller.js';
import {X6IntegrationsController} from './controllers/x6-integrations.controller.js';
import {K8Controller} from './controllers/k8.controller.js';
import {K9Controller} from './controllers/k9.controller.js';
import {K10Controller} from './controllers/k10.controller.js';
import {Y6RenderController} from './controllers/y6-render.controller.js';
import {Y6RenderingService} from './y6-rendering.service.js';
import {M1MotionController} from './controllers/m1-motion.controller.js';
import {MotionStudioService} from './motion-studio.service.js';
import {MotionRenderWorker} from './motion-render.worker.js';
// Close-out Z6
// Close-out Z6b
import {Z6bPlanningController} from './controllers/z6b-planning.controller.js';
import {Z6PlanningController} from './controllers/z6-planning.controller.js';
import {ConfigReportingService} from './config-reporting.service.js';
import {WorkflowStudioService} from './workflow-studio.service.js';
import {X1WorkController} from './controllers/x1-work.controller.js';
import {Y4HandoffController} from './controllers/y4-handoff.controller.js';
import {X2EventsFieldController} from './controllers/x2-events-field.controller.js';
import {DashboardService} from './dashboard.service.js';
import {SettingsService} from './settings.service.js';
import {AppManagementService} from './app-management.service.js';
import {SyntheticConversionService} from './synthetic-conversion.service.js';
import {SocialCommunityCaseService} from './social-community-case.service.js';
import {buildCustomerDeliveryDossier} from './customer-delivery-dossier.js';
import {triageSocialDiscussion} from '@medsol/agent-runtime';
import {BadRequestException} from '@nestjs/common';
import {observanceSearchFromQuery,observanceIcsFromQuery,industryPackList} from './observance-calendar-api.js';
import {WorkspaceLayoutService} from './workspace-layout.service.js';
import {NotificationService} from './notification.service.js';
import {ReportingService} from './reporting.service.js';
import {reportCsv} from './report-catalog.js';
import {ContentDraftingService} from './content-drafting.service.js';
import {K6Controller} from './controllers/k6.controller.js';
import {K7Controller} from './controllers/k7.controller.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {C2StrategyController} from './controllers/c2-strategy.controller.js';
import {CompanyBrandService,ComplianceService,MarketIntelService,QualityService} from './k6.service.js';
import {DailyBriefService} from './daily-brief.service.js';
import {assertStartupAuthConfiguration} from './runtime-auth-configuration.js';
import {AgentManifestReleaseService} from './agent-manifest-release.service.js';
import {ensureRuntimeReady,type RuntimeRole} from './deployment-readiness.js';
import 'reflect-metadata'; import {ProviderContractTrialService} from './provider-contract-trial.service.js'; import {GovernedToolRegistryService} from './governed-tool-registry.service.js'; import {PlatformIntegrationHubService} from './platform-integration-hub.service.js'; import {VerifiedMediaEvidenceService} from './verified-media-evidence.service.js'; import {CampaignPublicationService} from './campaign-publication.service.js';
import {SyntheticAudienceEmailService} from './synthetic-audience-email.service.js'; import {CreativeAssetService} from './creative-asset.service.js'; import {TenantBrandService} from './tenant-brand.service.js'; import {TenantRolePolicyService} from './tenant-role-policy.service.js'; import {MarketingWorkerHealthService} from './marketing-worker-health.service.js'; import {MarketingIncidentResponseService} from './marketing-incident-response.service.js'; import {MarketingPerformanceService} from './marketing-performance.service.js'; import {MarketingCommandCenterService} from './marketing-command-center.service.js'; import {BrandMasterService} from './brand-master.service.js'; import {BrainHandoffConsumer} from './brain-handoff-consumer.service.js'; import {SkillReleaseService} from './skill-release.service.js'; import {ScientificLiteratureConnector} from './scientific-literature.connector.js'; import {BrainDispatchWorker} from './brain-dispatch.worker.js'; import {BrainRunExecutorService} from './brain-run-executor.service.js'; import {BrainRunLedgerService} from './brain-run-ledger.service.js'; import {MarketingLearningService} from './marketing-learning.service.js'; import {randomUUID} from 'node:crypto'; import {MarketingBrainService} from './marketing-brain.service.js'; import {DeliveryOperationsService} from './delivery-operations.service.js'; import {WorkflowLeaseService} from './workflow-lease.service.js'; import {ModelBudgetService} from './model-budget.service.js'; import {GovernedModelService} from './governed-model.service.js'; import {AuthSessionService} from './auth-session.service.js'; import {MarketingCatalogService} from './marketing-catalog.service.js'; import {MarketingReadService} from './marketing-read.service.js'; import {APP_GUARD} from '@nestjs/core'; import {BootstrapAuthGuard} from './bootstrap-auth.guard.js'; import {NestFactory} from '@nestjs/core'; import {Body,Controller,Get,Module,Post,Param,Req,ForbiddenException,ServiceUnavailableException} from '@nestjs/common'; import {MarketingRequestSchema,CreateCampaignCommandSchema,TransitionCampaignCommandSchema,ApproveObjectCommandSchema,getBlueprintV2Inventory} from '@medsol/contracts'; import {PrismaService} from './prisma.service.js'; import {OutboxService} from './outbox.service.js'; import {CampaignService} from './campaign.service.js'; import {ApprovalService} from './approval.service.js'; import {MarketingOrchestratorService} from './marketing-orchestrator.service.js'; import {AgentService} from './agent.service.js'; import {MarketingWorkflowService} from './marketing-workflow.service.js'; import {OutboxPublisherService} from './outbox-publisher.service.js'; import {InboxService} from './inbox.service.js';
@Controller() class AppController{constructor(private readonly orchestrator:MarketingOrchestratorService,private readonly campaigns:CampaignService,private readonly approvals:ApprovalService,private readonly agents:AgentService,private readonly workflows:MarketingWorkflowService,private readonly reads:MarketingReadService,private readonly catalog:MarketingCatalogService,private readonly sessions:AuthSessionService,private readonly modelBudgets:ModelBudgetService,private readonly deliveries:DeliveryOperationsService,private readonly brain:MarketingBrainService,private readonly learning:MarketingLearningService,private readonly literature:ScientificLiteratureConnector,private readonly brandMaster:BrandMasterService,private readonly skillRelease:SkillReleaseService,private readonly brainRuns:BrainRunLedgerService,private readonly brainExecutor:BrainRunExecutorService,private readonly commandCenter:MarketingCommandCenterService,private readonly performance:MarketingPerformanceService,private readonly incidentResponses:MarketingIncidentResponseService,private readonly workerHealth:MarketingWorkerHealthService,private readonly tenantBrands:TenantBrandService,private readonly tenantRoles:TenantRolePolicyService,private readonly creativeAssets:CreativeAssetService,private readonly publications:CampaignPublicationService,private readonly integrationHub:PlatformIntegrationHubService,private readonly verifiedMedia:VerifiedMediaEvidenceService,private readonly syntheticEmail:SyntheticAudienceEmailService,private readonly governedTools:GovernedToolRegistryService,private readonly providerTrials:ProviderContractTrialService,private readonly agentManifests:AgentManifestReleaseService,private readonly communityCases:SocialCommunityCaseService,private readonly conversion:SyntheticConversionService,private readonly prisma:PrismaService,private readonly workspaceLayouts:WorkspaceLayoutService,private readonly notificationsService:NotificationService,private readonly reporting:ReportingService,private readonly drafting:ContentDraftingService,private readonly briefs:DailyBriefService,private readonly dashboards:DashboardService,private readonly settings:SettingsService,private readonly appManagement:AppManagementService){} @Get('health') health(){return{status:'ok',service:'medsol-ai-marketing-api',version:'0.3.0'}}
 @Get('readyz') async readyz(){try{
  const rows=await this.prisma.$queryRaw<RuntimeRole[]>`SELECT r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb FROM pg_roles r WHERE r.rolname=current_user`;
  return ensureRuntimeReady(rows,process.env.NODE_ENV==='production');
 }catch{throw new ServiceUnavailableException('Application not ready')}} @Post('marketing/sessions') createSession(@Body() b:any,@Req() req:any){if(!req.identity)throw new ForbiddenException('OIDC required');return this.sessions.register(req.identity.organizationId,req.identity.userId,b?.expiresAt)} @Post('marketing/sessions/revoke') revokeSession(@Req() req:any){if(!req.identity)throw new ForbiddenException('OIDC required');return this.sessions.revoke(req.identity.organizationId,req.identity.userId,req.headers['x-marketing-session-id'])} @Get('marketing/me') me(@Req() req:any){if(!req.identity)throw new ForbiddenException('Verified OIDC identity required');return {userId:req.identity.userId,organizationId:req.identity.organizationId,email:req.identity.email,role:req.identity.role}}
 /** Read-only governed social triage suggestion. No remote social API,
  * inbox write, customer profile, autonomous reply or model invocation. */
 @Post('marketing/social/discussions/triage-preview')
 triageDiscussion(@Req() req:any,@Body() body:unknown){
  try{return triageSocialDiscussion(req.identity.organizationId,body);}
  catch(error){throw new BadRequestException(error instanceof Error?
   error.message:'Invalid simulated discussion input');}
 }
 @Get('marketing/learning/watches') reviewedWatchList(@Req() req:any){
  return this.learning.listReviewedWatches(req.identity.organizationId,req.identity);
 }
 @Post('marketing/learning/watches') reviewedWatchCreate(@Req() req:any,@Body() b:unknown){
  return this.learning.createReviewedWatch(req.identity.organizationId,req.identity,b);
 }
 @Post('marketing/learning/watches/:id/transition') reviewedWatchTransition(@Req() req:any,@Param('id') id:string,@Body() b:unknown){
  return this.learning.transitionReviewedWatch(req.identity.organizationId,req.identity,id,b);
 }
 @Post('marketing/performance/experiments') proposeExperiment(@Req() req:any,@Body() b:unknown){
  return this.performance.proposeExperiment(req.identity.organizationId,req.identity,b);
 }
 @Get('marketing/performance/experiments/:id') experimentReport(@Req() req:any,@Param('id') id:string){
  return this.performance.experimentReport(req.identity.organizationId,req.identity,id);
 }
 @Get('marketing/performance/forms') conversionForms(@Req() req:any){
  return this.conversion.list(req.identity.organizationId,req.identity,req.query?.campaignId);
 }
 @Post('marketing/performance/forms') conversionFormCreate(@Req() req:any,@Body() b:unknown){
  return this.conversion.create(req.identity.organizationId,req.identity,b);
 }
 @Post('marketing/performance/forms/:id/submit') conversionSubmit(@Req() req:any,@Param('id') id:string,@Body() b:unknown){
  return this.conversion.submit(req.identity.organizationId,req.identity,id,b);
 }
 @Post('marketing/performance/submissions/:id/qualification') conversionQualification(@Req() req:any,@Param('id') id:string,@Body() b:unknown){
  return this.conversion.qualify(req.identity.organizationId,req.identity,id,b);
 }
 @Get('marketing/social/cases') communityCaseList(@Req() req:any){
  return this.communityCases.list(req.identity?.organizationId,req.identity,req.query?.brandId);
 }
 @Post('marketing/social/cases') communityCaseCreate(@Req() req:any,@Body() b:unknown){
  return this.communityCases.create(req.identity?.organizationId,req.identity,b);
 }
 @Post('marketing/social/cases/:id/transition') communityCaseTransition(@Req() req:any,@Param('id') id:string,@Body() b:unknown){
  return this.communityCases.transition(req.identity?.organizationId,req.identity,id,b);
 }
 @Get('marketing/journeys/:id') offlineJourney(@Req() req:any,@Param('id') id:string){
  return this.reads.offlineJourney(req.identity.organizationId,id);
 }
 @Get('marketing/journeys/:id/dossier') async customerDeliveryDossier(@Req() req:any,@Param('id') id:string){
  const organizationId=req.identity.organizationId;
  const [journey,performance,market,conversion]=await Promise.all([
   this.reads.offlineJourney(organizationId,id),
   this.performance.summary(organizationId,id),
   this.learning.trendBrief(organizationId),
   this.conversion.list(organizationId,req.identity,id)
  ]);
  return buildCustomerDeliveryDossier(organizationId,journey,performance,market,new Date(),conversion);
 }
 @Get('marketing/agents/manifests/baseline/:id') agentManifestBaseline(@Req() req:any,@Param('id') id:string){return this.agentManifests.baseline(req.identity.organizationId,req.identity,id)}
 @Get('marketing/agents/manifests') agentManifestsList(@Req() req:any){return this.agentManifests.list(req.identity.organizationId,req.identity,req.query?.agentId)}
 @Post('marketing/agents/specialists/rehearse') requestSpecialistRehearsal(@Req() req:any,@Body() b:any){return this.agents.requestSpecialistRehearsal(req.identity,b)}
 @Post('marketing/agents/specialists/allocation-request') requestAllocatedSpecialist(@Req() req:any,@Body() b:unknown){return this.agents.requestAllocatedSpecialistRehearsal(req.identity,b)}
 @Post('marketing/agents/specialists/allocation-preview') previewSpecialistAllocation(@Req() req:any,@Body() b:unknown){return this.agents.previewSpecialistAllocation(req.identity,b)}
 @Post('marketing/agents/specialists/execute-batch') executeSpecialistBatch(@Req() req:any,@Body() b:unknown){return this.agents.executeSpecialistBatch(req.identity,b)}
 @Post('marketing/agents/specialists/execute-rehearsal') executeSpecialistRehearsal(@Req() req:any,@Body() b:any){return this.agents.executeSpecialistRehearsal(req.identity,b)}
 @Get('marketing/agents/specialists') specialistRegistry(@Req() req:any){return this.agentManifests.specialistRegistry(req.identity.organizationId,req.identity)}
 @Post('marketing/agents/specialists') requestSpecialist(@Req() req:any,@Body() b:any){return this.agentManifests.requestSpecialist(req.identity.organizationId,req.identity,b)}
 @Post('marketing/agents/team-preview') teamPreview(@Req() req:any,@Body() b:any){return this.agentManifests.teamPreview(req.identity.organizationId,req.identity,b)}
 @Post('marketing/agents/manifests/preview') agentManifestPreview(@Req() req:any,@Body() b:any){return this.agentManifests.preview(req.identity.organizationId,req.identity,b?.manifest)}
 @Post('marketing/agents/manifests') agentManifestPropose(@Req() req:any,@Body() b:any){return this.agentManifests.propose(req.identity.organizationId,req.identity,b)}
 @Post('marketing/agents/manifests/:id/approve') agentManifestApprove(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.agentManifests.approve(req.identity.organizationId,req.identity,id,b?.expectedRevision)}
 @Post('marketing/agents/manifests/:id/activate') agentManifestActivate(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.agentManifests.activate(req.identity.organizationId,req.identity,id,b?.expectedAgentVersion)}
 @Post('marketing/agents/manifests/:id/revoke') agentManifestRevoke(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.agentManifests.revoke(req.identity.organizationId,req.identity,id,b?.reason)}
 @Post('marketing/agents/manifests/:id/rollback') agentManifestRollback(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.agentManifests.rollback(req.identity.organizationId,req.identity,id,b?.expectedAgentVersion,b?.reason)}
 @Get('marketing/tools/registrations') toolRegistrations(@Req() req:any){return this.governedTools.list(req.identity.organizationId,req.identity)}
 @Post('marketing/tools/registrations') registerTool(@Req() req:any,@Body() b:any){return this.governedTools.register(req.identity.organizationId,req.identity,b)}
 @Post('marketing/tools/registrations/:id/approve') approveTool(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.governedTools.approve(req.identity.organizationId,req.identity,id,b?.expectedVersion)}
 @Post('marketing/tools/registrations/:id/revoke') revokeTool(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.governedTools.revoke(req.identity.organizationId,req.identity,id,b?.expectedVersion,b?.reason)}
 @Post('marketing/tools/registrations/:id/inspect') inspectTool(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.governedTools.inspect(req.identity.organizationId,req.identity,id,b?.toolKey,b?.requestedScope)}
 @Get('marketing/integrations/trials/history') trialHistory(@Req() req:any){return this.providerTrials.history(req.identity.organizationId,req.identity)}
 @Get('marketing/integrations/trials/catalog') trialCatalog(@Req() req:any){return this.providerTrials.catalog(req.identity.organizationId,req.identity)}
 @Post('marketing/integrations/trials/run') runProviderTrial(@Req() req:any,@Body() b:any){return this.providerTrials.run(req.identity.organizationId,req.identity,b)}
 @Get('marketing/integrations/catalog') integrationProviderCatalog(){return this.integrationHub.catalog()}
 @Get('marketing/integrations') integrationConnections(@Req() req:any){return this.integrationHub.list(req.identity.organizationId,req.query?.brandId)}
 @Post('marketing/integrations') registerIntegration(@Req() req:any,@Body() b:any){return this.integrationHub.register(req.identity.organizationId,req.identity.userId,b)}
 @Get('marketing/integrations/:id/health') integrationHealth(@Req() req:any,@Param('id') id:string){return this.integrationHub.connectionHealth(req.identity.organizationId,id)}
 @Get('marketing/integrations/:id') integrationConnection(@Req() req:any,@Param('id') id:string){return this.integrationHub.get(req.identity.organizationId,id)}
 @Post('marketing/integrations/:id/suspend') suspendIntegration(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.integrationHub.change(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,'SUSPEND',b?.reason)}
 @Post('marketing/integrations/:id/revoke') revokeIntegration(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.integrationHub.change(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,'REVOKE',b?.reason)}
 @Post('marketing/media/evidence/:id/verify-offline') verifyOfflineRaster(@Req() req:any,@Param('id') id:string){
  return this.verifiedMedia.verifyOfflineRaster(req.identity.organizationId,id);
 }
 @Get('marketing/media/evidence') mediaEvidenceList(@Req() req:any){return this.verifiedMedia.list(req.identity.organizationId)}
 @Get('marketing/media/evidence/:id') mediaEvidence(@Req() req:any,@Param('id') id:string){return this.verifiedMedia.get(req.identity.organizationId,id)}
 @Post('marketing/media/evidence/:id/revoke') revokeMediaEvidence(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.verifiedMedia.revoke(req.identity.organizationId,req.identity.userId,id,b?.reason)}
 @Get('marketing/audience/synthetic-contacts') syntheticAudienceList(@Req() req:any){return this.syntheticEmail.listSyntheticContacts(req.identity.organizationId,req.identity,req.query?.brandId,req.query?.channel)}
 @Get('marketing/audience/loyalty/:id') loyaltyAccount(@Req() req:any,@Param('id') id:string){return this.syntheticEmail.readLoyaltyAccount(req.identity.organizationId,req.identity,id)}
 @Post('marketing/audience/loyalty') proposeLoyalty(@Req() req:any,@Body() b:any){return this.syntheticEmail.proposeLoyalty(req.identity.organizationId,req.identity,b)}
 @Get('marketing/audience/message-rehearsals') listMessageRehearsals(@Req() req:any){return this.syntheticEmail.listMessageRehearsals(req.identity.organizationId,req.identity)}
 @Post('marketing/audience/message-rehearsals') rehearseMessage(@Req() req:any,@Body() b:any){return this.syntheticEmail.rehearseMessage(req.identity.organizationId,req.identity,b)}
 @Post('marketing/audience/synthetic-contacts') createSyntheticAudienceContact(@Req() req:any,@Body() b:any){return this.syntheticEmail.createSyntheticContact(req.identity.organizationId,req.identity,b)}
 @Post('marketing/audience/synthetic-contacts/:id/consent') syntheticConsent(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.syntheticEmail.recordSyntheticConsent(req.identity.organizationId,req.identity,id,b)}
 @Get('marketing/email/simulations') emailSimulationList(@Req() req:any){return this.syntheticEmail.listEmailSimulations(req.identity.organizationId,req.identity)}
 @Post('marketing/email/simulations') simulateEmailJourney(@Req() req:any,@Body() b:any){return this.syntheticEmail.simulateEmailJourney(req.identity.organizationId,req.identity,b)}
 @Get('marketing/publications') listPublicationIntents(@Req() req:any){return this.publications.list(req.identity.organizationId,req.query?.campaignId)}
 @Post('marketing/publications') createPublicationIntent(@Req() req:any,@Body() b:any){return this.publications.prepare(req.identity.organizationId,req.identity.userId,b)}
 /** Marketing-moments calendar: national, religious, commercial and industry
  * awareness observances. Read-only reference data, never a schedule write. */
 @Get('marketing/calendar/observances') async observances(@Req() req:any){const settings=await this.settings.effectiveSettings(req.identity.organizationId);return observanceSearchFromQuery(req.identity.organizationId,req.query,settings)}
 @Get('marketing/calendar/observances/ics') async observancesIcs(@Req() req:any){const settings=await this.settings.effectiveSettings(req.identity.organizationId);return observanceIcsFromQuery(req.identity.organizationId,req.query,settings)}
 @Get('marketing/calendar/industry-packs') industryPacks(){return industryPackList()}
 /** K1 managed workspace tabs: presentation layout only, never authorization. */
 @Get('marketing/workspace/layout') workspaceLayout(@Req() req:any){return this.workspaceLayouts.get(req.identity.organizationId)}
 @Post('marketing/workspace/layout') saveWorkspaceLayout(@Req() req:any,@Body() b:unknown){return this.workspaceLayouts.save(req.identity.organizationId,req.identity,b)}
 /** K2 notifications (in-app, derived from canonical owners) and read-only reporting. */
 @Get('marketing/notifications') notifications(@Req() req:any){return this.notificationsService.list(req.identity,req.query)}
 @Get('marketing/notifications/unread-count') notificationUnread(@Req() req:any){return this.notificationsService.unreadCount(req.identity)}
 @Post('marketing/notifications/read') notificationRead(@Req() req:any,@Body() b:unknown){return this.notificationsService.markRead(req.identity,b)}
 @Get('marketing/notifications/preferences') notificationPrefs(@Req() req:any){return this.notificationsService.preferences(req.identity)}
 @Post('marketing/notifications/preferences') saveNotificationPrefs(@Req() req:any,@Body() b:unknown){return this.notificationsService.savePreferences(req.identity,b)}
 @Get('marketing/dashboards/executive') dashboard0(@Req() req:any){return this.dashboards.read(req.identity,'executive',req.query)}
 @Get('marketing/dashboards/campaigns') dashboard1(@Req() req:any){return this.dashboards.read(req.identity,'campaigns',req.query)}
 @Get('marketing/dashboards/approvals') dashboard2(@Req() req:any){return this.dashboards.read(req.identity,'approvals',req.query)}
 @Get('marketing/dashboards/workload') dashboard3(@Req() req:any){return this.dashboards.read(req.identity,'workload',req.query)}
 @Get('marketing/dashboards/ai-usage') dashboard4(@Req() req:any){return this.dashboards.read(req.identity,'ai-usage',req.query)}
 @Get('marketing/dashboards/layouts') dashboardLayouts(@Req() req:any){return this.dashboards.layouts(req.identity)}
 @Post('marketing/dashboards/layouts') saveDashboard(@Req() req:any,@Body() b:unknown){return this.dashboards.save(req.identity,b)}
 @Post('marketing/dashboards/layouts/shared') shareDashboard(@Req() req:any,@Body() b:unknown){return this.dashboards.save(req.identity,b,true)}
 @Get('marketing/admin/settings') adminSettings(@Req() req:any){return this.settings.get(req.identity,req.query?.scope,req.query?.ref)}
 @Post('marketing/admin/settings/update') updateSettings(@Req() req:any,@Body() b:unknown){return this.settings.update(req.identity,b)}
 @Get('marketing/admin/settings/schema') settingsSchema(@Req() req:any){return this.settings.schema(req.identity)}
 @Get('marketing/admin/settings/claims-review') settingsClaims(@Req() req:any){return this.settings.claimsReview(req.identity)}
 @Get('marketing/admin/integrations-overview') appIntegrations(@Req() req:any){return this.appManagement.integrations(req.identity)}
 @Get('marketing/admin/audit') adminAudit(@Req() req:any){return this.appManagement.audit(req.identity,req.query)}
 @Get('marketing/admin/audit/export') exportAudit(@Req() req:any){return this.appManagement.exportAudit(req.identity,req.query)}
 @Get('marketing/reports') reportCatalog(@Req() req:any){return this.reporting.catalog(req.identity)}
 @Get('marketing/reports/schedules') reportSchedules(@Req() req:any){return this.reporting.listSchedules(req.identity)}
 @Post('marketing/reports/schedules') createReportSchedule(@Req() req:any,@Body() b:unknown){return this.reporting.createSchedule(req.identity,b)}
 @Post('marketing/reports/schedules/:id/disable') disableReportSchedule(@Req() req:any,@Param('id') id:string){return this.reporting.disableSchedule(req.identity,id)}
 @Get('marketing/reports/:id/csv') async reportCsvExport(@Req() req:any,@Param('id') id:string){
  const r=await this.reporting.run(req.identity,id,req.query);
  return{organizationId:r.organizationId,filename:r.reportId+'-'+r.from+'-to-'+r.to+'.csv',contentType:'text/csv',csv:reportCsv(r),mutatesState:false};
 }
 @Get('marketing/reports/:id') runReport(@Req() req:any,@Param('id') id:string){return this.reporting.run(req.identity,id,req.query)}
 /** K3 governed drafting (budgeted model or labelled template), WF42 daily brief and moment content plans. Internal drafts only. */
 @Get('marketing/ai/status') aiStatus(@Req() req:any){return this.drafting.status(req.identity)}
 @Get('marketing/brief/daily') dailyBrief(@Req() req:any){return this.briefs.daily(req.identity,req.query)}
 @Get('marketing/drafts') listDrafts(@Req() req:any){return this.drafting.list(req.identity,req.query)}
 @Post('marketing/drafts/generate') generateDraft(@Req() req:any,@Body() b:unknown){return this.drafting.generate(req.identity,b)}
 @Get('marketing/drafts/:id') getDraft(@Req() req:any,@Param('id') id:string){return this.drafting.get(req.identity,id)}
 @Post('marketing/drafts/:id/revise') reviseDraft(@Req() req:any,@Param('id') id:string,@Body() b:unknown){return this.drafting.revise(req.identity,id,b)}
 @Post('marketing/drafts/:id/archive') archiveDraft(@Req() req:any,@Param('id') id:string){return this.drafting.archive(req.identity,id)}
 @Post('marketing/calendar/plan-proposals') momentPlan(@Req() req:any,@Body() b:any){return this.drafting.generate(req.identity,{...(b&&typeof b==='object'?b:{}),kind:'MOMENT_PLAN'})}
 // Close-out round 2 (E07/E08): moving approved slots through a new independent approval; conflict fixes as move requests.
 @Get('marketing/publications/reschedules') calendarReschedules(@Req() req:any){return this.publications.reschedules(req.identity.organizationId,req.identity)}
 @Post('marketing/publications/reschedules') requestCalendarReschedule(@Req() req:any,@Body() b:unknown){return this.publications.requestReschedule(req.identity.organizationId,req.identity,b)}
 @Post('marketing/publications/reschedules/propose') proposeCalendarReschedules(@Req() req:any,@Body() b:unknown){return this.publications.proposeRescheduleFixes(req.identity.organizationId,req.identity,b)}
 @Get('marketing/publications/editorial-calendar') editorialCalendar(@Req() req:any){
  return this.publications.calendar(req.identity.organizationId,req.identity,req.query);
 }
 @Get('marketing/publications/:id') getPublicationIntent(@Req() req:any,@Param('id') id:string){return this.publications.detail(req.identity.organizationId,id)}
 @Get('marketing/publications/:id/preflight') getPublicationPreflight(@Req() req:any,@Param('id') id:string){return this.publications.preflight(req.identity.organizationId,id)}
 @Get('marketing/publications/:id/reconciliation') getPublicationReconciliation(@Req() req:any,@Param('id') id:string){return this.publications.reconcileProviderDelivery(req.identity.organizationId,id)}
 @Get('marketing/publications/:id/release-readiness') getPublicationReleaseReadiness(@Req() req:any,@Param('id') id:string){return this.publications.releaseReadiness(req.identity.organizationId,req.identity,id)}
 @Post('marketing/publications/:id/simulate') simulatePublication(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.publications.simulate(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,b?.scenario,b?.requestKey)}
 @Post('marketing/publications/:id/cancel') cancelPublication(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.publications.cancel(req.identity.organizationId,req.identity.userId,id,b?.expectedVersion,b?.reason)}
 @Post('marketing/publications/:id/dispatch-hold') holdPublicationEgress(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.publications.placeDispatchHold(req.identity.organizationId,req.identity,id,b)}
 @Post('marketing/publications/:id/dispatch-reservation') stagePublicationDispatch(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.publications.reserveDispatchPreauthorization(req.identity.organizationId,req.identity,id,b)}
 @Post('marketing/publications/:id/dispatch-reservation/expire') expirePublicationDispatch(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.publications.expireDispatchPreauthorization(req.identity.organizationId,req.identity,id,b?.expectedVersion)}
 @Get('marketing/publications/:id/dispatch-reservation') readPublicationDispatch(@Req() req:any,@Param('id') id:string){return this.publications.dispatchReservationStatus(req.identity.organizationId,id)}
 @Get('marketing/publications/:id/performance') async publicationPerformance(@Req() req:any,@Param('id') id:string){
  const publication=await this.publications.detail(req.identity.organizationId,id);
  const evidence=await this.performance.summary(req.identity.organizationId,publication.campaignId);
  return{publicationId:publication.id,publicationStatus:publication.status,
   measuredPlatformDelivery:false,providerReceiptVerified:false,
   performance:evidence};
 }
 @Post('marketing/assets/offline-raster') offlineRaster(@Req() req:any,@Body() b:any){
  return this.creativeAssets.createOfflineRasterDraft(req.identity.organizationId,req.identity.userId,b);
 }
 @Post('marketing/assets/:id/offline-revisions') reviseOfflineCreative(@Req() req:any,
  @Param('id') id:string,@Body() b:any){
  return this.creativeAssets.reviseOfflineRasterDraft(
   req.identity.organizationId,req.identity.userId,id,b);
 }
 @Post('marketing/assets/:id/offline-layered-revisions') appendOfflineLayeredDraft(@Req() req:any,@Param('id') id:string,@Body() b:unknown){
  return this.creativeAssets.appendOfflineLayeredDraft(req.identity.organizationId,req.identity.userId,id,b);
 }
 @Get('marketing/assets/revisions/:id/layered-preview') offlineLayeredPreview(@Req() req:any,@Param('id') id:string){
  return this.creativeAssets.offlineLayeredPreview(req.identity.organizationId,id);
 }
 @Get('marketing/assets/revisions/:id/offline-preview') offlineRasterPreview(@Req() req:any,@Param('id') id:string){
  return this.creativeAssets.offlinePreview(req.identity.organizationId,id);
 }
 @Get('marketing/assets') listCreativeAssets(@Req() req:any){return this.creativeAssets.list(req.identity.organizationId,req.query?.brandId)}
 @Post('marketing/assets') createCreativeAsset(@Req() req:any,@Body() body:any){return this.creativeAssets.create(req.identity.organizationId,req.identity.userId,body)}
 @Get('marketing/assets/:id') getCreativeAsset(@Req() req:any,@Param('id') id:string){return this.creativeAssets.detail(req.identity.organizationId,id)}
 @Post('marketing/assets/:id/revisions') createCreativeRevision(@Req() req:any,@Param('id') id:string,@Body() body:any){return this.creativeAssets.addRevision(req.identity.organizationId,req.identity.userId,id,body)}
 @Post('marketing/assets/revisions/:id/rights-review') reviewCreativeRights(@Req() req:any,@Param('id') id:string,@Body() body:any){return this.creativeAssets.reviewRights(req.identity.organizationId,req.identity.userId,id,body?.reason,body?.comparison)}
 @Post('marketing/assets/revisions/:id/submit-approval') submitCreativeApproval(@Req() req:any,@Param('id') id:string,@Body() body:any){return this.creativeAssets.submitForApproval(req.identity.organizationId,req.identity.userId,id,body)}
 @Get('marketing/assets/approvals/:id') creativeApprovalState(@Req() req:any,@Param('id') id:string){return this.creativeAssets.reviewApprovalState(req.identity.organizationId,id)}
 @Get('marketing/me/permissions') myPermissions(@Req() req:any){if(!req.identity)throw new ForbiddenException('OIDC required');return this.tenantRoles.effective(req.identity)}
 @Get('marketing/admin/users') adminUsers(@Req() req:any){return this.tenantRoles.adminUsers(req.identity)}
 @Post('marketing/admin/users/invite') adminInvite(@Req() req:any,@Body() b:any){return this.tenantRoles.inviteUser(req.identity,b)}
 @Post('marketing/admin/users/:id/role') adminAssign(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.tenantRoles.adminAssign(req.identity,id,b)}
 @Post('marketing/admin/users/:id/disable') adminDisableUser(@Req() req:any,@Param('id') id:string){return this.tenantRoles.adminUserStatus(req.identity,id,true)}
 @Post('marketing/admin/users/:id/enable') adminEnableUser(@Req() req:any,@Param('id') id:string){return this.tenantRoles.adminUserStatus(req.identity,id,false)}
 @Get('marketing/admin/roles') adminRoles(@Req() req:any){return this.tenantRoles.adminRoles(req.identity)}
 @Post('marketing/admin/roles') adminCreateRole(@Req() req:any,@Body() b:any){return this.tenantRoles.adminCreateRole(req.identity,b)}
 @Post('marketing/admin/roles/:id/update') adminUpdateRole(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.tenantRoles.adminUpdateRole(req.identity,id,b)}
 @Post('marketing/admin/roles/:id/disable') adminDisableRole(@Req() req:any,@Param('id') id:string){return this.tenantRoles.disable(req.identity,id,'Disabled by tenant administrator')}
 @Get('marketing/admin/rules') adminRules(@Req() req:any){return this.tenantRoles.adminRules(req.identity)}
 @Post('marketing/admin/rules') adminCreateRule(@Req() req:any,@Body() b:unknown){return this.tenantRoles.saveRule(req.identity,b)}
 @Post('marketing/admin/rules/:id/update') adminUpdateRule(@Req() req:any,@Param('id') id:string,@Body() b:unknown){return this.tenantRoles.saveRule(req.identity,b,id)}
 @Get('marketing/tenancy/roles') listTenantRoles(@Req() req:any){return this.tenantRoles.list(req.identity.organizationId,req.identity)}
 @Post('marketing/tenancy/roles') createTenantRole(@Req() req:any,@Body() b:any){return this.tenantRoles.create(req.identity,b)}
 @Post('marketing/tenancy/roles/assign') assignTenantRole(@Req() req:any,@Body() b:any){return this.tenantRoles.assign(req.identity,b?.userId,b?.roleId)}
 @Post('marketing/tenancy/roles/:id/disable') disableTenantRole(@Param('id') id:string,@Req() req:any,@Body() b:any){return this.tenantRoles.disable(req.identity,id,b?.reason)}
 @Get('marketing/tenancy/offline-subscription') offlineSubscription(@Req() req:any){return this.tenantBrands.subscription(req.identity.organizationId,req.identity)}
 @Post('marketing/tenancy/offline-subscription') requestOfflineSubscription(@Req() req:any,@Body() b:any){return this.tenantBrands.requestSubscription(req.identity.organizationId,req.identity,b)}
 @Get('marketing/tenancy/activation-reviews') activationReviews(@Req() req:any){return this.tenantBrands.activationReviews(req.identity.organizationId,req.identity)}
 @Post('marketing/tenancy/activation-reviews') requestActivationReview(@Req() req:any,@Body() b:any){return this.tenantBrands.requestActivationReview(req.identity.organizationId,req.identity,b)}
 @Get('marketing/tenancy/brands') listTenantBrands(@Req() req:any){return this.tenantBrands.listBrands(req.identity.organizationId)}
 @Post('marketing/tenancy/brands') createTenantBrand(@Req() req:any,@Body() b:any){return this.tenantBrands.createBrand(req.identity.organizationId,req.identity.userId,b)}
 @Get('marketing/tenancy/clients/:clientId/brands/:brandId/campaigns')
 delegatedCampaignList(@Req() req:any,@Param('clientId') clientId:string,@Param('brandId') brandId:string){
  return this.tenantBrands.delegatedCampaigns(req.identity,clientId,brandId);
 }
 @Get('marketing/tenancy/clients/:clientId/brands/:brandId/campaigns/:campaignId')
 delegatedCampaignDetail(@Req() req:any,@Param('clientId') clientId:string,@Param('brandId') brandId:string,@Param('campaignId') campaignId:string){
  return this.tenantBrands.delegatedCampaigns(req.identity,clientId,brandId,campaignId);
 }
 @Get('marketing/tenancy/agency-grants') listAgencyGrants(@Req() req:any){return this.tenantBrands.listClientGrants(req.identity.organizationId)}
 @Post('marketing/tenancy/agency-grants') createAgencyGrant(@Req() req:any,@Body() b:any){return this.tenantBrands.grantAgency(req.identity.organizationId,req.identity.userId,b)}
 @Post('marketing/tenancy/agency-grants/:id/revoke') revokeAgencyGrant(@Param('id') id:string,@Req() req:any,@Body() b:any){return this.tenantBrands.revokeAgency(req.identity.organizationId,req.identity.userId,id,b?.reason)} @Get('marketing/performance/observations') performanceObservations(@Req() req:any){return this.performance.list(req.identity.organizationId)} @Get('marketing/performance/campaigns/:id') performanceCampaign(@Param('id') id:string,@Req() req:any){return this.performance.summary(req.identity.organizationId,id)} @Post('marketing/performance/ingest') ingestPerformance(@Body() b:any,@Req() req:any){return this.performance.ingest(req.identity.organizationId,req.identity.userId,b)} @Post('marketing/performance/review') reviewPerformance(@Body() b:any,@Req() req:any){return this.performance.review(req.identity.organizationId,req.identity.userId,b?.observationId,b?.rationale)} @Get('marketing/command-center') commandCenterSnapshot(@Req() req:any){return this.commandCenter.snapshot(req.identity.organizationId)} @Get('marketing/command-center/incidents/:kind') incidentInventory(@Param('kind') kind:string,@Req() req:any){const query=req.query??{};return this.commandCenter.incidentInventory(req.identity.organizationId,kind,query.cursor,query.limit)} @Post('marketing/command-center/incidents/:kind/:id/acknowledge') acknowledgeIncident(@Param('kind') kind:string,@Param('id') id:string,@Req() req:any,@Body() body:any){return this.incidentResponses.acknowledge(req.identity.organizationId,kind,id,req.identity.userId,body?.reason)} @Get('marketing/overview') overview(@Req() req:any){return this.reads.overview(req.headers['x-organization-id'])} @Get('marketing/campaigns') listCampaigns(@Req() req:any){return this.reads.campaigns(req.headers['x-organization-id'])} @Get('marketing/campaigns/portfolio') campaignPortfolio(@Req() req:any){return this.campaigns.portfolio(req.identity.organizationId)} @Get('marketing/campaigns/:id') campaignDetail(@Param('id') id:string,@Req() req:any){return this.reads.campaign(req.headers['x-organization-id'],id)} @Post('marketing/objectives') createObjective(@Body() b:any,@Req() req:any){return this.catalog.createObjective(req.headers['x-organization-id'],req.identity,b)} @Get('marketing/objectives') listObjectives(@Req() req:any){return this.reads.objectives(req.headers['x-organization-id'])} @Get('marketing/products/synthetic-price-proposals') listSyntheticPricing(@Req() req:any){return this.catalog.syntheticPriceProposals(req.identity.organizationId,req.identity)} @Post('marketing/products/synthetic-price-proposals') proposeSyntheticPricing(@Req() req:any,@Body() b:any){return this.catalog.proposeSyntheticPrice(req.identity.organizationId,req.identity,b)} @Get('marketing/products') listProducts(@Req() req:any){return this.reads.products(req.headers['x-organization-id'])} @Get('marketing/workflows') listWorkflows(@Req() req:any){return this.reads.workflows(req.headers['x-organization-id'])} @Post('marketing/learning/discover') discoverLiterature(@Body() b:any,@Req() req:any){return this.literature.discover(req.identity.organizationId,b)} @Post('marketing/learning/skills/evaluate') evaluateSkill(@Body() b:any,@Req() req:any){return this.skillRelease.evaluate(req.identity.organizationId,req.identity.userId,b?.proposalId)} @Post('marketing/learning/skills/decide') decideSkill(@Body() b:any,@Req() req:any){return this.skillRelease.decide(req.identity.organizationId,req.identity.userId,b?.proposalId,b?.decision,b?.reason)} @Get('marketing/brand/active') activeBrand(@Req() req:any){return this.brandMaster.active(req.identity.organizationId)} @Get('marketing/brand/revisions') brandRevisions(@Req() req:any){return this.brandMaster.revisions(req.identity.organizationId)} @Post('marketing/brand/propose') proposeBrand(@Req() req:any,@Body() b:any){return this.brandMaster.propose(req.identity.organizationId,req.identity.userId,b)} @Post('marketing/brand/decide') decideBrand(@Req() req:any,@Body() b:any){return this.brandMaster.decide(req.identity.organizationId,req.identity.userId,b?.revisionId,b?.decision,b?.reason)} @Get('marketing/learning/knowledge') listKnowledge(@Req() req:any){return this.learning.knowledgeDocuments(req.identity.organizationId,req.identity)}
 @Post('marketing/learning/knowledge') ingestKnowledge(@Req() req:any,@Body() b:any){return this.learning.ingestKnowledge(req.identity.organizationId,req.identity,b)}
 @Post('marketing/learning/knowledge/search') searchKnowledge(@Req() req:any,@Body() b:any){return this.learning.searchKnowledge(req.identity.organizationId,req.identity,b?.query,b?.limit)}
 @Post('marketing/learning/knowledge/agent-context-preview') agentContextPreview(@Req() req:any,@Body() b:any){return this.learning.previewAgentContext(req.identity.organizationId,req.identity,b)}
 @Post('marketing/learning/knowledge/:id/review') reviewKnowledge(@Param('id') id:string,@Req() req:any,@Body() b:any){return this.learning.reviewKnowledge(req.identity.organizationId,req.identity,id,b?.decision,b?.reason)}
 @Post('marketing/learning/knowledge/:id/revoke') revokeKnowledge(@Param('id') id:string,@Req() req:any,@Body() b:any){return this.learning.revokeKnowledge(req.identity.organizationId,req.identity,id,b?.reason)}
 @Post('marketing/learning/knowledge/:id/promote') promoteKnowledge(@Param('id') id:string,@Req() req:any,@Body() b:any){return this.learning.promoteKnowledgeSignal(req.identity.organizationId,req.identity,id,b)}
 @Post('marketing/learning/graph') proposeKnowledgeRelation(@Req() req:any,@Body() b:any){return this.learning.proposeKnowledgeRelation(req.identity.organizationId,req.identity,b)}
 @Get('marketing/learning/graph/:id') knowledgeGraph(@Req() req:any,@Param('id') id:string){return this.learning.graphForReviewer(req.identity.organizationId,req.identity,id)}
 @Post('marketing/learning/graph/:id/review') reviewKnowledgeRelation(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.learning.reviewKnowledgeRelation(req.identity.organizationId,req.identity,id,b?.decision,b?.reason)}
 @Post('marketing/learning/graph/:id/revoke') revokeKnowledgeRelation(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.learning.revokeKnowledgeRelation(req.identity.organizationId,req.identity,id,b?.reason)}
 @Get('marketing/learning/memories') listAgentMemories(@Req() req:any){return this.learning.memoriesForReviewer(req.identity.organizationId,req.identity,req.query?.agentId)}
 @Post('marketing/learning/memories') proposeAgentMemory(@Req() req:any,@Body() b:any){return this.learning.proposeAgentMemory(req.identity.organizationId,req.identity,b)}
 @Post('marketing/learning/memories/:id/review') reviewAgentMemory(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.learning.reviewAgentMemory(req.identity.organizationId,req.identity,id,b?.decision,b?.reason)}
 @Post('marketing/learning/memories/:id/revoke') revokeAgentMemory(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.learning.revokeAgentMemory(req.identity.organizationId,req.identity,id,b?.reason)}
 @Post('marketing/learning/knowledge/feedback') knowledgeFeedback(@Req() req:any,@Body() b:any){return this.learning.recordKnowledgeFeedback(req.identity.organizationId,req.identity,b)}
 @Get('marketing/learning/knowledge/feedback') knowledgeFeedbackSummary(@Req() req:any){return this.learning.feedbackSummary(req.identity.organizationId,req.identity)}
 @Post('marketing/learning/knowledge/evaluate') evaluateKnowledge(@Req() req:any,@Body() b:any){return this.learning.evaluateKnowledgeRetrieval(req.identity.organizationId,req.identity,b)}
 @Get('marketing/learning/trends') trendBrief(@Req() req:any){return this.learning.trendBrief(req.identity.organizationId)} @Get('marketing/learning/signals') learningSignals(@Req() req:any){return this.learning.signals(req.identity.organizationId)} @Get('marketing/learning/proposals') learningProposals(@Req() req:any){return this.learning.proposals(req.identity.organizationId)} @Post('marketing/learning/signals') ingestLearning(@Body() b:any,@Req() req:any){return this.learning.ingest(req.identity.organizationId,b)} @Post('marketing/learning/verify') verifyLearning(@Body() b:any,@Req() req:any){return this.learning.verify(req.identity.organizationId,req.identity.userId,b?.signalId)} @Post('marketing/learning/proposals') proposeSkill(@Body() b:any,@Req() req:any){return this.learning.propose(req.identity.organizationId,req.identity.userId,b)} @Get('marketing/brain/runs') listBrainRuns(@Req() req:any){return this.brainRuns.list(req.identity.organizationId)} @Get('marketing/brain/runs/:id') getBrainRun(@Param('id') id:string,@Req() req:any){return this.brainRuns.get(req.identity.organizationId,id)} @Get('marketing/brain/runs/:id/recovery') recoveryEvidence(@Param('id') id:string,@Req() req:any){return this.brainRuns.recoveryEvidence(req.identity.organizationId,id)} @Post('marketing/brain/runs') createBrainRun(@Body() b:any,@Req() req:any){return this.brainRuns.create(req.identity.organizationId,{...b,organizationId:req.identity.organizationId,correlationId:b?.correlationId||randomUUID()},b?.commandKey)} @Post('marketing/brain/runs/:id/cancel') cancelPendingBrainRun(@Param('id') id:string,@Req() req:any,@Body() b:any){if(!req.identity)throw new ForbiddenException('Verified operator required');return this.brainRuns.cancelPending(req.identity.organizationId,id,req.identity.userId,b?.reason)} @Post('marketing/brain/runs/:id/quarantine') quarantineBrainRun(@Param('id') id:string,@Req() req:any,@Body() b:any){if(!req.identity)throw new ForbiddenException('Verified operator required');return this.brainRuns.quarantineAbandoned(req.identity.organizationId,id,req.identity.userId,b?.reason)} @Post('marketing/brain/runs/:id/execute') executeBrainRun(@Param('id') id:string,@Req() req:any){return this.brainExecutor.execute(req.identity.organizationId,id)} @Get('marketing/architecture/deployments') listDagDeployments(@Req() req:any){return this.workflows.dagReleases(req.identity.organizationId,req.identity,req.query?.blueprintId)}
 @Post('marketing/architecture/deployments') proposeDagDeployment(@Req() req:any,@Body() b:any){return this.workflows.dagPropose(req.identity.organizationId,req.identity,b)}
 @Post('marketing/architecture/deployments/:id/approve') approveDagDeployment(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.workflows.dagApprove(req.identity.organizationId,req.identity,id,b?.expectedRevision)}
 @Post('marketing/architecture/deployments/:id/activate') activateDagDeployment(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.workflows.dagActivate(req.identity.organizationId,req.identity,id,b?.expectedActiveRevision)}
 @Post('marketing/architecture/deployments/:id/revoke') revokeDagDeployment(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.workflows.dagRevoke(req.identity.organizationId,req.identity,id,b?.reason)}
 @Get('marketing/architecture/readiness') r3Readiness(@Req() req:any){return this.commandCenter.r3ReleaseReadiness(req.identity.organizationId)}
 @Get('marketing/architecture/runs/:id/recovery') dagRecoveryEvidence(@Req() req:any,@Param('id') id:string){return this.workflows.dagRecoveryEvidence(req.identity.organizationId,req.identity,id)}
 @Post('marketing/architecture/runs') launchOfflineDag(@Req() req:any,@Body() b:any){return this.workflows.dagLaunch(req.identity.organizationId,req.identity,b)}
 @Get('marketing/architecture/series/:id') readRecurringDag(@Req() req:any,@Param('id') id:string){return this.workflows.dagSeries(req.identity.organizationId,req.identity,id)}
 @Post('marketing/architecture/series/:id/cancel') cancelRecurringDag(@Req() req:any,@Param('id') id:string){return this.workflows.dagSeries(req.identity.organizationId,req.identity,id,true)}
 @Post('marketing/architecture/runs/:id/tick') tickOfflineDag(@Req() req:any,@Param('id') id:string){return this.workflows.dagTick(req.identity.organizationId,req.identity,id)}
 @Get('marketing/architecture/blueprint') blueprintV2Inventory(){return getBlueprintV2Inventory()} @Post('marketing/architecture/blueprint/simulate') virtualBlueprint(@Req() req:any,@Body() b:any){return this.workflows.simulateBlueprint(req.identity.organizationId,req.identity,b)} @Get('marketing/brain/plan') brainPlan(){return this.brain.plan()} @Post('marketing/brain/assess') brainAssess(@Body() body:any,@Req() req:any){return this.brain.assess({...body,organizationId:req.identity.organizationId,correlationId:body?.correlationId||randomUUID()})} @Get('marketing/operations/delivery') deliveryOperations(@Req() req:any){return this.deliveries.summary(req.headers['x-organization-id'])} @Get('marketing/operations/workers') workerOperations(){return this.workerHealth.summary()} @Get('marketing/agents/budget') agentBudget(@Req() req:any){return this.modelBudgets.summary(req.headers['x-organization-id'])} @Get('marketing/agents/operations') agentOperations(@Req() req:any){return this.reads.agentOperations(req.headers['x-organization-id'])} @Get('marketing/agents/executions/:id') agentExecution(@Param('id') id:string,@Req() req:any){return this.reads.agentExecution(req.headers['x-organization-id'],id)} @Get('marketing/agents/executions') agentExecutions(@Req() req:any){return this.reads.agentExecutions(req.headers['x-organization-id'])} @Get('marketing/approvals/pending') pendingApprovals(@Req() req:any){return this.approvals.listPending(req.headers['x-organization-id'])} @Get('marketing/agents') agentsList(){return this.agents.list()} @Post('marketing/requests') assess(@Body() b:unknown){return this.orchestrator.assess(MarketingRequestSchema.parse(b))} @Post('marketing/workflows') startWorkflow(@Body() b:unknown,@Req() req:any){return this.workflows.start(MarketingRequestSchema.parse(b),req.identity?.userId)} @Post('marketing/workflows/:id/resume') resumeWorkflow(@Param('id') id:string,@Req() req:any){return this.workflows.resume(id,req.headers['x-organization-id'])} @Get('marketing/workflows/:id') workflow(@Param('id') id:string,@Req() req:any){return this.workflows.get(id,req.headers['x-organization-id'])} @Get('marketing/campaigns/:id/phase') campaignPhase(@Req() req:any,@Param('id') id:string){return this.campaigns.phase(req.identity.organizationId,id)} @Get('marketing/campaigns/:id/channel-plans') listChannelPlans(@Req() req:any,@Param('id') id:string){return this.campaigns.channelPlans(req.identity.organizationId,req.identity,id)} @Post('marketing/campaigns/:id/channel-plans/:approvalId/rehearse') rehearseChannelPlan(@Req() req:any,@Param('id') id:string,@Param('approvalId') approvalId:string,@Body() b:any){return this.campaigns.rehearseChannelPlan(req.identity.organizationId,req.identity,id,approvalId,b)} @Post('marketing/campaigns/:id/channel-plans') proposeChannelPlan(@Req() req:any,@Param('id') id:string,@Body() b:any){return this.campaigns.proposeChannelPlan(req.identity.organizationId,req.identity,id,b)} @Post('marketing/campaigns') create(@Body() b:unknown,@Req() req:any){return this.campaigns.create(CreateCampaignCommandSchema.parse(b),req.identity?.userId)} @Post('marketing/campaigns/transition') transition(@Body() b:unknown,@Req() req:any){return this.campaigns.transition(TransitionCampaignCommandSchema.parse(b),req.identity?.userId)} @Post('marketing/approvals/:id/uncertain') approvalUncertain(@Req() req:any,@Param('id') id:string,@Body() b:unknown){if(!req.identity)throw new ForbiddenException('Verified user identity required');return this.approvals.recordUncertainty(req.identity,id,b)} @Post('marketing/approvals/decide') approve(@Body() b:unknown,@Req() req:any){if(!req.identity)throw new ForbiddenException('Verified user identity required');const cmd=ApproveObjectCommandSchema.parse(b);if(cmd.approverUserId!==req.identity.userId || cmd.organizationId!==req.identity.organizationId)throw new ForbiddenException('Approval actor and tenant must match authenticated user');return this.approvals.approve(cmd)}}
@Module({controllers:[AppController,OperationsReadinessController,K6Controller,K7Controller,X1WorkController,X2EventsFieldController,X3CreativeController,X4AdminController,X5WorkforceController,X6IntegrationsController,K8Controller,K9Controller,K10Controller,Y3WorkFinanceController,Y4HandoffController,Y1ContentController,Y2AdminController,Y5Controller,CloseoutMediaController,Y6RenderController,M1MotionController,Z6PlanningController,Z7WorkforceRuntimeController,C2StrategyController,
 // Close-out Z5b
 Z5bConfigurationController,
 // Close-out Z4b
 Z4bCadenceController,
 // Close-out Z6b
 Z6bPlanningController,
 // Close-out Z7b
 Z7bAgentLearningController,
],providers:[OperationsReadiness,{provide:APP_GUARD,useClass:BootstrapAuthGuard},PrismaService,WorkspaceLayoutService,NotificationService,ReportingService,DashboardService,SettingsService,AppManagementService,ContentDraftingService,DailyBriefService,MarketingReadService,MarketingCatalogService,AuthSessionService,ModelBudgetService,GovernedModelService,WorkflowLeaseService,DeliveryOperationsService,MarketingBrainService,MarketingLearningService,ScientificLiteratureConnector,BrandMasterService,TenantBrandService,TenantRolePolicyService,CreativeAssetService,CampaignPublicationService,PlatformIntegrationHubService,VerifiedMediaEvidenceService, SyntheticAudienceEmailService,GovernedToolRegistryService,ProviderContractTrialService,AgentManifestReleaseService,SocialCommunityCaseService,SyntheticConversionService,MarketingWorkerHealthService,MarketingIncidentResponseService,MarketingCommandCenterService,MarketingPerformanceService,SkillReleaseService,BrainRunLedgerService,BrainRunExecutorService,BrainDispatchWorker,BrainHandoffConsumer,OutboxService,OutboxPublisherService,InboxService,CampaignService,ApprovalService,AgentService,MarketingOrchestratorService,MarketingWorkflowService,GovernedProfileService,CompanyBrandService,ComplianceService,MarketIntelService,QualityService,WorkflowStudioService,ConfigReportingService,Y6RenderingService,Y5IntelligenceOperations,MotionStudioService,MotionRenderWorker,CampaignStrategyService]}) class AppModule{} async function bootstrap(){assertStartupAuthConfiguration(process.env);requiredWorkers(process.env);
 const logger=new SafeJsonLogger();
 if(process.argv[2]==='workers'){
  if(process.env.MARKETING_BRAIN_WORKER_ENABLED!=='true'&&process.env.MARKETING_MOTION_WORKER_ENABLED!=='true')
   throw new Error('Enable at least one worker for this process');
  const context=await NestFactory.createApplicationContext(AppModule,{logger});
  context.enableShutdownHooks();
  const keepAlive=setInterval(()=>undefined,60_000);
  process.once('SIGTERM',()=>clearInterval(keepAlive));
  process.once('SIGINT',()=>clearInterval(keepAlive));
  return;
 }
 const app=await NestFactory.create<NestExpressApplication>(AppModule,{logger,bodyParser:false});
 app.enableShutdownHooks();
 app.use(requestTelemetry());
 // Close-out Y2: bounded parser; larger bodies allowed only on import and vault routes.
 const bodyParserOptions = {
  limit: '14mb',
  verify(req:IncomingMessage,_res:ServerResponse,buf:Buffer){
   const path=(req.url??'').split('?')[0];
   const limit=path==='/marketing/knowledge/documents/vault'||path==='/marketing/motion/tracks'?14_000_000:path==='/marketing/admin/imports'?6_000_000:1_500_000;
   if(buf.length>limit)throw new Error('Marketing request too large');
  }
 };
 app.useBodyParser('json',bodyParserOptions);
await app.listen(Number(process.env.PORT??3001))} bootstrap();
