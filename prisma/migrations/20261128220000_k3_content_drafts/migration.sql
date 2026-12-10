-- K3 launch: versioned internal content drafts (AI, simulated or template). Tenant FORCE RLS.
CREATE TABLE "ContentDraft" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "kind" TEXT NOT NULL, "channel" TEXT,
 "language" TEXT NOT NULL DEFAULT 'en', "title" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "source" TEXT NOT NULL, "content" JSONB NOT NULL, "qualityFlags" JSONB NOT NULL, "brief" TEXT NOT NULL,
 "brandId" TEXT, "observanceId" TEXT, "observanceDate" TEXT, "modelRequestId" TEXT,
 "version" INTEGER NOT NULL DEFAULT 1, "createdBy" TEXT NOT NULL, "updatedBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ContentDraft_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ContentDraft_bounds" CHECK ("kind" IN ('SOCIAL_POST','EMAIL','AD_COPY','BLOG_OUTLINE','MOMENT_PLAN')
  AND "status" IN ('DRAFT','ARCHIVED') AND "source" IN ('AI_MODEL','SIMULATED_MODEL','TEMPLATE')
  AND "language" IN ('en','ar') AND length("title") BETWEEN 1 AND 200 AND length("brief") <= 4000
  AND jsonb_typeof("content")='object' AND jsonb_typeof("qualityFlags")='array' AND "version">0)
);
CREATE UNIQUE INDEX "ContentDraft_organizationId_id_key" ON "ContentDraft"("organizationId","id");
CREATE INDEX "ContentDraft_organizationId_status_updatedAt_idx" ON "ContentDraft"("organizationId","status","updatedAt");
ALTER TABLE "ContentDraft" ADD CONSTRAINT "ContentDraft_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ContentDraft" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContentDraft" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ContentDraft_tenant" ON "ContentDraft" FOR ALL USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
