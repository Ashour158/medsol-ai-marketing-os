"use client";
import type {ComponentType} from "react";
import type {WorkspaceSession} from "../../lib/workspace-session";
import NotificationsInbox from "../../features/notifications/NotificationsInbox";
import ReportsCenter from "../../features/reports/ReportsCenter";
import ContentStudio from "../../features/content/ContentStudio";
import {UsersAdmin,RolesAdmin,RulesAdmin} from "../../features/admin-access";
import {DashboardsHome} from "../../features/dashboards";
import {SettingsCenter,AuditViewer} from "../../features/settings";
import CompanySetup from "../../features/company/CompanySetup";
import BrandVoice from "../../features/brand/BrandVoice";
import RegulatedReview from "../../features/compliance/RegulatedReview";
import TrendsCompetitors from "../../features/trends/TrendsCompetitors";
import QualitySafety from "../../features/quality/QualitySafety";
import BrainWiring from "../../features/wiring/BrainWiring";
import WorkHome from "../../features/work/WorkHome";
import PlansAndBudget from "../../features/planning/PlansAndBudget";
import GoalsAndKpis from "../../features/planning/GoalsAndKpis";
import EventsHome from "../../features/events/EventsHome";
import FieldMarketing from "../../features/field/FieldMarketing";
import ProfessionalEngagement from "../../features/engagements/ProfessionalEngagement";

/** Users & roles tab: C1 user administration plus the role editor. */
function UsersAndRoles({session}:{session:WorkspaceSession}){
 return <div className="ws-form"><UsersAdmin session={session}/><div style={{marginTop:16}}><RolesAdmin session={session}/></div></div>;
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
 inbox:NotificationsInbox,
 reports:ReportsCenter,
 content:ContentStudio,
 users:UsersAndRoles,
 rules:ApprovalRules,
 dashboards:DashboardsHome,
 settings:SettingsCenter,
 audit:AuditViewer,
 // Build-24 K6
 company:CompanySetup,
 brand:BrandVoice,
 compliance:RegulatedReview,
 trends:TrendsCompetitors,
 quality:QualitySafety,
 // Build-24 K7
 agents:BrainWiring,
 // Build-24 X1 (Codex)
 tasks:WorkHome,
 budget:PlansAndBudget,
 goals:GoalsAndKpis,
 // Build-24 X2 (Codex)
 events:EventsHome,
 field:FieldMarketing,
 engagements:ProfessionalEngagement
};
