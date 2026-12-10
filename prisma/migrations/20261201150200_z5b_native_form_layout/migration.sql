ALTER TABLE "MarketingFieldDefinition"
  ADD COLUMN "sectionLabel" TEXT NOT NULL DEFAULT 'Additional details',
  ADD COLUMN "position" INTEGER NOT NULL DEFAULT 100;
