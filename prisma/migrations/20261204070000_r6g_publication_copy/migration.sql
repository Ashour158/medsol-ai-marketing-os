ALTER TABLE "CampaignPublication"
  ADD COLUMN "copyVariantId" TEXT,
  ADD COLUMN "copyVariantVersion" INTEGER;
ALTER TABLE "CampaignPublication" ADD CONSTRAINT "CampaignPublication_org_copy_fk"
  FOREIGN KEY ("organizationId", "copyVariantId") REFERENCES "CopyVariant"("organizationId", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
