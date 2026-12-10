import {Y5IntelligenceOperations} from '../y5-intelligence-operations.js';
import {Y6RenderingService} from '../y6-rendering.service.js';
import {MotionStudioService} from '../motion-studio.service.js';
import {MotionRenderWorker} from '../motion-render.worker.js';
import {ConfigReportingService} from '../config-reporting.service.js';
import {WorkflowStudioService} from '../workflow-studio.service.js';
import {DashboardService} from '../dashboard.service.js';
import {SettingsService} from '../settings.service.js';
import {AppManagementService} from '../app-management.service.js';
import {SyntheticConversionService} from '../synthetic-conversion.service.js';
import {SocialCommunityCaseService} from '../social-community-case.service.js';
import {WorkspaceLayoutService} from '../workspace-layout.service.js';
import {NotificationService} from '../notification.service.js';
import {ReportingService} from '../reporting.service.js';
import {AutomationRulesService} from '../automation-rules.service.js';
import {ContentDraftingService} from '../content-drafting.service.js';
import {GovernedProfileService} from '../k6-profiles.service.js';
import {CampaignStrategyService} from '../campaign-strategy.service.js';
import {ProductionPipelineService} from '../production-pipeline.service.js';
import {CompanyBrandService,ComplianceService,MarketIntelService,QualityService} from '../k6.service.js';
import {DailyBriefService} from '../daily-brief.service.js';
import {AgentManifestReleaseService} from '../agent-manifest-release.service.js';
import {ProviderContractTrialService} from '../provider-contract-trial.service.js';
import {GovernedToolRegistryService} from '../governed-tool-registry.service.js';
import {PlatformIntegrationHubService} from '../platform-integration-hub.service.js';
import {VerifiedMediaEvidenceService} from '../verified-media-evidence.service.js';
import {CampaignPublicationService} from '../campaign-publication.service.js';
import {EmailDeliveryFeedbackService} from '../connectors/email-delivery-feedback.service.js';
import {SyntheticAudienceEmailService} from '../synthetic-audience-email.service.js';
import {CreativeAssetService} from '../creative-asset.service.js';
import {TenantBrandService} from '../tenant-brand.service.js';
import {TenantRolePolicyService} from '../tenant-role-policy.service.js';
import {OrgStructureService} from '../org-structure.service.js';
import {AgentSlaService} from '../agent-sla.service.js';
import {MarketingWorkerHealthService} from '../marketing-worker-health.service.js';
import {MarketingIncidentResponseService} from '../marketing-incident-response.service.js';
import {MarketingPerformanceService} from '../marketing-performance.service.js';
import {MeasurementSyncService} from '../connectors/measurement-sync.service.js';
import {LiveConnectorStatusService} from '../connectors/live-connector-status.service.js';
import {MarketingCommandCenterService} from '../marketing-command-center.service.js';
import {BrandMasterService} from '../brand-master.service.js';
import {BrainHandoffConsumer} from '../brain-handoff-consumer.service.js';
import {SkillReleaseService} from '../skill-release.service.js';
import {ScientificLiteratureConnector} from '../scientific-literature.connector.js';
import {BrainDispatchWorker} from '../brain-dispatch.worker.js';
import {BrainRunExecutorService} from '../brain-run-executor.service.js';
import {BrainRunLedgerService} from '../brain-run-ledger.service.js';
import {MarketingLearningService} from '../marketing-learning.service.js';
import {MarketingBrainService} from '../marketing-brain.service.js';
import {DeliveryOperationsService} from '../delivery-operations.service.js';
import {WorkflowLeaseService} from '../workflow-lease.service.js';
import {ModelBudgetService} from '../model-budget.service.js';
import {GovernedModelService} from '../governed-model.service.js';
import {AuthSessionService} from '../auth-session.service.js';
import {MarketingCatalogService} from '../marketing-catalog.service.js';
import {MarketingReadService} from '../marketing-read.service.js';
import {Global,Module} from '@nestjs/common';
import {OperationsReadiness} from '../operations-readiness.js';
import {WorkspaceUsageService} from '../workspace-usage.service.js';
import {PrismaService} from '../prisma.service.js';
import {OutboxService} from '../outbox.service.js';
import {CampaignService} from '../campaign.service.js';
import {ApprovalService} from '../approval.service.js';
import {MarketingOrchestratorService} from '../marketing-orchestrator.service.js';
import {AgentService} from '../agent.service.js';
import {MarketingWorkflowService} from '../marketing-workflow.service.js';
import {OutboxPublisherService} from '../outbox-publisher.service.js';
import {InboxService} from '../inbox.service.js';

const services=[OperationsReadiness,WorkspaceUsageService,
 PrismaService,
 WorkspaceLayoutService,
 NotificationService,
 ReportingService,
 AutomationRulesService,
 DashboardService,
 SettingsService,
 AppManagementService,
 ContentDraftingService,
 DailyBriefService,
 MarketingReadService,
 MarketingCatalogService,
 AuthSessionService,
 ModelBudgetService,
 GovernedModelService,
 WorkflowLeaseService,
 DeliveryOperationsService,
 MarketingBrainService,
 MarketingLearningService,
 ScientificLiteratureConnector,
 BrandMasterService,
 TenantBrandService,
 TenantRolePolicyService,
 OrgStructureService,
 AgentSlaService,
 CreativeAssetService,
 CampaignPublicationService,
 PlatformIntegrationHubService,
 VerifiedMediaEvidenceService,
 SyntheticAudienceEmailService,EmailDeliveryFeedbackService,LiveConnectorStatusService,
 GovernedToolRegistryService,
 ProviderContractTrialService,
 AgentManifestReleaseService,
 SocialCommunityCaseService,
 SyntheticConversionService,
 MarketingWorkerHealthService,
 MarketingIncidentResponseService,
 MarketingCommandCenterService,
 MarketingPerformanceService,
 MeasurementSyncService,
 SkillReleaseService,
 BrainRunLedgerService,
 BrainRunExecutorService,
 BrainDispatchWorker,
 BrainHandoffConsumer,
 OutboxService,
 OutboxPublisherService,
 InboxService,
 CampaignService,
 ApprovalService,
 AgentService,
 MarketingOrchestratorService,
 MarketingWorkflowService,
 GovernedProfileService,
 CompanyBrandService,
 ComplianceService,
 MarketIntelService,
 QualityService,
 WorkflowStudioService,
 ConfigReportingService,
 Y6RenderingService,
 Y5IntelligenceOperations,
 MotionStudioService,
 MotionRenderWorker,
 CampaignStrategyService,ProductionPipelineService,
];

@Global()
@Module({providers:services,exports:services})
export class MarketingProvidersModule {}
