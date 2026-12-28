\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.account_identities(id,issuer,subject,email,display_name) VALUES
('e1000000-0000-4000-8000-000000000001','https://fixture.invalid','deployment-owner','deployment-owner@fixture.invalid','Pricing Owner'),
('e1000000-0000-4000-8000-000000000002','https://fixture.invalid','deployment-dev','deployment-dev@fixture.invalid','Pricing Developer'),
('e1000000-0000-4000-8000-000000000003','https://fixture.invalid','deployment-other','deployment-other@fixture.invalid','Other Owner'),
('e1000000-0000-4000-8000-000000000004','https://fixture.invalid','deployment-viewer','deployment-viewer@fixture.invalid','Pricing Viewer');
INSERT INTO public.account_tenants(id,name,kind,created_by) VALUES
('e2000000-0000-4000-8000-000000000001','Pricing','organization','e1000000-0000-4000-8000-000000000001'),
('e2000000-0000-4000-8000-000000000002','Other','organization','e1000000-0000-4000-8000-000000000003');
INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
('e3000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','owner'),
('e3000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000002','developer'),
('e3000000-0000-4000-8000-000000000003','e2000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000003','owner'),
('e3000000-0000-4000-8000-000000000004','e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000004','viewer');
INSERT INTO public.account_workspaces(id,tenant_id,name,product) VALUES
('e4000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','Pricing workspace','cloud'),
('e4000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001','Pricing second workspace','cloud'),
('e4000000-0000-4000-8000-000000000003','e2000000-0000-4000-8000-000000000002','Other workspace','cloud');
INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
('e2000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001'),
('e2000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000001'),
('e2000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000002'),
('e2000000-0000-4000-8000-000000000001','e4000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000004'),
('e2000000-0000-4000-8000-000000000002','e4000000-0000-4000-8000-000000000003','e1000000-0000-4000-8000-000000000003');
SELECT set_config('deployment.fixture',jsonb_build_array(jsonb_build_object(
    'sku','fixture','region','tor1','resource_kind','cpu','vcpus','1','memory','1024','memory_unit','mb',
    'disk_gb','25','gpu_count','','gpu_model','','gpu_memory','','gpu_memory_unit','','currency','USD',
    'tax_basis','provider-unspecified','billing_unit','instance','hourly','0.05','monthly','30','availability','listed'))::text,true);
