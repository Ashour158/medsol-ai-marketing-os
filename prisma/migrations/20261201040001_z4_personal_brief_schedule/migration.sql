-- Close-out Z4: one optional UTC schedule per personal inbox preference.
ALTER TABLE "NotificationPreference" ADD COLUMN "briefHourUtc" INTEGER;
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_briefHourUtc_bounds"
  CHECK ("briefHourUtc" BETWEEN 0 AND 23);
