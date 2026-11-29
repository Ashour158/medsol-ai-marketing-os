-- Close-out Z5: optional bounded form rule in the tenant-owned field definition.
ALTER TABLE "MarketingFieldDefinition" ADD COLUMN "requiredWhen" JSONB;
