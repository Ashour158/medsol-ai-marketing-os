-- E31 fix: signed provider delivery feedback (bounce / complaint / unsubscribe) is evidence from a
-- provider webhook, not internally generated synthetic consent evidence. Allow that provenance
-- explicitly instead of disguising it as 'internal:synthetic-consent/'. Both shapes stay hash-only
-- (no address, no provider body). The ledger stays append-only; RLS is unchanged.
ALTER TABLE "MarketingSyntheticConsent" DROP CONSTRAINT "MarketingSyntheticConsent_ref";
ALTER TABLE "MarketingSyntheticConsent" ADD CONSTRAINT "MarketingSyntheticConsent_ref" CHECK
 ("evidenceRef" ~ '^internal:synthetic-consent/[a-f0-9]{64}$'
  OR ("evidenceRef" ~ '^provider-webhook/[a-f0-9]{64}$'
      AND "recordedBy"='system:email-webhook'
      AND "action" IN ('SIMULATED_HARD_BOUNCE','SIMULATED_COMPLAINT','SIMULATED_WITHDRAWAL')));
