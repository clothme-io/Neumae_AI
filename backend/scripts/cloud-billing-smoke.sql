\set ON_ERROR_STOP on
BEGIN;
-- Reuse the single real broker-validated non-chargeable fixture from the previous test.
SELECT set_config('billing.t','e2000000-0000-4000-8000-000000000001',true),
       set_config('billing.w','e4000000-0000-4000-8000-000000000001',true),
       set_config('billing.period',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM'),true);
SELECT set_config('billing.d',id::text,true),set_config('billing.p',project_id::text,true),
       set_config('billing.s',service_id::text,true),set_config('billing.q',quote_id::text,true)
    FROM cloud_deployments.jobs WHERE tenant_id=current_setting('billing.t')::uuid AND state='validated';
INSERT INTO cloud_billing.operator_scopes(tenant_id,login_name,purpose) VALUES
    (current_setting('billing.t')::uuid,'billing_meter_fixture','meter'),
    (current_setting('billing.t')::uuid,'billing_reconcile_fixture','reconcile');
-- Verify exact ceiling for extremely small rates and aggregate rounding.
DO $$ BEGIN
    IF cloud_billing.minor(0.000000000000000000000001)<>1 OR cloud_billing.minor(36)<>1
        OR cloud_billing.minor(36.000000000000000000000001)<>2 OR cloud_billing.minor(0)<>0
        THEN RAISE EXCEPTION 'exact cent rounding failed'; END IF;
END $$;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant',current_setting('billing.t'),true),
       set_config('neumae.actor','e1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:=current_setting('billing.t')::uuid; w uuid:=current_setting('billing.w')::uuid;
    d uuid:=current_setting('billing.d')::uuid; k uuid:=gen_random_uuid(); r uuid; j jsonb;
BEGIN
    IF has_schema_privilege(current_user,'cloud_billing','USAGE')
        OR has_function_privilege(current_user,'public.neumae_cloud_billing_record(uuid,uuid,uuid,uuid,integer)','EXECUTE')
        OR has_function_privilege(current_user,'public.neumae_cloud_billing_reconcile(uuid,uuid,uuid,uuid,bigint)','EXECUTE')
        THEN RAISE EXCEPTION 'API can write trusted financial events'; END IF;
    j:=public.neumae_cloud_billing_reserve(t,w,k,d); r:=(j->>'id')::uuid;
    IF j->>'state'<>'open' OR j->>'reserved_usd_minor'<>'550' OR j->>'markup_bps'<>'1000'
        OR j->>'used_usd_minor'<>'0' OR j->>'chargeable'<>'false' OR j->>'spending_enabled'<>'false'
        THEN RAISE EXCEPTION 'incorrect initial reservation: %',j; END IF;
    IF public.neumae_cloud_billing_reserve(t,w,k,d)->>'id'<>r::text THEN RAISE EXCEPTION 'duplicate reserve'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_billing_reserve(t,w,k,gen_random_uuid());
        RAISE EXCEPTION 'reserve idempotency bypass';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'billing request idempotency conflict' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_billing_reserve(t,w,gen_random_uuid(),d);
        RAISE EXCEPTION 'same deployment reserved twice';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'rehearsal billing quota exceeded' THEN RAISE; END IF; END;
    PERFORM set_config('billing.r',r::text,true);
    j:=public.neumae_cloud_billing_period(t,'e4000000-0000-4000-8000-000000000002',current_setting('billing.period'));
    IF jsonb_array_length(j->'reservations')<>0 OR j->>'workspace_committed_usd_minor'<>'0' OR j->>'tenant_committed_usd_minor'<>'550'
        THEN RAISE EXCEPTION 'workspace rows leaked or tenant aggregate incorrect: %',j; END IF;
    BEGIN
        PERFORM public.neumae_cloud_billing_receipts(t,'e4000000-0000-4000-8000-000000000002',r);
        RAISE EXCEPTION 'cross-workspace detail leaked';
    EXCEPTION WHEN no_data_found THEN NULL; END;
    PERFORM set_config('neumae.actor','e1000000-0000-4000-8000-000000000002',true);
    BEGIN
        PERFORM public.neumae_cloud_billing_period(t,w,current_setting('billing.period'));
        RAISE EXCEPTION 'non-financial member read accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    PERFORM set_config('neumae.actor','e1000000-0000-4000-8000-000000000003',true);
    PERFORM set_config('neumae.tenant','e2000000-0000-4000-8000-000000000002',true);
    BEGIN
        PERFORM public.neumae_cloud_billing_receipts('e2000000-0000-4000-8000-000000000002','e4000000-0000-4000-8000-000000000003',r);
        RAISE EXCEPTION 'cross-tenant detail leaked';
    EXCEPTION WHEN no_data_found THEN NULL; END;
    j:=public.neumae_cloud_billing_period('e2000000-0000-4000-8000-000000000002','e4000000-0000-4000-8000-000000000003',current_setting('billing.period'));
    IF jsonb_array_length(j->'reservations')<>0 OR j->>'tenant_committed_usd_minor'<>'0' THEN RAISE EXCEPTION 'cross-tenant total leaked'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION billing_meter_fixture;
DO $$ DECLARE t uuid:=current_setting('billing.t')::uuid; w uuid:=current_setting('billing.w')::uuid;
    r uuid:=current_setting('billing.r')::uuid; e uuid:=gen_random_uuid(); j jsonb;
BEGIN
    IF has_schema_privilege(current_user,'cloud_billing','USAGE')
        OR has_function_privilege(current_user,'public.neumae_cloud_billing_reconcile(uuid,uuid,uuid,uuid,bigint)','EXECUTE')
        OR has_function_privilege(current_user,'public.neumae_cloud_billing_reserve(uuid,uuid,uuid,uuid)','EXECUTE')
        THEN RAISE EXCEPTION 'meter role overlaps'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_billing_record('e2000000-0000-4000-8000-000000000002',w,r,e,1);
        RAISE EXCEPTION 'meter escaped tenant scope';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    j:=public.neumae_cloud_billing_record(t,w,r,e,1);
    IF j->>'delta_seconds'<>'1' OR j->>'chargeable'<>'false'
        OR public.neumae_cloud_billing_record(t,w,r,e,1)->>'id'<>j->>'id' THEN RAISE EXCEPTION 'meter retry incorrect'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_billing_record(t,w,r,e,2);
        RAISE EXCEPTION 'meter mutation accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'meter event idempotency conflict' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_billing_record(t,w,r,gen_random_uuid(),1);
        RAISE EXCEPTION 'duplicate time accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'rehearsal meter limit or sequence rejected' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_billing_record(t,w,r,gen_random_uuid(),360001);
        RAISE EXCEPTION 'over-budget observation accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'rehearsal meter limit or sequence rejected' THEN RAISE; END IF; END;
    j:=public.neumae_cloud_billing_record(t,w,r,gen_random_uuid(),360000);
    IF j->>'delta_seconds'<>'359999' THEN RAISE EXCEPTION 'incorrect meter delta'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant',current_setting('billing.t'),true),
       set_config('neumae.actor','e1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:=current_setting('billing.t')::uuid; w uuid:=current_setting('billing.w')::uuid;
    r uuid:=current_setting('billing.r')::uuid; j jsonb;
BEGIN
    j:=public.neumae_cloud_billing_period(t,w,current_setting('billing.period'));
    IF j->>'supplier_usd'<>'5' OR j->>'markup_usd'<>'0.5' OR j->>'subtotal_usd'<>'5.5' OR j->>'preview_total_usd_minor'<>'550'
        OR j->>'tenant_committed_usd_minor'<>'550' OR j->>'open_reservations'<>'1' OR j->>'invoice_state'<>'preview-only'
        THEN RAISE EXCEPTION 'aggregate rounding or commitment incorrect: %',j; END IF;
    j:=public.neumae_cloud_billing_close(t,w,r);
    IF j->>'state'<>'closed' OR j->>'used_usd_minor'<>'550' OR j->>'committed_usd_minor'<>'550'
        OR public.neumae_cloud_billing_close(t,w,r)->>'closed_at'<>j->>'closed_at' THEN RAISE EXCEPTION 'close invalid: %',j; END IF;
    IF jsonb_array_length(public.neumae_cloud_billing_receipts(t,w,r)->'receipts')<>2 THEN RAISE EXCEPTION 'duplicate receipts'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_billing_period(t,w,'2026-00');
        RAISE EXCEPTION 'invalid period accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION billing_reconcile_fixture;
DO $$ DECLARE t uuid:=current_setting('billing.t')::uuid; w uuid:=current_setting('billing.w')::uuid;
    r uuid:=current_setting('billing.r')::uuid; e uuid:=gen_random_uuid(); j jsonb;
BEGIN
    IF has_function_privilege(current_user,'public.neumae_cloud_billing_record(uuid,uuid,uuid,uuid,integer)','EXECUTE')
        OR has_schema_privilege(current_user,'cloud_billing','USAGE') THEN RAISE EXCEPTION 'reconciler role overlap'; END IF;
    j:=public.neumae_cloud_billing_reconcile(t,w,r,e,499);
    IF j->>'state'<>'discrepancy' OR j->>'expected_supplier_usd_minor'<>'500'
        OR public.neumae_cloud_billing_reconcile(t,w,r,e,499)<>j THEN RAISE EXCEPTION 'reconciliation failed: %',j; END IF;
    BEGIN
        PERFORM public.neumae_cloud_billing_reconcile(t,w,r,e,500);
        RAISE EXCEPTION 'edited statement accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'reconciliation is immutable' THEN RAISE; END IF; END;
END $$;
RESET SESSION AUTHORIZATION;
-- Repeated validated rehearsals exercise aggregate caps, not just per-job limits.
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('billing.next_d',(public.neumae_cloud_deployment_create(
    current_setting('billing.t')::uuid,current_setting('billing.w')::uuid,current_setting('billing.p')::uuid,
    current_setting('billing.s')::uuid,gen_random_uuid(),current_setting('billing.q')::uuid,'rehearsal',NULL)->>'id'),true);
RESET SESSION AUTHORIZATION;
SELECT set_config('billing.next_event',id::text,true) FROM cloud_deployments.outbox WHERE deployment_id=current_setting('billing.next_d')::uuid;
SET SESSION AUTHORIZATION neumae_dep_worker_a;
DO $$ DECLARE d uuid:=current_setting('billing.next_d')::uuid; j jsonb;
BEGIN
    j:=public.neumae_deployment_claim(current_setting('billing.next_event')::uuid,d);
    IF j->>'disposition'<>'claimed' THEN RAISE EXCEPTION 'subsequent claim failed: %',j; END IF;
    IF public.neumae_deployment_complete(d,(j->>'fence')::uuid,'validated')<>'done' THEN RAISE EXCEPTION 'completion failed'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('billing.next_r',(public.neumae_cloud_billing_reserve(
    current_setting('billing.t')::uuid,current_setting('billing.w')::uuid,gen_random_uuid(),current_setting('billing.next_d')::uuid)->>'id'),true);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION billing_meter_fixture;
SELECT public.neumae_cloud_billing_record(current_setting('billing.t')::uuid,current_setting('billing.w')::uuid,
    current_setting('billing.next_r')::uuid,gen_random_uuid(),360000);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT public.neumae_cloud_billing_close(current_setting('billing.t')::uuid,current_setting('billing.w')::uuid,current_setting('billing.next_r')::uuid);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('billing.next_d',(public.neumae_cloud_deployment_create(
    current_setting('billing.t')::uuid,current_setting('billing.w')::uuid,current_setting('billing.p')::uuid,
    current_setting('billing.s')::uuid,gen_random_uuid(),current_setting('billing.q')::uuid,'rehearsal',NULL)->>'id'),true);
RESET SESSION AUTHORIZATION;
SELECT set_config('billing.next_event',id::text,true) FROM cloud_deployments.outbox WHERE deployment_id=current_setting('billing.next_d')::uuid;
SET SESSION AUTHORIZATION neumae_dep_worker_a;
DO $$ DECLARE d uuid:=current_setting('billing.next_d')::uuid; j jsonb;
BEGIN
    j:=public.neumae_deployment_claim(current_setting('billing.next_event')::uuid,d);
    IF j->>'disposition'<>'claimed' THEN RAISE EXCEPTION 'subsequent claim failed: %',j; END IF;
    IF public.neumae_deployment_complete(d,(j->>'fence')::uuid,'validated')<>'done' THEN RAISE EXCEPTION 'completion failed'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_cloud_billing_reserve(current_setting('billing.t')::uuid,current_setting('billing.w')::uuid,
            gen_random_uuid(),current_setting('billing.next_d')::uuid);
        RAISE EXCEPTION 'aggregate service cap bypass';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'rehearsal spending limit exceeded or not configured' THEN RAISE; END IF; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
DO $$ DECLARE t uuid:=current_setting('billing.t')::uuid; w uuid:=current_setting('billing.w')::uuid;
    p uuid:=current_setting('billing.p')::uuid; s uuid:=current_setting('billing.s')::uuid; q uuid:=current_setting('billing.q')::uuid;
    j jsonb;
BEGIN
    j:=public.neumae_cloud_billing_period(t,w,current_setting('billing.period'));
    IF j->>'preview_total_usd_minor'<>'1100' OR j->>'discrepancies'<>'1' OR j->>'unreported_closed'<>'1'
        OR j->>'tenant_committed_usd_minor'<>'1100' OR j->>'chargeable'<>'false'
        THEN RAISE EXCEPTION 'period reconciliation or totals incorrect: %',j; END IF;
    -- Release the planning estimate; ledger commitments must still prevent reducing the limits.
    PERFORM public.neumae_cloud_quote_release(t,w,p,s,q);
    BEGIN
        PERFORM public.neumae_cloud_tenant_budget_set(t,w,1,1099);
        RAISE EXCEPTION 'tenant cap reduced below ledger';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'cap below rehearsal commitments' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_service_update(t,w,p,s,1,'App','recommend','recommend',1099);
        RAISE EXCEPTION 'service cap reduced below ledger';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'cap below rehearsal commitments' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_project_update(t,w,p,1,'Rehearsal fixture',1099,'50');
        RAISE EXCEPTION 'project cap reduced below ledger';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'cap below rehearsal commitments' THEN RAISE; END IF; END;
END $$;
RESET SESSION AUTHORIZATION;
ROLLBACK;
