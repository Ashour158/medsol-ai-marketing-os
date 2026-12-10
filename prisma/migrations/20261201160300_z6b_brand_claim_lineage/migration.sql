ALTER TABLE "ClaimReference"
 ADD COLUMN "brandId" TEXT,
 ADD COLUMN "brandPolicyId" TEXT,
 ADD COLUMN "evidenceDocumentId" TEXT,
 ADD COLUMN "evidenceDigest" TEXT,
 ADD COLUMN "priorClaimId" TEXT,
 ADD COLUMN "approvalId" TEXT;
ALTER TABLE "CollateralDocument" ADD COLUMN "brandPolicyPin" JSONB;
