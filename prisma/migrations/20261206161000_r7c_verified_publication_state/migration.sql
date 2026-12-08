-- Only verified readback may advance a recorded delivery with an uncertain outcome.
ALTER TABLE "CampaignPublication" DROP CONSTRAINT "CampaignPublication_valid_status";
ALTER TABLE "CampaignPublication"
 ADD CONSTRAINT "CampaignPublication_valid_status" CHECK (
  "status" IN ('PREPARED','AWAITING_AUTHORIZATION','SIMULATED','BLOCKED','OUTCOME_UNKNOWN','PUBLISHED_VERIFIED','CANCELLED')
 );

CREATE FUNCTION medsol_reject_verified_publication_insert() RETURNS trigger LANGUAGE plpgsql AS $state$
BEGIN
 IF NEW."status"='PUBLISHED_VERIFIED' THEN
  RAISE EXCEPTION 'Publication must be verified after dispatch' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$state$;
CREATE TRIGGER "CampaignPublication_verified_state_requires_transition"
 BEFORE INSERT ON "CampaignPublication" FOR EACH ROW EXECUTE FUNCTION medsol_reject_verified_publication_insert();

CREATE OR REPLACE FUNCTION r2f_d_guard_escrow_publication_state() RETURNS trigger AS $$
DECLARE escrow_expiry TIMESTAMP(3);
BEGIN
 IF NEW."status"='AWAITING_AUTHORIZATION' AND
    OLD."status" IS DISTINCT FROM NEW."status" THEN
  IF OLD."status"<>'PREPARED' OR NEW."version"<>OLD."version"+1
   OR NOT EXISTS(
    SELECT 1 FROM "PublicationAttempt" a
    WHERE a."organizationId"=OLD."organizationId"
     AND a."publicationId"=OLD."id"
     AND a."mode"='DISPATCH_RESERVATION'
     AND a."outcome"='AWAITING_AUTHORIZATION'
   ) THEN
   RAISE EXCEPTION 'Dispatch preauthorization requires one committed reservation'
    USING ERRCODE='23514';
  END IF;
 END IF;
 IF OLD."status"='AWAITING_AUTHORIZATION' THEN
  SELECT "reservationExpiresAt" INTO escrow_expiry
   FROM "PublicationAttempt"
   WHERE "organizationId"=OLD."organizationId"
    AND "publicationId"=OLD."id" AND "mode"='DISPATCH_RESERVATION';
  IF NEW."status"<>'BLOCKED' OR NEW."version"<>OLD."version"+1
    OR escrow_expiry IS NULL OR escrow_expiry>CURRENT_TIMESTAMP THEN
   RAISE EXCEPTION 'Preauthorization can only close as BLOCKED after expiry'
    USING ERRCODE='23514';
  END IF;
 END IF;
 IF NEW."status"='PUBLISHED_VERIFIED' AND OLD."status"<>'PUBLISHED_VERIFIED' THEN
  IF OLD."status"<>'OUTCOME_UNKNOWN' OR NEW."version"<>OLD."version"+1
   OR NOT EXISTS (
    SELECT 1 FROM "AuditEvent" receipt
    JOIN "AuditEvent" intent ON intent."organizationId"=receipt."organizationId"
     AND intent."objectType"=receipt."objectType" AND intent."objectId"=receipt."objectId"
     AND intent."action"='CAMPAIGN_PROVIDER_LIVE_DISPATCH_INTENT'
     AND intent."after"->>'providerRequestId'=receipt."after"->>'providerRequestId'
    JOIN "AuditEvent" outcome ON outcome."organizationId"=receipt."organizationId"
     AND outcome."objectType"=receipt."objectType" AND outcome."objectId"=receipt."objectId"
     AND outcome."action"='CAMPAIGN_PROVIDER_LIVE_DISPATCH_OUTCOME'
     AND outcome."after"->>'providerRequestId'=receipt."after"->>'providerRequestId'
    WHERE receipt."organizationId"=OLD."organizationId"
     AND receipt."objectType"='CampaignPublication' AND receipt."objectId"=OLD."id"
     AND receipt."action"='CAMPAIGN_PROVIDER_LIVE_READBACK_VERIFIED'
     AND receipt."after"->'remoteDeliveryVerified'='true'::jsonb
     AND intent."after"->>'expectedProviderAccountRef'=receipt."after"->>'observedAccountRef'
     AND length(coalesce(outcome."after"->>'remotePostRef',''))>0
     AND length(coalesce(receipt."after"->>'remotePostRef',''))>0
     AND (
      outcome."after"->>'remotePostRef'=receipt."after"->>'remotePostRef'
      OR right(receipt."after"->>'remotePostRef',1+length(outcome."after"->>'remotePostRef'))='_'||(outcome."after"->>'remotePostRef')
      OR right(outcome."after"->>'remotePostRef',1+length(receipt."after"->>'remotePostRef'))='_'||(receipt."after"->>'remotePostRef')
     )
   ) THEN
   RAISE EXCEPTION 'Verified publication requires matching provider readback'
    USING ERRCODE='23514';
  END IF;
  RETURN NEW;
 END IF;
 IF OLD."status" IN ('BLOCKED','CANCELLED','SIMULATED','OUTCOME_UNKNOWN','PUBLISHED_VERIFIED')
   AND NEW."status" IS DISTINCT FROM OLD."status" THEN
  RAISE EXCEPTION 'Terminal publication status cannot be reopened'
   USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END; $$ LANGUAGE plpgsql;
