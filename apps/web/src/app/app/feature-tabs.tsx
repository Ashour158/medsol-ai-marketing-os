"use client";
import type {ComponentType} from "react";
import type {WorkspaceSession} from "../../lib/workspace-session";
import NotificationsInbox from "../../features/notifications/NotificationsInbox";
import ReportsCenter from "../../features/reports/ReportsCenter";
import ContentStudio from "../../features/content/ContentStudio";

/**
 * Feature tranche registry: tab id → component exported from apps/web/src/features/<name>.
 * Claude adds one line here when a tranche (C1 admin-access, C2 dashboards, C3 settings,
 * K2 notifications/reports) is merged. Feature components receive only the session.
 */
export const FEATURE_TABS:Readonly<Record<string,ComponentType<{session:WorkspaceSession}>>>={
 inbox:NotificationsInbox,
 reports:ReportsCenter,
 content:ContentStudio
};
