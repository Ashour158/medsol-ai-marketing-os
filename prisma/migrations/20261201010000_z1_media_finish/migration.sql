-- Close-out Z1: a render job can target one language version of the storyboard (null = main language).
ALTER TABLE "MotionRenderJob" ADD COLUMN "locale" TEXT;
ALTER TABLE "MotionRenderJob" ADD CONSTRAINT "MotionRenderJob_locale_shape" CHECK ("locale" IS NULL OR "locale" ~ '^[a-z]{2}(-[A-Z]{2})?$');
