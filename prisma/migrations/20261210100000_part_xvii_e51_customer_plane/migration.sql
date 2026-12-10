-- Part XVII E51 customer and event plane. Tenant-scoped, FORCE RLS on every table, hashed identity only.
-- E29 keeps the consent ledger and permanent suppression; nothing here duplicates them.

CREATE TABLE "Person" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "brandId" TEXT NOT NULL,
 "canonicalRef" TEXT NOT NULL, "lifecycleStage" TEXT NOT NULL DEFAULT 'LEAD', "provenance" TEXT NOT NULL,
 "erasedAt" TIMESTAMP(3), "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Person_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "Person_canonical_bounds" CHECK ("canonicalRef" ~ '^p_[A-Za-z0-9_-]{6,64}$'
  AND length("provenance") BETWEEN 1 AND 200 AND length("lifecycleStage") BETWEEN 1 AND 40)
);
CREATE UNIQUE INDEX "Person_organizationId_id_key" ON "Person"("organizationId","id");
CREATE UNIQUE INDEX "Person_organizationId_canonicalRef_key" ON "Person"("organizationId","canonicalRef");
CREATE INDEX "Person_organizationId_brandId_lifecycleStage_idx" ON "Person"("organizationId","brandId","lifecycleStage");

CREATE TABLE "PersonIdentity" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "personId" TEXT NOT NULL,
 "type" TEXT NOT NULL, "valueHash" TEXT NOT NULL, "verifiedAt" TIMESTAMP(3), "source" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "PersonIdentity_pkey" PRIMARY KEY ("id"),
 -- The value itself is never stored: only a sha256 hash of the normalised value is accepted.
 CONSTRAINT "PersonIdentity_hash_only" CHECK ("valueHash" ~ '^sha256:[a-f0-9]{64}$'
  AND "type" IN ('EMAIL','PHONE','EXTERNAL') AND length("source") BETWEEN 1 AND 200)
);
CREATE UNIQUE INDEX "PersonIdentity_organizationId_id_key" ON "PersonIdentity"("organizationId","id");
CREATE UNIQUE INDEX "PersonIdentity_organizationId_type_valueHash_key" ON "PersonIdentity"("organizationId","type","valueHash");
CREATE INDEX "PersonIdentity_organizationId_personId_idx" ON "PersonIdentity"("organizationId","personId");

CREATE TABLE "ProfileTrait" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "personId" TEXT NOT NULL, "key" TEXT NOT NULL,
 "valueText" TEXT, "valueNumber" DOUBLE PRECISION, "valueBool" BOOLEAN,
 "provenance" TEXT NOT NULL, "observedAt" TIMESTAMP(3) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ProfileTrait_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ProfileTrait_one_value" CHECK (num_nonnulls("valueText","valueNumber","valueBool") = 1
  AND "key" ~ '^[a-z][a-z0-9_.]{1,40}$')
);
CREATE UNIQUE INDEX "ProfileTrait_organizationId_id_key" ON "ProfileTrait"("organizationId","id");
CREATE UNIQUE INDEX "ProfileTrait_organizationId_personId_key_key" ON "ProfileTrait"("organizationId","personId","key");
CREATE INDEX "ProfileTrait_organizationId_key_idx" ON "ProfileTrait"("organizationId","key");

CREATE TABLE "CustomerEvent" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "personId" TEXT NOT NULL,
 "idempotencyKey" TEXT NOT NULL, "type" TEXT NOT NULL, "schemaVersion" INTEGER NOT NULL,
 "retentionClass" TEXT NOT NULL, "occurredAt" TIMESTAMP(3) NOT NULL, "payload" JSONB NOT NULL,
 "ingestedBy" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CustomerEvent_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "CustomerEvent_bounds" CHECK ("schemaVersion" = 1
  AND "retentionClass" IN ('STANDARD','EXTENDED','LEGAL_HOLD')
  AND "type" ~ '^[a-z][a-z0-9]*([._][a-z0-9]+){0,5}$'
  AND length("idempotencyKey") BETWEEN 8 AND 120)
);
CREATE UNIQUE INDEX "CustomerEvent_organizationId_id_key" ON "CustomerEvent"("organizationId","id");
CREATE UNIQUE INDEX "CustomerEvent_organizationId_idempotencyKey_key" ON "CustomerEvent"("organizationId","idempotencyKey");
CREATE INDEX "CustomerEvent_organizationId_personId_occurredAt_idx" ON "CustomerEvent"("organizationId","personId","occurredAt");
CREATE INDEX "CustomerEvent_organizationId_type_occurredAt_idx" ON "CustomerEvent"("organizationId","type","occurredAt");

