-- Close-out K9: Workflow/Blueprint Studio drafts (incl. agent teams) and append-only run supervision log.
CREATE TABLE "WorkflowStudioDraft" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "blueprintId" TEXT NOT NULL,
 "definitionVersion" INTEGER NOT NULL,
 "title" TEXT NOT NULL,
 "description" TEXT NOT NULL,
 "graph" JSONB NOT NULL,
 "stepSettings" JSONB NOT NULL,
 "team" JSONB,
 "compileReport" JSONB,
 "compiledDigest" TEXT,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "createdBy" TEXT NOT NULL,
 "updatedBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "WorkflowStudioDraft_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "WorkflowStudioDraft_organizationId_id_key" ON "WorkflowStudioDraft"("organizationId","id");
CREATE UNIQUE INDEX "WorkflowStudioDraft_organizationId_blueprintId_definitionVe_key" ON "WorkflowStudioDraft"("organizationId","blueprintId","definitionVersion");
CREATE INDEX "WorkflowStudioDraft_organizationId_updatedAt_idx" ON "WorkflowStudioDraft"("organizationId","updatedAt");
ALTER TABLE "WorkflowStudioDraft" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowStudioDraft" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkflowStudioDraft_select" ON "WorkflowStudioDraft" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkflowStudioDraft_insert" ON "WorkflowStudioDraft" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkflowStudioDraft_update" ON "WorkflowStudioDraft" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkflowStudioDraft_delete" ON "WorkflowStudioDraft" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "WorkflowSupervisionAction" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "workflowExecutionId" TEXT NOT NULL,
 "action" TEXT NOT NULL,
 "reason" TEXT NOT NULL,
 "actorId" TEXT NOT NULL,
 "fromStatus" TEXT NOT NULL,
 "toStatus" TEXT NOT NULL,
 "fromLeaseGeneration" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WorkflowSupervisionAction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "WorkflowSupervisionAction_organizationId_id_key" ON "WorkflowSupervisionAction"("organizationId","id");
CREATE INDEX "WorkflowSupervisionAction_organizationId_workflowExecutionI_idx" ON "WorkflowSupervisionAction"("organizationId","workflowExecutionId","createdAt");
ALTER TABLE "WorkflowSupervisionAction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowSupervisionAction" FORCE ROW LEVEL SECURITY;
-- Append-only: tenant-scoped read and insert only; no update or delete policy.
CREATE POLICY "WorkflowSupervisionAction_select" ON "WorkflowSupervisionAction" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkflowSupervisionAction_insert" ON "WorkflowSupervisionAction" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
-- Append-only for every role, including owners and superusers that bypass row-level security.
CREATE FUNCTION "workflow_supervision_action_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'WorkflowSupervisionAction is append-only';
END;
$$;
CREATE TRIGGER "WorkflowSupervisionAction_append_only" BEFORE UPDATE OR DELETE ON "WorkflowSupervisionAction"
  FOR EACH ROW EXECUTE FUNCTION "workflow_supervision_action_append_only"();
