-- Close-out round 2 merge: two index names were longer than PostgreSQL's 63-character limit and were truncated
-- differently from Prisma's own naming. Rename them to the names Prisma expects so the schema has no drift.
ALTER INDEX "CustomKpiSnapshot_organizationId_kpiId_definitionVersion_day_ke" RENAME TO "CustomKpiSnapshot_organizationId_kpiId_definitionVersion_da_key";
ALTER INDEX "MetricReconciliationSchedule_organizationId_enabled_nextRunAt_i" RENAME TO "MetricReconciliationSchedule_organizationId_enabled_nextRun_idx";
