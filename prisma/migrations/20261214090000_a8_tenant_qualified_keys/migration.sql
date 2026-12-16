-- A8: id is already the global primary key. Enable tenant-qualified references without rewriting data.
CREATE UNIQUE INDEX "AuditEvent_organizationId_id_key" ON "AuditEvent"("organizationId", "id");
CREATE UNIQUE INDEX "CommandReceipt_organizationId_id_key" ON "CommandReceipt"("organizationId", "id");
CREATE UNIQUE INDEX "InboxEvent_organizationId_id_key" ON "InboxEvent"("organizationId", "id");
CREATE UNIQUE INDEX "OutboxEvent_organizationId_id_key" ON "OutboxEvent"("organizationId", "id");
CREATE UNIQUE INDEX "WorkflowStepExecution_organizationId_id_key" ON "WorkflowStepExecution"("organizationId", "id");
CREATE UNIQUE INDEX "AuthSession_organizationId_id_key" ON "AuthSession"("organizationId", "id");
CREATE UNIQUE INDEX "BrainRunStep_organizationId_id_key" ON "BrainRunStep"("organizationId", "id");
CREATE UNIQUE INDEX "BrandMasterRevision_organizationId_id_key" ON "BrandMasterRevision"("organizationId", "id");
CREATE UNIQUE INDEX "MarketingMetricObservation_organizationId_id_key" ON "MarketingMetricObservation"("organizationId", "id");
CREATE UNIQUE INDEX "IncidentResponse_organizationId_id_key" ON "IncidentResponse"("organizationId", "id");
CREATE UNIQUE INDEX "PublicationAttempt_organizationId_id_key" ON "PublicationAttempt"("organizationId", "id");
