"use client";
import type {ComponentType} from "react";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ReportsCenter from "../../features/reports/ReportsCenter";
import CampaignsBoard from "../../features/campaigns/CampaignsBoard";
import StrategyWorkspace from "../../features/campaigns/StrategyWorkspace";
import JourneyWorkspace from "../../features/campaigns/JourneyWorkspace";
import CalendarWorkspace from "../../features/campaigns/CalendarWorkspace";
import CommunityWorkspace from "../../features/campaigns/CommunityWorkspace";
import {RulesAdmin} from "../../features/admin-access";
import {DashboardsHome} from "../../features/dashboards";
import {AuditViewer} from "../../features/settings";
import BrandVoice from "../../features/brand/BrandVoice";
import RegulatedReview from "../../features/compliance/RegulatedReview";
import TrendsCompetitors from "../../features/trends/TrendsCompetitors";
import QualitySafety from "../../features/quality/QualitySafety";
import WorkflowStudio from "../../features/studio/WorkflowStudio";
import BlueprintStudio from "../../features/studio/BlueprintStudio";
import LocalizationRelease from "../../features/localization/LocalizationRelease";
import TemplateLibrary from "../../features/templates/TemplateLibrary";
import MotionStudio from "../../features/motion/MotionStudio";
import WorkHome from "../../features/work/WorkHome";
import PlansAndBudget from "../../features/planning/PlansAndBudget";
import EventsHome from "../../features/events/EventsHome";
import FieldMarketing from "../../features/field/FieldMarketing";
import ProfessionalEngagement from "../../features/engagements/ProfessionalEngagement";
import AiWorkforce from "../../features/workforce/AiWorkforce";
import AdvertisingMonitor from "../../features/ads/AdvertisingMonitor";
import WebsiteMaintenance from "../../features/web/WebsiteMaintenance";
import LeadsPipeline from "../../features/leads/LeadsPipeline";
import SocialPublishing from "../../features/social/SocialPublishing";
import InboxWorkspace from "../../features/notifications/InboxWorkspace";
import ContentWorkspace from "../../features/content/ContentWorkspace";
import UsersWorkspace from "../../features/admin-access/UsersWorkspace";
import SettingsWorkspace from "../../features/settings/SettingsWorkspace";
import CompanyWorkspace from "../../features/company/CompanyWorkspace";
import AgentsWorkspace from "../../features/wiring/AgentsWorkspace";
import GoalsWorkspace from "../../features/planning/GoalsWorkspace";
import CollateralWorkspace from "../../features/collateral/CollateralWorkspace";
import MediaWorkspace from "../../features/media/MediaWorkspace";
import UgcWorkspace from "../../features/ugc/UgcWorkspace";
import ConfigurationWorkspace from "../../features/configuration/ConfigurationWorkspace";
import SupportWorkspace from "../../features/support/SupportWorkspace";
import ApprovalsWorkspace from "../../features/approvals/ApprovalsWorkspace";
import SocialInbox from "../../features/social-inbox/SocialInbox";
import GrowthWorkspace from "../../features/growth/GrowthWorkspace";
import CmoDashboardScreen from "../../features/cmo/CmoDashboard";
import CopilotPanel from "../../features/copilot/CopilotPanel";

/**
 * Feature tranche registry: tab id → component exported from apps/web/src/features/<name>.
 * Feature components receive only the session; composite tabs delegate to milestone-owned *Workspace files.
 */
export const FEATURE_TABS:Readonly<Record<string,ComponentType<{session:WorkspaceSession}>>>={
 social:SocialPublishing,
 inbox:InboxWorkspace,
 reports:ReportsCenter,
 content:ContentWorkspace,
 motion:MotionStudio,
 users:UsersWorkspace,
 rules:RulesAdmin,
 dashboards:DashboardsHome,
 settings:SettingsWorkspace,
 audit:AuditViewer,
 company:CompanyWorkspace,
 brand:BrandVoice,
 compliance:RegulatedReview,
 trends:TrendsCompetitors,
 quality:QualitySafety,
 agents:AgentsWorkspace,
 workflows:WorkflowStudio,
 blueprints:BlueprintStudio,
 tasks:WorkHome,
 budget:PlansAndBudget,
 goals:GoalsWorkspace,
 events:EventsHome,
 field:FieldMarketing,
 engagements:ProfessionalEngagement,
 collateral:CollateralWorkspace,
 media:MediaWorkspace,
 ugc:UgcWorkspace,
 configuration:ConfigurationWorkspace,
 support:SupportWorkspace,
 workforce:AiWorkforce,
 ads:AdvertisingMonitor,
 web:WebsiteMaintenance,
 leads:LeadsPipeline,
 "social-inbox":SocialInbox,
 growth:GrowthWorkspace,
 cmo:CmoDashboardScreen,
 copilot:CopilotPanel,
 localization:LocalizationRelease,
 templates:TemplateLibrary,
 campaigns:CampaignsBoard,
 strategy:StrategyWorkspace,
 journey:JourneyWorkspace,
 calendar:CalendarWorkspace,
 community:CommunityWorkspace,
 approvals:ApprovalsWorkspace,
};
