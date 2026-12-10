-- E06/WF65: campaign phase-change notifications read AuditEvent by action within a tenant.
CREATE INDEX "AuditEvent_organizationId_action_occurredAt_idx" ON "AuditEvent"("organizationId", "action", "occurredAt");