CREATE TABLE "SegmentDefinition" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "brandId" TEXT NOT NULL, "name" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1, "definition" JSONB NOT NULL, "compiledSql" TEXT NOT NULL,
 "compiledParams" JSONB NOT NULL, "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SegmentDefinition_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SegmentDefinition_bounds" CHECK ("version" > 0 AND length("name") BETWEEN 1 AND 120)
);
CREATE UNIQUE INDEX "SegmentDefinition_organizationId_id_key" ON "SegmentDefinition"("organizationId","id");
CREATE UNIQUE INDEX "SegmentDefinition_organizationId_brandId_name_version_key" ON "SegmentDefinition"("organizationId","brandId","name","version");
CREATE INDEX "SegmentDefinition_organizationId_brandId_idx" ON "SegmentDefinition"("organizationId","brandId");

CREATE TABLE "SegmentSnapshot" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "definitionId" TEXT NOT NULL,
 "definitionVersion" INTEGER NOT NULL, "hash" TEXT NOT NULL, "memberCount" INTEGER NOT NULL,
 "memberRefs" JSONB NOT NULL, "compiledSql" TEXT NOT NULL, "compiledParams" JSONB NOT NULL,
 "approvalId" TEXT, "createdBy" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "SegmentSnapshot_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SegmentSnapshot_bounds" CHECK ("memberCount" >= 0 AND "hash" ~ '^sha256:[a-f0-9]{64}$')
);
CREATE UNIQUE INDEX "SegmentSnapshot_organizationId_id_key" ON "SegmentSnapshot"("organizationId","id");
CREATE UNIQUE INDEX "SegmentSnapshot_organizationId_hash_key" ON "SegmentSnapshot"("organizationId","hash");
CREATE INDEX "SegmentSnapshot_organizationId_definitionId_idx" ON "SegmentSnapshot"("organizationId","definitionId");

CREATE TABLE "IdentityMerge" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "winnerPersonId" TEXT NOT NULL,
 "loserPersonId" TEXT NOT NULL, "state" TEXT NOT NULL DEFAULT 'MERGED', "reason" TEXT NOT NULL,
 "movedIdentityIds" JSONB NOT NULL, "mergedBy" TEXT NOT NULL,
 "mergedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "undoneBy" TEXT, "undoneAt" TIMESTAMP(3),
 CONSTRAINT "IdentityMerge_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "IdentityMerge_distinct" CHECK ("winnerPersonId" <> "loserPersonId"
  AND "state" IN ('MERGED','UNDONE') AND length("reason") BETWEEN 1 AND 400)
);
CREATE UNIQUE INDEX "IdentityMerge_organizationId_id_key" ON "IdentityMerge"("organizationId","id");
CREATE INDEX "IdentityMerge_organizationId_winnerPersonId_idx" ON "IdentityMerge"("organizationId","winnerPersonId");
CREATE INDEX "IdentityMerge_organizationId_loserPersonId_idx" ON "IdentityMerge"("organizationId","loserPersonId");