SET SESSION AUTHORIZATION neumae_catalog_importer;
SELECT set_config('deployment.snapshot',public.neumae_cloud_catalog_replace('digitalocean',current_setting('deployment.fixture')::jsonb)::text,true);
RESET SESSION AUTHORIZATION;
SELECT set_config('deployment.selection',jsonb_build_object('provider','digitalocean','snapshot_id',current_setting('deployment.snapshot'),
 'sku','fixture','region','tor1','resource_kind','cpu','quantity','1','billing_basis','hourly','hours','100','markup_bps','')::text,true);
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant','e2000000-0000-4000-8000-000000000001',true),
       set_config('neumae.actor','e1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:='e2000000-0000-4000-8000-000000000001'; w uuid:='e4000000-0000-4000-8000-000000000001';
    p uuid; s uuid; q uuid; slot uuid; d uuid; req uuid:=gen_random_uuid(); j jsonb;
BEGIN
    IF has_function_privilege(current_user,'public.neumae_deployment_claim(uuid,uuid)','EXECUTE') OR
       has_schema_privilege(current_user,'cloud_deployments','USAGE') THEN RAISE EXCEPTION 'runtime privilege overlap'; END IF;
    j:=public.neumae_cloud_project_create(t,w,gen_random_uuid(),'Rehearsal fixture','empty',1500,'50');
    p:=(j->'project'->>'id')::uuid;
    j:=public.neumae_cloud_service_create(t,w,p,(j->'environments'->0->>'id')::uuid,gen_random_uuid(),'App','app','recommend','recommend',1400);
    s:=(j->>'id')::uuid;
    PERFORM public.neumae_cloud_tenant_budget_set(t,w,0,3000);
    q:=(public.neumae_cloud_quote_create(t,w,p,s,gen_random_uuid(),current_setting('deployment.selection')::jsonb)->>'id')::uuid;
    BEGIN
        PERFORM public.neumae_cloud_deployment_create(t,w,p,s,gen_random_uuid(),q,'rehearsal',NULL);
        RAISE EXCEPTION 'draft bypass accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'deployment planning gate rejected' THEN RAISE; END IF; END;
    PERFORM public.neumae_cloud_quote_accept(t,w,p,s,q);
    BEGIN
        PERFORM public.neumae_cloud_deployment_create(t,w,p,s,gen_random_uuid(),q,'live',NULL);
        RAISE EXCEPTION 'live accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    j:=public.neumae_cloud_credential_slot_create(t,w,gen_random_uuid(),'digitalocean');
    slot:=(j->>'id')::uuid;
    IF j->>'secret_configured'<>'false' THEN RAISE EXCEPTION 'slot unexpectedly configured'; END IF;
    j:=public.neumae_cloud_deployment_create(t,w,p,s,req,q,'rehearsal',slot);
    d:=(j->>'id')::uuid;
    IF j->>'state'<>'queued' OR j->>'chargeable'<>'false' OR j->>'resources_created'<>'false'
        OR j->>'provisioning_enabled'<>'false' THEN RAISE EXCEPTION 'unsafe admission: %',j; END IF;
    IF public.neumae_cloud_deployment_create(t,w,p,s,req,q,'rehearsal',slot)->>'id'<>d::text THEN RAISE EXCEPTION 'idempotency failed'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_deployment_create(t,w,p,s,req,q,'rehearsal',NULL);
        RAISE EXCEPTION 'request mutation accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'deployment idempotency conflict' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_deployment_create(t,w,p,s,gen_random_uuid(),q,'rehearsal',slot);
        RAISE EXCEPTION 'active quota bypass';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'deployment planning quota exceeded' THEN RAISE; END IF; END;
    PERFORM set_config('deployment.p',p::text,true); PERFORM set_config('deployment.s',s::text,true);
    PERFORM set_config('deployment.q',q::text,true); PERFORM set_config('deployment.slot',slot::text,true);
    PERFORM set_config('deployment.d',d::text,true);
END $$;
RESET SESSION AUTHORIZATION;
\if :broker_fixture
COMMIT;
\else
SET SESSION AUTHORIZATION neumae_app;
DO $$ DECLARE t uuid:='e2000000-0000-4000-8000-000000000001'; w uuid:='e4000000-0000-4000-8000-000000000001';
    p uuid:=current_setting('deployment.p')::uuid; s uuid:=current_setting('deployment.s')::uuid;
    d uuid:=current_setting('deployment.d')::uuid; q uuid:=current_setting('deployment.q')::uuid;
BEGIN
    PERFORM set_config('neumae.actor','e1000000-0000-4000-8000-000000000004',true);
    IF public.neumae_cloud_deployment(t,w,p,s,d)->>'state'<>'queued' THEN RAISE EXCEPTION 'viewer read failed'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_deployment_create(t,w,p,s,gen_random_uuid(),q,'rehearsal',NULL);
        RAISE EXCEPTION 'viewer write accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    PERFORM set_config('neumae.actor','e1000000-0000-4000-8000-000000000002',true);
    BEGIN
        PERFORM public.neumae_cloud_credential_slot_create(t,w,gen_random_uuid(),'hetzner');
        RAISE EXCEPTION 'developer registered credential slot';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    PERFORM set_config('neumae.actor','e1000000-0000-4000-8000-000000000003',true);
    PERFORM set_config('neumae.tenant','e2000000-0000-4000-8000-000000000002',true);
    BEGIN
        PERFORM public.neumae_cloud_deployment('e2000000-0000-4000-8000-000000000002','e4000000-0000-4000-8000-000000000003',p,s,d);
        RAISE EXCEPTION 'cross-tenant read accepted';
    EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_dep_dispatch_fixture;
DO $$ DECLARE a record;
BEGIN
    IF has_function_privilege(current_user,'public.neumae_deployment_claim(uuid,uuid)','EXECUTE') OR
       has_schema_privilege(current_user,'cloud_deployments','USAGE') THEN RAISE EXCEPTION 'publisher privilege overlap'; END IF;
    SELECT * INTO a FROM public.neumae_deployment_outbox_take();
    IF a.deployment_id::text<>current_setting('deployment.d') OR a.event_id IS NULL THEN RAISE EXCEPTION 'outbox missing'; END IF;
    IF public.neumae_deployment_outbox_ack(a.event_id,gen_random_uuid()) THEN RAISE EXCEPTION 'wrong outbox fence'; END IF;
    IF NOT public.neumae_deployment_outbox_ack(a.event_id,a.fence) THEN RAISE EXCEPTION 'ack failed'; END IF;
    IF EXISTS(SELECT 1 FROM public.neumae_deployment_outbox_take()) THEN RAISE EXCEPTION 'duplicate dispatch'; END IF;
    PERFORM set_config('deployment.event',a.event_id::text,true);
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_dep_worker_a;
DO $$ DECLARE d uuid:=current_setting('deployment.d')::uuid; e uuid:=current_setting('deployment.event')::uuid; j jsonb;
BEGIN
    IF has_function_privilege(current_user,'public.neumae_deployment_outbox_take()','EXECUTE') OR
       has_schema_privilege(current_user,'cloud_deployments','USAGE') THEN RAISE EXCEPTION 'worker privilege overlap'; END IF;
    IF public.neumae_deployment_claim(gen_random_uuid(),d)->>'disposition'<>'invalid' THEN RAISE EXCEPTION 'invalid message accepted'; END IF;
    j:=public.neumae_deployment_claim(e,d);
    IF j->>'disposition'<>'claimed' OR j->>'provider'<>'digitalocean' THEN RAISE EXCEPTION 'claim failed: %',j; END IF;
    PERFORM set_config('deployment.fence',j->>'fence',true);
    IF public.neumae_deployment_claim(e,d)->>'disposition'<>'busy' THEN RAISE EXCEPTION 'duplicate claim'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_dep_worker_b;
DO $$ BEGIN
    IF public.neumae_deployment_complete(current_setting('deployment.d')::uuid,current_setting('deployment.fence')::uuid,'validated')<>'stale'
        THEN RAISE EXCEPTION 'worker impersonation accepted'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
-- Force a lease expiration only in this disposable transaction.
UPDATE cloud_deployments.jobs SET lease_until=clock_timestamp()-interval '1 second' WHERE id=current_setting('deployment.d')::uuid;
SET SESSION AUTHORIZATION neumae_dep_worker_b;
DO $$ DECLARE j jsonb;
BEGIN
    j:=public.neumae_deployment_claim(current_setting('deployment.event')::uuid,current_setting('deployment.d')::uuid);
    IF j->>'disposition'<>'claimed' OR j->>'fence'=current_setting('deployment.fence') THEN RAISE EXCEPTION 'lease recovery failed'; END IF;
    PERFORM set_config('deployment.fence_b',j->>'fence',true);
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_dep_worker_a;
DO $$ BEGIN
    IF public.neumae_deployment_complete(current_setting('deployment.d')::uuid,current_setting('deployment.fence')::uuid,'validated')<>'stale'
        THEN RAISE EXCEPTION 'expired worker completion accepted'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_dep_worker_b;
DO $$ BEGIN
    IF public.neumae_deployment_complete(current_setting('deployment.d')::uuid,current_setting('deployment.fence_b')::uuid,'validated')<>'done'
        THEN RAISE EXCEPTION 'valid completion failed'; END IF;
    IF public.neumae_deployment_claim(current_setting('deployment.event')::uuid,current_setting('deployment.d')::uuid)->>'disposition'<>'done'
        THEN RAISE EXCEPTION 'terminal redelivery failed'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant','e2000000-0000-4000-8000-000000000001',true),
       set_config('neumae.actor','e1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:='e2000000-0000-4000-8000-000000000001'; w uuid:='e4000000-0000-4000-8000-000000000001';
    p uuid:=current_setting('deployment.p')::uuid; s uuid:=current_setting('deployment.s')::uuid; d uuid:=current_setting('deployment.d')::uuid;
    q uuid:=current_setting('deployment.q')::uuid; slot uuid:=current_setting('deployment.slot')::uuid; j jsonb;
BEGIN
    j:=public.neumae_cloud_deployment(t,w,p,s,d);
    IF j->>'state'<>'validated' OR j->>'attempts'<>'2' OR j->>'resources_created'<>'false'
        OR jsonb_array_length(public.neumae_cloud_deployment_events(t,w,p,s,d))<>4 THEN RAISE EXCEPTION 'invalid terminal result: %',j; END IF;
    d:=(public.neumae_cloud_deployment_create(t,w,p,s,gen_random_uuid(),q,'rehearsal',slot)->>'id')::uuid;
    IF public.neumae_cloud_deployment_cancel(t,w,p,s,d)->>'state'<>'cancelled' THEN RAISE EXCEPTION 'cancel failed'; END IF;
    d:=(public.neumae_cloud_deployment_create(t,w,p,s,gen_random_uuid(),q,'rehearsal',slot)->>'id')::uuid;
    PERFORM public.neumae_cloud_credential_slot_revoke(t,w,slot);
    PERFORM set_config('deployment.revoked_d',d::text,true);
END $$;
RESET SESSION AUTHORIZATION;
SELECT set_config('deployment.revoked_e',(SELECT id::text FROM cloud_deployments.outbox WHERE deployment_id=current_setting('deployment.revoked_d')::uuid),true);
SET SESSION AUTHORIZATION neumae_dep_worker_a;
DO $$ BEGIN
    IF public.neumae_deployment_claim(current_setting('deployment.revoked_e')::uuid,current_setting('deployment.revoked_d')::uuid)->>'disposition'<>'done'
        THEN RAISE EXCEPTION 'revoked credential admitted'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
DO $$ BEGIN
    IF NOT EXISTS(SELECT 1 FROM cloud_deployments.jobs j JOIN cloud_deployments.events e ON e.deployment_id=j.id
        WHERE j.id=current_setting('deployment.revoked_d')::uuid AND j.state='blocked' AND e.code='credential-revoked')
        THEN RAISE EXCEPTION 'revocation not recorded'; END IF;
END $$;
ROLLBACK;
\endif
