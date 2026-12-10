-- Part XVII E53 pack substrate. Append-only activation, append-only staleness evidence, and approval re-affirmation
-- periods copied onto the row. No key material is stored: only the key id and the signature a pack carries.

CREATE TABLE "RulePackVersion" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "packId" TEXT NOT NULL, "version" TEXT NOT NULL,
 "jurisdiction" TEXT NOT NULL, "industry" TEXT NOT NULL,
 "effectiveFrom" TIMESTAMP(3) NOT NULL, "effectiveTo" TIMESTAMP(3),
 "payload" JSONB NOT NULL, "payloadDigest" TEXT NOT NULL,
 "signatureKeyId" TEXT NOT NULL, "signatureValue" TEXT NOT NULL, "owner" TEXT NOT NULL,
 "state" TEXT NOT NULL DEFAULT 'ACTIVE', "activatedBy" TEXT NOT NULL,
 "activatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "supersededByVersion" TEXT, "supersededAt" TIMESTAMP(3),
 CONSTRAINT "RulePackVersion_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "RulePackVersion_bounds" CHECK ("version" ~ '^\d+\.\d+\.\d+$'
  AND "payloadDigest" ~ '^sha256:[a-f0-9]{64}$' AND "state" IN ('ACTIVE','SUPERSEDED')
  AND length("signatureKeyId") BETWEEN 3 AND 120 AND length("signatureValue") BETWEEN 40 AND 200)
);
CREATE UNIQUE INDEX "RulePackVersion_organizationId_id_key" ON "RulePackVersion"("organizationId","id");
CREATE UNIQUE INDEX "RulePackVersion_organizationId_packId_version_key" ON "RulePackVersion"("organizationId","packId","version");
CREATE INDEX "RulePackVersion_org_pack_state_idx" ON "RulePackVersion"("organizationId","packId","state");

CREATE TABLE "RulePackStaleMark" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "approvalId" TEXT NOT NULL, "packId" TEXT NOT NULL,
 "fromVersion" TEXT NOT NULL, "toVersion" TEXT NOT NULL, "failedRuleIds" JSONB NOT NULL,
 "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "markedBy" TEXT NOT NULL,
 CONSTRAINT "RulePackStaleMark_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RulePackStaleMark_organizationId_id_key" ON "RulePackStaleMark"("organizationId","id");
CREATE INDEX "RulePackStaleMark_org_approval_idx" ON "RulePackStaleMark"("organizationId","approvalId");
CREATE INDEX "RulePackStaleMark_org_pack_version_idx" ON "RulePackStaleMark"("organizationId","packId","toVersion");

CREATE TABLE "RulePackApprovalCycle" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "approvalId" TEXT NOT NULL, "packId" TEXT NOT NULL,
 "packVersion" TEXT NOT NULL, "reviewerId" TEXT, "authorId" TEXT NOT NULL,
 "singleApprover" BOOLEAN NOT NULL DEFAULT false, "reaffirmEveryDays" INTEGER NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL, "state" TEXT NOT NULL DEFAULT 'ACTIVE',
 "reaffirmedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "RulePackApprovalCycle_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "RulePackApprovalCycle_bounds" CHECK ("reaffirmEveryDays" BETWEEN 1 AND 730
  AND "state" IN ('ACTIVE','EXPIRED','REAFFIRMED','RETIRED')
  AND ("singleApprover" = false OR "reviewerId" = "authorId") AND ("singleApprover" = false OR "reviewerId" IS NOT NULL))
);
CREATE UNIQUE INDEX "RulePackApprovalCycle_organizationId_id_key" ON "RulePackApprovalCycle"("organizationId","id");
CREATE INDEX "RulePackApprovalCycle_org_pack_idx" ON "RulePackApprovalCycle"("organizationId","packId","packVersion");

ALTER TABLE "RulePackVersion" ADD CONSTRAINT "RulePackVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RulePackStaleMark" ADD CONSTRAINT "RulePackStaleMark_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RulePackApprovalCycle" ADD CONSTRAINT "RulePackApprovalCycle_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "RulePackVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RulePackVersion" FORCE ROW LEVEL SECURITY;
ALTER TABLE "RulePackStaleMark" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RulePackStaleMark" FORCE ROW LEVEL SECURITY;
ALTER TABLE "RulePackApprovalCycle" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RulePackApprovalCycle" FORCE ROW LEVEL SECURITY;

CREATE POLICY "RulePackVersion_tenant" ON "RulePackVersion" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RulePackStaleMark_tenant" ON "RulePackStaleMark" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RulePackApprovalCycle_tenant" ON "RulePackApprovalCycle" USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

-- Activation history is append-only: a version row is superseded by a newer one, never rewritten or removed.
CREATE FUNCTION medsol_e53_version_append_only() RETURNS trigger LANGUAGE plpgsql AS $e53_version$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'RulePackVersion history is append-only'; END IF;
 IF NEW."packId"<>OLD."packId" OR NEW."version"<>OLD."version" OR NEW."payloadDigest"<>OLD."payloadDigest"
  OR NEW."signatureValue"<>OLD."signatureValue" OR NEW."activatedBy"<>OLD."activatedBy"
 THEN RAISE EXCEPTION 'RulePackVersion identity and signed payload are immutable'; END IF;
 IF OLD."state"='SUPERSEDED' AND NEW."state"<>'SUPERSEDED' THEN RAISE EXCEPTION 'A superseded pack version cannot be reactivated'; END IF;
 RETURN NEW;
END;
$e53_version$;
CREATE TRIGGER "RulePackVersion_append_only" BEFORE UPDATE OR DELETE ON "RulePackVersion" FOR EACH ROW EXECUTE FUNCTION medsol_e53_version_append_only();

CREATE FUNCTION medsol_e53_evidence_immutable() RETURNS trigger LANGUAGE plpgsql AS $e53_evidence$
BEGIN
 RAISE EXCEPTION 'Rule pack staleness evidence is append-only';
END;
$e53_evidence$;
CREATE TRIGGER "RulePackStaleMark_immutable" BEFORE UPDATE OR DELETE ON "RulePackStaleMark" FOR EACH ROW EXECUTE FUNCTION medsol_e53_evidence_immutable();

-- Break-glass: one campaign may pass a pack blocker, and the retrospective review is forced inside a fixed window.
CREATE TABLE "RulePackBreakGlass" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "approvalId" TEXT NOT NULL,
  "packId" TEXT NOT NULL,
  "packVersion" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "invokedBy" TEXT NOT NULL,
  "invokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewDueAt" TIMESTAMP(3) NOT NULL,
  "reviewState" TEXT NOT NULL DEFAULT 'PENDING',
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "selfReviewed" BOOLEAN NOT NULL DEFAULT false,
  "outcome" TEXT,
  CONSTRAINT "RulePackBreakGlass_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RulePackBreakGlass_organizationId_id_key" ON "RulePackBreakGlass"("organizationId","id");
CREATE INDEX "RulePackBreakGlass_organizationId_reviewState_reviewDueAt_idx" ON "RulePackBreakGlass"("organizationId","reviewState","reviewDueAt");
CREATE INDEX "RulePackBreakGlass_organizationId_approvalId_idx" ON "RulePackBreakGlass"("organizationId","approvalId");
ALTER TABLE "RulePackBreakGlass" ADD CONSTRAINT "RulePackBreakGlass_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RulePackBreakGlass" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RulePackBreakGlass" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RulePackBreakGlass_tenant" ON "RulePackBreakGlass" USING ("organizationId" = current_setting('app.organization_id', true)) WITH CHECK ("organizationId" = current_setting('app.organization_id', true));

