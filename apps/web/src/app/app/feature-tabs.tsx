"use client";
import type {ComponentType} from "react";
import type {WorkspaceSession} from "../../lib/workspace-session";
import NotificationsInbox from "../../features/notifications/NotificationsInbox";
import ReportsCenter from "../../features/reports/ReportsCenter";
// Usability pass: native screens for tabs that used to open the classic Command Center
import CampaignsBoard from "../../features/campaigns/CampaignsBoard";
import StrategyWorkspace from "../../features/campaigns/StrategyWorkspace";
import JourneyWorkspace from "../../features/campaigns/JourneyWorkspace";
import CalendarWorkspace from "../../features/campaigns/CalendarWorkspace";
import CommunityWorkspace from "../../features/campaigns/CommunityWorkspace";
import ApprovalsInbox from "../../features/approvals/ApprovalsInbox";
import ContentStudio from "../../features/content/ContentStudio";
import {UsersAdmin,RolesAdmin,RulesAdmin} from "../../features/admin-access";
import {can} from "../../lib/workspace-session";
import {OrgStructure,ApprovalCover,MySessions,AgentSla,AgencyClients,AgencyGrants} from "../../features/organization";
import {DashboardsHome} from "../../features/dashboards";
import {SettingsCenter,AuditViewer} from "../../features/settings";
import CompanySetup from "../../features/company/CompanySetup";
import BrandVoice from "../../features/brand/BrandVoice";
import RegulatedReview from "../../features/compliance/RegulatedReview";
import TrendsCompetitors from "../../features/trends/TrendsCompetitors";
import QualitySafety from "../../features/quality/QualitySafety";
import BrainWiring from "../../features/wiring/BrainWiring";
import WorkflowStudio from "../../features/studio/WorkflowStudio";
import BlueprintStudio from "../../features/studio/BlueprintStudio";
import TeamBuilder from "../../features/studio/TeamBuilder";
import ConfigReleaseControls from "../../features/configuration-k10/ConfigReleaseControls";
import CustomFieldValues from "../../features/configuration-k10/CustomFieldValues";
import CustomKpis from "../../features/configuration-k10/CustomKpis";
import KitLifecycle from "../../features/configuration/KitLifecycle";
import ImportWizard from "../../features/configuration/ImportWizard";
import CopyVariants from "../../features/content/CopyVariants";
import LocalizationRelease from "../../features/localization/LocalizationRelease";
import TemplateLibrary from "../../features/templates/TemplateLibrary";
import BusinessCalendar from "../../features/settings/BusinessCalendar";
import SubscriptionSeats from "../../features/settings/SubscriptionSeats";
import SupportDepth from "../../features/support/SupportDepth";
import CollateralExports from "../../features/rendering/CollateralExports";
import MediaRenders from "../../features/rendering/MediaRenders";
import RightsUsage from "../../features/rendering/RightsUsage";
import MotionStudio from "../../features/motion/MotionStudio";
import WorkHome from "../../features/work/WorkHome";
import PlansAndBudget from "../../features/planning/PlansAndBudget";
import GoalsAndKpis from "../../features/planning/GoalsAndKpis";
import EventsHome from "../../features/events/EventsHome";
import FieldMarketing from "../../features/field/FieldMarketing";
import ProfessionalEngagement from "../../features/engagements/ProfessionalEngagement";
import CollateralStudio from "../../features/collateral/CollateralStudio";
import RegulatedCollateralCheck from "../../features/collateral/RegulatedCollateralCheck";
import MediaEditor from "../../features/media/MediaEditor";
import UgcRights from "../../features/ugc/UgcRights";
import ConfigurationCenter from "../../features/configuration/ConfigurationCenter";
import SupportDesk from "../../features/support/SupportDesk";
import AiWorkforce from "../../features/workforce/AiWorkforce";
import AdvertisingMonitor from "../../features/ads/AdvertisingMonitor";
import WebsiteMaintenance from "../../features/web/WebsiteMaintenance";
import LeadsPipeline from "../../features/leads/LeadsPipeline";

import SocialPublishing from "../../features/social/SocialPublishing";
import R3AcceptanceStudio from "../r3-release-acceptance-studio";