ALTER TABLE "Person" ADD CONSTRAINT "Person_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Person" ADD CONSTRAINT "Person_organizationId_brandId_fkey" FOREIGN KEY ("organizationId","brandId") REFERENCES "Brand"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonIdentity" ADD CONSTRAINT "PersonIdentity_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonIdentity" ADD CONSTRAINT "PersonIdentity_organizationId_personId_fkey" FOREIGN KEY ("organizationId","personId") REFERENCES "Person"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProfileTrait" ADD CONSTRAINT "ProfileTrait_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProfileTrait" ADD CONSTRAINT "ProfileTrait_organizationId_personId_fkey" FOREIGN KEY ("organizationId","personId") REFERENCES "Person"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerEvent" ADD CONSTRAINT "CustomerEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerEvent" ADD CONSTRAINT "CustomerEvent_organizationId_personId_fkey" FOREIGN KEY ("organizationId","personId") REFERENCES "Person"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SegmentDefinition" ADD CONSTRAINT "SegmentDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SegmentDefinition" ADD CONSTRAINT "SegmentDefinition_organizationId_brandId_fkey" FOREIGN KEY ("organizationId","brandId") REFERENCES "Brand"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SegmentSnapshot" ADD CONSTRAINT "SegmentSnapshot_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SegmentSnapshot" ADD CONSTRAINT "SegmentSnapshot_organizationId_definitionId_fkey" FOREIGN KEY ("organizationId","definitionId") REFERENCES "SegmentDefinition"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IdentityMerge" ADD CONSTRAINT "IdentityMerge_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IdentityMerge" ADD CONSTRAINT "IdentityMerge_organizationId_winnerPersonId_fkey" FOREIGN KEY ("organizationId","winnerPersonId") REFERENCES "Person"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IdentityMerge" ADD CONSTRAINT "IdentityMerge_organizationId_loserPersonId_fkey" FOREIGN KEY ("organizationId","loserPersonId") REFERENCES "Person"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Person" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Person" FORCE ROW LEVEL SECURITY;
ALTER TABLE "PersonIdentity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonIdentity" FORCE ROW LEVEL SECURITY;
ALTER TABLE "ProfileTrait" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProfileTrait" FORCE ROW LEVEL SECURITY;
ALTER TABLE "CustomerEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomerEvent" FORCE ROW LEVEL SECURITY;
ALTER TABLE "SegmentDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SegmentDefinition" FORCE ROW LEVEL SECURITY;
ALTER TABLE "SegmentSnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SegmentSnapshot" FORCE ROW LEVEL SECURITY;
ALTER TABLE "IdentityMerge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "IdentityMerge" FORCE ROW LEVEL SECURITY;

CREATE POLICY "Person_tenant" ON "Person" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PersonIdentity_tenant" ON "PersonIdentity" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ProfileTrait_tenant" ON "ProfileTrait" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomerEvent_tenant" ON "CustomerEvent" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SegmentDefinition_tenant" ON "SegmentDefinition" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SegmentSnapshot_tenant" ON "SegmentSnapshot" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "IdentityMerge_tenant" ON "IdentityMerge" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

-- Events are append-only. The only permitted removal is an erasure, which deletes the whole person and its rows in
-- one tenant transaction; a row is never updated, so there is no UPDATE path at all.
CREATE FUNCTION medsol_e51_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $e51_event$
BEGIN
 RAISE EXCEPTION 'CustomerEvent is append-only';
END;
$e51_event$;
CREATE TRIGGER "CustomerEvent_append_only" BEFORE UPDATE ON "CustomerEvent" FOR EACH ROW EXECUTE FUNCTION medsol_e51_event_append_only();

-- A snapshot is what an approval hash points at, so it cannot change after it is written.
CREATE FUNCTION medsol_e51_snapshot_immutable() RETURNS trigger LANGUAGE plpgsql AS $e51_snapshot$
BEGIN
 RAISE EXCEPTION 'SegmentSnapshot is immutable';
END;
$e51_snapshot$;
CREATE TRIGGER "SegmentSnapshot_immutable" BEFORE UPDATE OR DELETE ON "SegmentSnapshot" FOR EACH ROW EXECUTE FUNCTION medsol_e51_snapshot_immutable();

-- A merge points one live person at another in the same tenant and brand; the loser stays as a row so unmerge can
-- restore it exactly.
CREATE FUNCTION medsol_e51_merge_guard() RETURNS trigger LANGUAGE plpgsql AS $e51_merge$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM "Person" w JOIN "Person" l ON l."organizationId"=w."organizationId" AND l."brandId"=w."brandId"
  WHERE w."organizationId"=NEW."organizationId" AND w."id"=NEW."winnerPersonId" AND l."id"=NEW."loserPersonId")
 THEN RAISE EXCEPTION 'Merge requires two people in the same tenant and brand'; END IF;
 RETURN NEW;
END;
$e51_merge$;
CREATE TRIGGER "IdentityMerge_guard" BEFORE INSERT ON "IdentityMerge" FOR EACH ROW EXECUTE FUNCTION medsol_e51_merge_guard();
