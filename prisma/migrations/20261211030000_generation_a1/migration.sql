-- A1 generation contract and records.
--
-- Three changes, all additive:
--   1. GenerationJobState enum and the GenerationJob table (the job, its intent, its price, its provenance link).
--   2. ModelUsage gains unit, quantity and unitPriceMicros, nullable, so every existing row is already valid and the
--      token path writes exactly what it wrote before.
--   3. Constraints that make the two settlement shapes mutually exclusive in the database rather than in a comment.
--
-- No row is rewritten and no column is dropped. The only backfill this migration could need is none.

CREATE TYPE "GenerationJobState" AS ENUM ('QUEUED', 'RUNNING', 'AWAITING_APPROVAL', 'APPROVED', 'REJECTED', 'FAILED', 'OUTCOME_UNKNOWN');

ALTER TABLE "ModelUsage"
 ADD COLUMN "unit" TEXT,
 ADD COLUMN "quantity" DECIMAL(18,3),
 ADD COLUMN "unitPriceMicros" BIGINT;

-- One settlement shape per row: tokens for text, unit and quantity for generation, never both.
ALTER TABLE "ModelUsage" ADD CONSTRAINT "ModelUsage_settlement_shape" CHECK (
 (("unit" IS NULL AND "quantity" IS NULL AND "unitPriceMicros" IS NULL)
   OR ("unit" IN ('IMAGE','SECOND') AND "quantity" IS NOT NULL AND "quantity" > 0
       AND "unitPriceMicros" IS NOT NULL AND "unitPriceMicros" >= 0))
 AND NOT ("unit" IS NOT NULL AND ("inputTokens" IS NOT NULL OR "outputTokens" IS NOT NULL))
);

-- The generation job. One row per intent; the asset stays in CreativeAsset/CreativeAssetRevision.
CREATE TABLE "GenerationJob" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "state" "GenerationJobState" NOT NULL DEFAULT 'QUEUED',
 "mode" TEXT NOT NULL,
 "idempotencyKey" TEXT NOT NULL,
 "brandId" TEXT NOT NULL,
 "brandRevision" TEXT NOT NULL,
 "prompt" TEXT NOT NULL,
 "modelKey" TEXT NOT NULL,
 "modelVersion" TEXT NOT NULL,
 "seed" INTEGER NOT NULL,
 "count" INTEGER,
 "durationSeconds" DECIMAL(8,3),
 "aspect" TEXT NOT NULL,
 "referenceAssetIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
 "campaignId" TEXT,
 "briefId" TEXT,
 "scopeDigest" TEXT NOT NULL,
 "priceUnit" TEXT NOT NULL,
 "priceUnitPriceMicros" BIGINT NOT NULL,
 "priceVersion" TEXT NOT NULL,
 "priceResolution" TEXT NOT NULL,
 "reservedMicros" BIGINT NOT NULL,
 "estimatedCostMicros" BIGINT NOT NULL,
 "actualCostMicros" BIGINT,
 "modelUsageId" TEXT,
 "approvalId" TEXT,
 "assetId" TEXT,
 "assetRevisionId" TEXT,
 "assetDigest" TEXT,
 "refusal" TEXT,
 "refusalLevel" TEXT,
 "refusalDetail" JSONB,
 "gateResults" JSONB,
 "providerKey" TEXT,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 "completedAt" TIMESTAMP(3),
 CONSTRAINT "GenerationJob_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "GenerationJob_mode" CHECK ("mode" IN ('IMAGE','VIDEO')),
 CONSTRAINT "GenerationJob_unit" CHECK ("priceUnit" IN ('IMAGE','SECOND')),
 CONSTRAINT "GenerationJob_quantity_by_mode" CHECK (
   ("mode" = 'IMAGE' AND "count" IS NOT NULL AND "count" BETWEEN 1 AND 10 AND "durationSeconds" IS NULL)
   OR ("mode" = 'VIDEO' AND "durationSeconds" IS NOT NULL AND "durationSeconds" > 0 AND "durationSeconds" <= 60 AND "count" IS NULL)
 ),
 CONSTRAINT "GenerationJob_digest" CHECK ("scopeDigest" ~ '^[a-f0-9]{64}$'),
 CONSTRAINT "GenerationJob_money" CHECK ("reservedMicros" >= 0 AND "estimatedCostMicros" >= 0
   AND ("actualCostMicros" IS NULL OR ("actualCostMicros" >= 0 AND "actualCostMicros" <= "reservedMicros"))
   AND "priceUnitPriceMicros" >= 0),
 CONSTRAINT "GenerationJob_refusal_level" CHECK ("refusalLevel" IS NULL OR "refusalLevel" IN ('JOB','CAMPAIGN_LINE','TENANT_DAY','PLAN_MONTH')),
 CONSTRAINT "GenerationJob_asset_digest" CHECK ("assetDigest" IS NULL OR "assetDigest" ~ '^[a-f0-9]{64}$'),
 CONSTRAINT "GenerationJob_approved_needs_digest" CHECK ("state" <> 'APPROVED' OR ("assetDigest" IS NOT NULL AND "approvalId" IS NOT NULL))
);

CREATE UNIQUE INDEX "GenerationJob_organizationId_id_key" ON "GenerationJob"("organizationId","id");
CREATE UNIQUE INDEX "GenerationJob_organizationId_idempotencyKey_key" ON "GenerationJob"("organizationId","idempotencyKey");
CREATE INDEX "GenerationJob_organizationId_state_createdAt_idx" ON "GenerationJob"("organizationId","state","createdAt");
CREATE INDEX "GenerationJob_organizationId_mode_createdAt_idx" ON "GenerationJob"("organizationId","mode","createdAt");
CREATE INDEX "GenerationJob_organizationId_brandId_idx" ON "GenerationJob"("organizationId","brandId");
-- Publishing looks a job up by the revision it produced, inside a serializable transaction.
CREATE INDEX "GenerationJob_organizationId_assetRevisionId_idx" ON "GenerationJob"("organizationId","assetRevisionId");

ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_organizationId_fkey"
 FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- The composite foreign key below needs this unique key on the parent, so it is created first.
CREATE UNIQUE INDEX "ModelUsage_organizationId_id_key" ON "ModelUsage"("organizationId","id");
ALTER TABLE "GenerationJob" ADD CONSTRAINT "GenerationJob_organizationId_modelUsageId_fkey"
 FOREIGN KEY ("organizationId","modelUsageId") REFERENCES "ModelUsage"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Tenant isolation, the same shape every other tenant-owned table uses. Without this the R3-T census
-- refuses the migration: a table that holds one tenant's prompts, prices and approvals is not allowed
-- to be readable across tenants, and FORCE is what makes the policy apply to the owner too.
ALTER TABLE "GenerationJob" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GenerationJob" FORCE ROW LEVEL SECURITY;
CREATE POLICY "GenerationJob_tenant" ON "GenerationJob" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
