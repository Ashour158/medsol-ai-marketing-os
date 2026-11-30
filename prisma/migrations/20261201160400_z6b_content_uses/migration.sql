CREATE TABLE "TranslationMemoryEntry" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "derivativeId" TEXT NOT NULL,
 "derivativeVersion" INTEGER NOT NULL,
 "brandId" TEXT NOT NULL,
 "market" TEXT NOT NULL,
 "sourceLocale" TEXT NOT NULL,
 "targetLocale" TEXT NOT NULL,
 "sourcePhrase" TEXT NOT NULL,
 "targetPhrase" TEXT NOT NULL,
 "sourceDigest" TEXT NOT NULL,
 "keyDigest" TEXT NOT NULL,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "TranslationMemoryEntry_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TranslationMemoryEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "TranslationMemoryEntry_organizationId_derivativeId_fkey" FOREIGN KEY ("organizationId","derivativeId") REFERENCES "ContentDerivative"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TranslationMemoryEntry_organizationId_id_key" ON "TranslationMemoryEntry"("organizationId","id");
CREATE UNIQUE INDEX "TranslationMemoryEntry_organizationId_derivativeId_keyDiges_key" ON "TranslationMemoryEntry"("organizationId","derivativeId","keyDigest");
CREATE INDEX "TranslationMemoryEntry_organizationId_brandId_market_target_idx" ON "TranslationMemoryEntry"("organizationId","brandId","market","targetLocale");
ALTER TABLE "TranslationMemoryEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TranslationMemoryEntry" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TranslationMemoryEntry_tenant_isolation" ON "TranslationMemoryEntry"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "ContentSeriesPlan" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "derivativeId" TEXT NOT NULL,
 "derivativeVersion" INTEGER NOT NULL,
 "title" TEXT NOT NULL,
 "intervalDays" INTEGER NOT NULL,
 "nextAt" TIMESTAMP(3),
 "endAt" TIMESTAMP(3) NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ContentSeriesPlan_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ContentSeriesPlan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "ContentSeriesPlan_organizationId_derivativeId_fkey" FOREIGN KEY ("organizationId","derivativeId") REFERENCES "ContentDerivative"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ContentSeriesPlan_organizationId_id_key" ON "ContentSeriesPlan"("organizationId","id");
CREATE INDEX "ContentSeriesPlan_organizationId_status_nextAt_idx" ON "ContentSeriesPlan"("organizationId","status","nextAt");
ALTER TABLE "ContentSeriesPlan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContentSeriesPlan" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ContentSeriesPlan_tenant_isolation" ON "ContentSeriesPlan"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "ContentSeriesOccurrence" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "seriesId" TEXT NOT NULL,
 "plannedAt" TIMESTAMP(3) NOT NULL,
 "title" TEXT NOT NULL,
 "sourceDigest" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'INTERNAL_PLANNED',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ContentSeriesOccurrence_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ContentSeriesOccurrence_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "ContentSeriesOccurrence_organizationId_seriesId_fkey" FOREIGN KEY ("organizationId","seriesId") REFERENCES "ContentSeriesPlan"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ContentSeriesOccurrence_organizationId_id_key" ON "ContentSeriesOccurrence"("organizationId","id");
CREATE UNIQUE INDEX "ContentSeriesOccurrence_organizationId_seriesId_plannedAt_key" ON "ContentSeriesOccurrence"("organizationId","seriesId","plannedAt");
ALTER TABLE "ContentSeriesOccurrence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContentSeriesOccurrence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ContentSeriesOccurrence_tenant_isolation" ON "ContentSeriesOccurrence"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "AdvocacyProgramme" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "derivativeId" TEXT NOT NULL,
 "derivativeVersion" INTEGER NOT NULL,
 "title" TEXT NOT NULL,
 "participantIds" JSONB NOT NULL,
 "rationale" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AdvocacyProgramme_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AdvocacyProgramme_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AdvocacyProgramme_organizationId_derivativeId_fkey" FOREIGN KEY ("organizationId","derivativeId") REFERENCES "ContentDerivative"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AdvocacyProgramme_organizationId_id_key" ON "AdvocacyProgramme"("organizationId","id");
CREATE INDEX "AdvocacyProgramme_organizationId_status_idx" ON "AdvocacyProgramme"("organizationId","status");
ALTER TABLE "AdvocacyProgramme" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdvocacyProgramme" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AdvocacyProgramme_tenant_isolation" ON "AdvocacyProgramme"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "AdvocacyShareRecord" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "programmeId" TEXT NOT NULL,
 "participantId" TEXT NOT NULL,
 "externalEvidenceRef" TEXT NOT NULL,
 "recordedAt" TIMESTAMP(3) NOT NULL,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "AdvocacyShareRecord_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AdvocacyShareRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AdvocacyShareRecord_organizationId_programmeId_fkey" FOREIGN KEY ("organizationId","programmeId") REFERENCES "AdvocacyProgramme"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AdvocacyShareRecord_organizationId_id_key" ON "AdvocacyShareRecord"("organizationId","id");
CREATE UNIQUE INDEX "AdvocacyShareRecord_organizationId_programmeId_participantI_key" ON "AdvocacyShareRecord"("organizationId","programmeId","participantId");
ALTER TABLE "AdvocacyShareRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdvocacyShareRecord" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AdvocacyShareRecord_tenant_isolation" ON "AdvocacyShareRecord"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "CreativeResourceAcquisition" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "rightsRecordId" TEXT NOT NULL,
 "rightsVersion" INTEGER NOT NULL,
 "channel" TEXT NOT NULL,
 "market" TEXT NOT NULL,
 "purpose" TEXT NOT NULL,
 "evidenceRef" TEXT NOT NULL,
 "approvalId" TEXT,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CreativeResourceAcquisition_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "CreativeResourceAcquisition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CreativeResourceAcquisition_organizationId_rightsRecordId_fkey" FOREIGN KEY ("organizationId","rightsRecordId") REFERENCES "CreativeRightsRecord"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CreativeResourceAcquisition_organizationId_id_key" ON "CreativeResourceAcquisition"("organizationId","id");
CREATE INDEX "CreativeResourceAcquisition_organizationId_rightsRecordId_s_idx" ON "CreativeResourceAcquisition"("organizationId","rightsRecordId","status");
ALTER TABLE "CreativeResourceAcquisition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreativeResourceAcquisition" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CreativeResourceAcquisition_tenant_isolation" ON "CreativeResourceAcquisition"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
