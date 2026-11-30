CREATE UNIQUE INDEX "AgentExecution_organizationId_id_key" ON "AgentExecution"("organizationId","id");
CREATE UNIQUE INDEX "AgentSkillProposal_organizationId_id_key" ON "AgentSkillProposal"("organizationId","id");
ALTER TABLE "AgentTeachingExample"
 ADD COLUMN "retentionUntil" TIMESTAMP(3),
 ADD COLUMN "retentionState" TEXT NOT NULL DEFAULT 'RETAINED';

CREATE TABLE "AgentDispatchPolicy" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "agentId" TEXT NOT NULL,
 "active" BOOLEAN NOT NULL DEFAULT true,
 "capabilities" JSONB NOT NULL,
 "reason" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AgentDispatchPolicy_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AgentDispatchPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AgentDispatchPolicy_organizationId_id_key" ON "AgentDispatchPolicy"("organizationId","id");
CREATE UNIQUE INDEX "AgentDispatchPolicy_organizationId_agentId_key" ON "AgentDispatchPolicy"("organizationId","agentId");
ALTER TABLE "AgentDispatchPolicy" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentDispatchPolicy" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentDispatchPolicy_tenant_isolation" ON "AgentDispatchPolicy"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "AgentSkillRollout" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "proposalId" TEXT NOT NULL,
 "proposalVersion" INTEGER NOT NULL,
 "agentId" TEXT NOT NULL,
 "skillKey" TEXT NOT NULL,
 "canaryPercent" INTEGER NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "reason" TEXT NOT NULL,
 "previousRolloutId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AgentSkillRollout_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AgentSkillRollout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AgentSkillRollout_organizationId_proposalId_fkey" FOREIGN KEY ("organizationId","proposalId") REFERENCES "AgentSkillProposal"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AgentSkillRollout_organizationId_id_key" ON "AgentSkillRollout"("organizationId","id");
CREATE INDEX "AgentSkillRollout_organizationId_agentId_skillKey_status_idx" ON "AgentSkillRollout"("organizationId","agentId","skillKey","status");
ALTER TABLE "AgentSkillRollout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentSkillRollout" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentSkillRollout_tenant_isolation" ON "AgentSkillRollout"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "AgentRuntimeEvaluation" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "executionId" TEXT NOT NULL,
 "agentId" TEXT NOT NULL,
 "rolloutId" TEXT,
 "score" INTEGER NOT NULL,
 "status" TEXT NOT NULL,
 "evidence" JSONB NOT NULL,
 "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "AgentRuntimeEvaluation_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AgentRuntimeEvaluation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AgentRuntimeEvaluation_organizationId_executionId_fkey" FOREIGN KEY ("organizationId","executionId") REFERENCES "AgentExecution"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE "AgentRuntimeEvaluation" ADD CONSTRAINT "AgentRuntimeEvaluation_organizationId_rolloutId_fkey"
 FOREIGN KEY ("organizationId","rolloutId") REFERENCES "AgentSkillRollout"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "AgentRuntimeEvaluation_organizationId_id_key" ON "AgentRuntimeEvaluation"("organizationId","id");
CREATE UNIQUE INDEX "AgentRuntimeEvaluation_organizationId_executionId_key" ON "AgentRuntimeEvaluation"("organizationId","executionId");
CREATE INDEX "AgentRuntimeEvaluation_organizationId_agentId_recordedAt_idx" ON "AgentRuntimeEvaluation"("organizationId","agentId","recordedAt");
ALTER TABLE "AgentRuntimeEvaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentRuntimeEvaluation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentRuntimeEvaluation_tenant_isolation" ON "AgentRuntimeEvaluation"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "BlueprintKitPackage" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "digest" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "manifest" JSONB NOT NULL,
 "signature" TEXT NOT NULL,
 "signerKeyId" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IMPORTED',
 "sandboxResult" JSONB,
 "draftId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BlueprintKitPackage_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BlueprintKitPackage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BlueprintKitPackage_organizationId_id_key" ON "BlueprintKitPackage"("organizationId","id");
CREATE UNIQUE INDEX "BlueprintKitPackage_organizationId_digest_key" ON "BlueprintKitPackage"("organizationId","digest");
ALTER TABLE "BlueprintKitPackage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BlueprintKitPackage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "BlueprintKitPackage_tenant_isolation" ON "BlueprintKitPackage"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
