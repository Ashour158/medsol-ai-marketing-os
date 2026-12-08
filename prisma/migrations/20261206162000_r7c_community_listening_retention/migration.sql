ALTER TABLE "SocialCommunityCase" DROP CONSTRAINT "SocialCommunityCase_scope_check";
ALTER TABLE "SocialCommunityCase" ADD CONSTRAINT "SocialCommunityCase_scope_check" CHECK (
 ("discussionId" ~ '^fixture-[A-Za-z0-9_-]{8,100}$' OR "discussionId" ~ '^meta-[a-f0-9]{64}$')
 AND "discussionDigest" ~ '^sha256:[a-f0-9]{64}$'
);

CREATE TABLE "SocialCommunityListeningEvidence" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "caseId" TEXT NOT NULL,
 "providerDiscussionRef" TEXT NOT NULL CHECK ("providerDiscussionRef" ~ '^meta-(comment|mention)-[0-9_]{1,100}$'),
 "expiresAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SocialCommunityListeningEvidence_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SocialCommunityListeningEvidence_organizationId_caseId_fkey"
  FOREIGN KEY ("organizationId","caseId") REFERENCES "SocialCommunityCase"("organizationId","id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SocialCommunityListeningEvidence_organizationId_id_key" ON "SocialCommunityListeningEvidence"("organizationId","id");
CREATE UNIQUE INDEX "SocialCommunityListeningEvidence_organizationId_caseId_key" ON "SocialCommunityListeningEvidence"("organizationId","caseId");
CREATE INDEX "SocialCommunityListeningEvidence_expiry_idx" ON "SocialCommunityListeningEvidence"("organizationId","expiresAt");
ALTER TABLE "SocialCommunityListeningEvidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SocialCommunityListeningEvidence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SocialCommunityListeningEvidence_tenant_select" ON "SocialCommunityListeningEvidence"
 FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialCommunityListeningEvidence_tenant_insert" ON "SocialCommunityListeningEvidence"
 FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialCommunityListeningEvidence_tenant_expiry_delete" ON "SocialCommunityListeningEvidence"
 FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')
  AND "expiresAt"<=CURRENT_TIMESTAMP);
