-- Close-out Z7: tenant and time-window index for the existing execution ledger.
CREATE INDEX "AgentExecution_organizationId_startedAt_idx" ON "AgentExecution"("organizationId","startedAt");
