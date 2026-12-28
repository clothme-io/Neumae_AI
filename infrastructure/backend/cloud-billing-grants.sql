-- Separate trusted rehearsal operator logins, not customer API or runtime workers.
-- Create the NOLOGIN groups and dedicated login memberships before applying.
GRANT USAGE ON SCHEMA public TO neumae_billing_meter,neumae_billing_reconciler;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_billing_record(uuid,uuid,uuid,uuid,integer) TO neumae_billing_meter;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_billing_reconcile(uuid,uuid,uuid,uuid,bigint) TO neumae_billing_reconciler;
-- Explicit tenant assignments in cloud_billing.operator_scopes require a migration/operator account.