/** Users & roles tab: C1 user administration plus the role editor. */
function UsersAndRoles({session}:{session:WorkspaceSession}){
 return <div className="ws-form"><UsersAdmin session={session}/><OrgStructure session={session}/><div style={{marginTop:16}}><RolesAdmin session={session}/></div></div>;
}
/** Configuration tab: X4 centre plus K10 release apply/rollback and custom field values. */
function ConfigurationTab({session}:{session:WorkspaceSession}){
 return <><ConfigurationCenter session={session}/><KitLifecycle session={session}/><ImportWizard session={session}/>
  <ConfigReleaseControls session={session}/><CustomFieldValues session={session}/></>;
}
/** Goals tab: X1 goals and KPI targets plus K10 custom KPIs. */
function GoalsTab({session}:{session:WorkspaceSession}){
 return <><GoalsAndKpis session={session}/><CustomKpis session={session}/></>;
}
/** Close-out Y1/Y2 compositions (Claude mounts Codex screens next to the owners they extend). */
function ContentTab({session}:{session:WorkspaceSession}){
 return <><ContentStudio session={session}/><CopyVariants session={session}/></>;
}
function SettingsTab({session}:{session:WorkspaceSession}){
 return <><SettingsCenter session={session}/><BusinessCalendar session={session}/><SubscriptionSeats session={session}/></>;
}
function SupportTab({session}:{session:WorkspaceSession}){
 return <><SupportDesk session={session}/><SupportDepth session={session}/></>;
}
/** Close-out Y6: media rendering and rights usage beside their X3 owners. */
function MediaTab({session}:{session:WorkspaceSession}){
 return <><MediaEditor session={session}/><MediaRenders session={session}/></>;
}
function UgcTab({session}:{session:WorkspaceSession}){
 return <><UgcRights session={session}/><RightsUsage session={session}/></>;
}
/** AI agents tab: K7 brain wiring plus K9 agent teams. */
function AgentsTab({session}:{session:WorkspaceSession}){
 return <><BrainWiring session={session}/><TeamBuilder session={session}/><AgentSla session={session}/></>;
}
/** Collateral tab: X3 studio plus the K8 regulated release check. */
function CollateralTab({session}:{session:WorkspaceSession}){
 return <><CollateralStudio session={session}/><RegulatedCollateralCheck session={session}/><CollateralExports session={session}/></>;
}
/** R5b: company setup plus, for agencies, the clients that share brands with them; owner administrators manage the agencies they grant. */
function CompanyTab({session}:{session:WorkspaceSession}){
 return <><CompanySetup session={session}/><AgencyGrants session={session}/><AgencyClients session={session}/></>;
}
/** R6a: every approver can arrange cover where they decide; everyone manages their own sessions from the inbox. */
function ApprovalsTab({session}:{session:WorkspaceSession}){
 const approver=!session.brandScoped&&(can(session,'campaign:approve')||can(session,'creative:approve')||can(session,'approvals:decide'));
 return <><ApprovalsInbox session={session}/>{approver&&<ApprovalCover session={session}/>}</>;
}
function InboxTab({session}:{session:WorkspaceSession}){
 return <><NotificationsInbox session={session}/><MySessions session={session}/></>;
}
/** R3 release acceptance: read-only certification gates and recovery evidence (the API re-checks the role). */
function AcceptanceTab({session}:{session:WorkspaceSession}){
 return <R3AcceptanceStudio identity={{userId:session.userId,organizationId:session.organizationId,role:session.role}}/>;
}
function ApprovalRules({session}:{session:WorkspaceSession}){
 return <div className="ws-form"><RulesAdmin session={session}/></div>;
}

/**
 * Feature tranche registry: tab id → component exported from apps/web/src/features/<name>.
 * Claude adds one line here when a tranche (C1 admin-access, C2 dashboards, C3 settings,
 * K2 notifications/reports) is merged. Feature components receive only the session.
 */
export const FEATURE_TABS:Readonly<Record<string,ComponentType<{session:WorkspaceSession}>>>={
 social:SocialPublishing,
 inbox:InboxTab,
 reports:ReportsCenter,
 content:ContentTab,
 motion:MotionStudio, // Close-out M1
 users:UsersAndRoles,
 rules:ApprovalRules,
 dashboards:DashboardsHome,
 settings:SettingsTab,
 audit:AuditViewer,
 // Build-24 K6
 company:CompanyTab,
 brand:BrandVoice,
 compliance:RegulatedReview,
 trends:TrendsCompetitors,
 quality:QualitySafety,
 // Build-24 K7
 agents:AgentsTab,
 // Close-out K9
 workflows:WorkflowStudio,
 blueprints:BlueprintStudio,
 // Build-24 X1 (Codex)
 tasks:WorkHome,
 budget:PlansAndBudget,
 goals:GoalsTab,
 // Build-24 X2 (Codex)
 events:EventsHome,
 field:FieldMarketing,
 engagements:ProfessionalEngagement,
 // Build-24 X3 (Codex)
 collateral:CollateralTab,
 media:MediaTab,
 ugc:UgcTab,
 // Build-24 X4 (Codex)
 configuration:ConfigurationTab,
 support:SupportTab,
 // Build-24 X5 (Codex); knowledge documents sit on the Knowledge tab in tab-content.tsx
 workforce:AiWorkforce,
 // Build-24 X6 (Codex); connections sit on Integrations and education on Email in tab-content.tsx
 ads:AdvertisingMonitor,
 web:WebsiteMaintenance,
 leads:LeadsPipeline,
 // Close-out Y1 (Codex)
 localization:LocalizationRelease,
 templates:TemplateLibrary,
 // Usability pass
 campaigns:CampaignsBoard,
 strategy:StrategyWorkspace,
 journey:JourneyWorkspace,
 calendar:CalendarWorkspace,
 community:CommunityWorkspace,
 approvals:ApprovalsTab,
 acceptance:AcceptanceTab
};
