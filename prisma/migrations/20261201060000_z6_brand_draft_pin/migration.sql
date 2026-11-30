-- Close-out Z6: optional exact policy snapshot for a tenant-owned content draft.
ALTER TABLE "ContentDraft" ADD COLUMN "brandPolicyPin" JSONB;
