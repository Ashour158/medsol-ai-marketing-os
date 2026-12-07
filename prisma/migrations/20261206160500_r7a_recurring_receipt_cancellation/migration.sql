-- Recurring series can close under the runtime role. Other command receipts stay append-only.
CREATE POLICY "CommandReceipt_cancel_recurring_series" ON "CommandReceipt"
 FOR UPDATE USING (
  "organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')
  AND "commandType"='DAG_RECURRING_SERIES' AND "status"='ACTIVE'
 ) WITH CHECK (
  "organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')
  AND "commandType"='DAG_RECURRING_SERIES' AND "status"='CANCELLED'
 );

CREATE FUNCTION medsol_recurring_receipt_cancellation_only() RETURNS trigger LANGUAGE plpgsql AS $receipt$
BEGIN
 IF (OLD."commandType"='DAG_RECURRING_SERIES' OR NEW."commandType"='DAG_RECURRING_SERIES') AND (
  OLD."status"<>'ACTIVE' OR NEW."status"<>'CANCELLED'
  OR (to_jsonb(OLD)-'status'-'updatedAt') IS DISTINCT FROM (to_jsonb(NEW)-'status'-'updatedAt')
 ) THEN
  RAISE EXCEPTION 'Recurring receipt changes are limited to cancellation' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$receipt$;

CREATE TRIGGER "CommandReceipt_recurring_cancellation_only" BEFORE UPDATE ON "CommandReceipt"
 FOR EACH ROW EXECUTE FUNCTION medsol_recurring_receipt_cancellation_only();
