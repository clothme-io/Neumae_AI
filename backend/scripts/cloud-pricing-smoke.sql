\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.account_identities(id,issuer,subject,email,display_name) VALUES
('c1000000-0000-4000-8000-000000000001','https://fixture.invalid','pricing-owner','pricing-owner@fixture.invalid','Pricing Owner'),
('c1000000-0000-4000-8000-000000000002','https://fixture.invalid','pricing-dev','pricing-dev@fixture.invalid','Pricing Developer'),
('c1000000-0000-4000-8000-000000000003','https://fixture.invalid','pricing-other','pricing-other@fixture.invalid','Other Owner'),
('c1000000-0000-4000-8000-000000000004','https://fixture.invalid','pricing-viewer','pricing-viewer@fixture.invalid','Pricing Viewer');
INSERT INTO public.account_tenants(id,name,kind,created_by) VALUES
('c2000000-0000-4000-8000-000000000001','Pricing','organization','c1000000-0000-4000-8000-000000000001'),
('c2000000-0000-4000-8000-000000000002','Other','organization','c1000000-0000-4000-8000-000000000003');
INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
('c3000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','owner'),
('c3000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000002','developer'),
('c3000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000003','owner'),
('c3000000-0000-4000-8000-000000000004','c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000004','viewer');
INSERT INTO public.account_workspaces(id,tenant_id,name,product) VALUES
('c4000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','Pricing workspace','cloud'),
('c4000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001','Pricing second workspace','cloud'),
('c4000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000002','Other workspace','cloud');
INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
('c2000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001'),
('c2000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000002','c1000000-0000-4000-8000-000000000001'),
('c2000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000002'),
('c2000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000004'),
('c2000000-0000-4000-8000-000000000002','c4000000-0000-4000-8000-000000000003','c1000000-0000-4000-8000-000000000003');
SELECT set_config('pricing.fixture',jsonb_build_array(jsonb_build_object(
    'sku','fixture','region','tor1','resource_kind','cpu','vcpus','1','memory','1024','memory_unit','mb',
    'disk_gb','25','gpu_count','','gpu_model','','gpu_memory','','gpu_memory_unit','','currency','USD',
    'tax_basis','provider-unspecified','billing_unit','instance','hourly','0.05','monthly','30','availability','listed'))::text,true);
SELECT set_config('pricing.fixture',(current_setting('pricing.fixture')::jsonb ||
    jsonb_build_array((current_setting('pricing.fixture')::jsonb->0)||'{"sku":"precise","hourly":"0.000000000000000000000001"}'::jsonb))::text,true);
SET SESSION AUTHORIZATION neumae_catalog_importer;
SELECT set_config('pricing.snapshot',public.neumae_cloud_catalog_replace('digitalocean',current_setting('pricing.fixture')::jsonb)::text,true);
SELECT set_config('pricing.eur_snapshot',public.neumae_cloud_catalog_replace('hetzner',
    jsonb_build_array((current_setting('pricing.fixture')::jsonb->0)||'{"currency":"EUR","region":"fsn1","tax_basis":"net"}'::jsonb))::text,true);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_pricing_operator;
DO $$ BEGIN
    IF has_schema_privilege(current_user,'cloud_pricing','USAGE') OR
       has_function_privilege(current_user,'public.neumae_cloud_tenant_budget(uuid,uuid)','EXECUTE') OR
       has_function_privilege(current_user,'public.neumae_cloud_catalog_replace(text,jsonb)','EXECUTE') THEN
        RAISE EXCEPTION 'operator privilege overlap';
    END IF;
    -- Configuration with a version check; template defaults do not authorize template deployment.
    IF public.neumae_cloud_pricing_policy_update('kubernetes-backend',1,1000,3000,10000)->>'default_bps'<>'3000' THEN
        RAISE EXCEPTION 'template policy update failed';
    END IF;
    BEGIN
        PERFORM public.neumae_cloud_pricing_policy_update('cpu',1,999,1000,10000);
        RAISE EXCEPTION 'operator lowered mandatory floor';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SELECT set_config('pricing.selection',jsonb_build_object('provider','digitalocean','snapshot_id',current_setting('pricing.snapshot'),
 'sku','fixture','region','tor1','resource_kind','cpu','quantity','2','billing_basis','hourly','hours','100','markup_bps','')::text,true);
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant','c2000000-0000-4000-8000-000000000001',true),
       set_config('neumae.actor','c1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:='c2000000-0000-4000-8000-000000000001'; w uuid:='c4000000-0000-4000-8000-000000000001';
    w2 uuid:='c4000000-0000-4000-8000-000000000002'; p uuid; s uuid; p2 uuid; s2 uuid;
    j jsonb; est jsonb; quote_id uuid; q2 uuid; req uuid:=gen_random_uuid(); selection jsonb:=current_setting('pricing.selection')::jsonb;
BEGIN
    IF has_schema_privilege(current_user,'cloud_pricing','USAGE') OR
       has_function_privilege(current_user,'public.neumae_cloud_pricing_policy_update(text,bigint,integer,integer,integer)','EXECUTE') THEN
        RAISE EXCEPTION 'runtime can mutate pricing policy or directly access pricing tables';
    END IF;
    j:=public.neumae_cloud_project_create(t,w,gen_random_uuid(),'Pricing','empty',1500,'50');
    p:=(j->'project'->>'id')::uuid;
    j:=public.neumae_cloud_service_create(t,w,p,(j->'environments'->0->>'id')::uuid,gen_random_uuid(),'App','app','recommend','recommend',1400);
    s:=(j->>'id')::uuid;
    j:=public.neumae_cloud_project_create(t,w2,gen_random_uuid(),'Second','empty',4000,'80');
    p2:=(j->'project'->>'id')::uuid;
    j:=public.neumae_cloud_service_create(t,w2,p2,(j->'environments'->0->>'id')::uuid,gen_random_uuid(),'Second App','app','recommend','recommend',4000);
    s2:=(j->>'id')::uuid;
    PERFORM set_config('pricing.p',p::text,true); PERFORM set_config('pricing.s',s::text,true);
    PERFORM set_config('pricing.p2',p2::text,true); PERFORM set_config('pricing.s2',s2::text,true);

    -- Comparison is based on observed rates, not customer supplied values, and does not write a quote.
    est:=public.neumae_cloud_pricing_compare(t,w,p,s,jsonb_build_array(selection,selection||'{"markup_bps":"2000"}')) ;
    IF est->0->>'supplier_estimate'<>'10' OR est->0->>'markup_estimate'<>'1' OR est->0->>'subtotal'<>'11'
        OR est->0->>'hourly_subtotal'<>'0.11' OR est->0->>'monthly_rate_subtotal'<>'66' OR est->1->>'subtotal'<>'12'
        OR est->0->>'chargeable'<>'false' OR est->0->>'capacity_confirmed'<>'false'
        THEN RAISE EXCEPTION 'exact calculation or quote semantics incorrect: %',est; END IF;
    est:=public.neumae_cloud_pricing_compare(t,w,p,s,jsonb_build_array(selection||'{"sku":"precise","quantity":"1","hours":"1","markup_bps":"1234"}'));
    IF est->0->>'supplier_estimate'<>'0.000000000000000000000001'
        OR est->0->>'markup_estimate'<>'0.0000000000000000000000001234'
        OR est->0->>'subtotal'<>'0.0000000000000000000000011234' THEN
        RAISE EXCEPTION 'source precision lost: %',est; END IF;
    IF jsonb_array_length(public.neumae_cloud_quotes(t,w,p,s))<>0 THEN RAISE EXCEPTION 'comparison created quote'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_quote_create(t,w,p,s,gen_random_uuid(),selection||'{"markup_bps":"999"}');
        RAISE EXCEPTION 'markup below minimum accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_quote_create(t,w,p,s,gen_random_uuid(),selection||'{"supplier_estimate":"0"}');
        RAISE EXCEPTION 'client price accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    j:=public.neumae_cloud_quote_create(t,w,p,s,req,selection); quote_id:=(j->>'id')::uuid;
    PERFORM set_config('pricing.q',quote_id::text,true);
    IF public.neumae_cloud_quote_create(t,w,p,s,req,selection)->>'id'<>quote_id::text THEN RAISE EXCEPTION 'quote idempotency failed'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_quote_create(t,w,p,s,req,selection||'{"quantity":"1"}');
        RAISE EXCEPTION 'request mutation accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'quote idempotency conflict' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w,p,s,quote_id);
        RAISE EXCEPTION 'acceptance without tenant budget';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'planning budget exceeded or not configured' THEN RAISE; END IF; END;
    PERFORM public.neumae_cloud_tenant_budget_set(t,w,0,3000);
    j:=public.neumae_cloud_quote_accept(t,w,p,s,quote_id);
    IF j->>'state'<>'accepted' OR j->>'budget_status'<>'threshold-reached' OR j->>'budget_usd_minor'<>'1100' THEN
        RAISE EXCEPTION 'quote acceptance incorrect: %',j;
    END IF;
    IF public.neumae_cloud_quote_accept(t,w,p,s,quote_id)->>'id'<>quote_id::text THEN RAISE EXCEPTION 'accept retry failed'; END IF;
    -- Tenant-wide aggregate across two distinct workspaces prevents double allocation.
    j:=public.neumae_cloud_quote_create(t,w2,p2,s2,gen_random_uuid(),selection||'{"quantity":"4"}'); q2:=(j->>'id')::uuid;
    PERFORM set_config('pricing.q2',q2::text,true);
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w2,p2,s2,q2);
        RAISE EXCEPTION 'tenant aggregate budget exceeded';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'planning budget exceeded or not configured' THEN RAISE; END IF; END;
    PERFORM public.neumae_cloud_tenant_budget_set(t,w,1,5000);
    PERFORM public.neumae_cloud_quote_accept(t,w2,p2,s2,q2);
    IF public.neumae_cloud_tenant_budget(t,w)->>'accepted_estimate_usd_minor'<>'3300' THEN RAISE EXCEPTION 'tenant aggregate incorrect'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_tenant_budget_set(t,w,2,3200);
        RAISE EXCEPTION 'budget reduced below active estimates';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'budget below accepted estimates' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_project_update(t,w,p,1,'Pricing',1000,'50');
        RAISE EXCEPTION 'project cap reduced below active estimate';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'plan budget below accepted estimates' THEN RAISE; END IF; END;
    j:=public.neumae_cloud_quote_create(t,w,p,s,gen_random_uuid(),selection||'{"quantity":"1"}');
    PERFORM public.neumae_cloud_quote_accept(t,w,p,s,(j->>'id')::uuid);
    IF public.neumae_cloud_quote_accept(t,w,p,s,quote_id)->>'state'<>'superseded'
        OR public.neumae_cloud_tenant_budget(t,w)->>'accepted_estimate_usd_minor'<>'2750' THEN
        RAISE EXCEPTION 'supersession or idempotent old acceptance failed'; END IF;
    PERFORM public.neumae_cloud_quote_release(t,w,p,s,(j->>'id')::uuid);
    PERFORM public.neumae_cloud_quote_release(t,w,p,s,(j->>'id')::uuid);
    IF public.neumae_cloud_tenant_budget(t,w)->>'accepted_estimate_usd_minor'<>'2200' THEN RAISE EXCEPTION 'release accounting incorrect'; END IF;
    -- Native currency is displayed without fabricated USD FX; cannot accept EUR until FX policy exists.
    j:=public.neumae_cloud_quote_create(t,w,p,s,gen_random_uuid(),selection||jsonb_build_object('provider','hetzner',
        'region','fsn1','snapshot_id',current_setting('pricing.eur_snapshot')));
    IF j->'estimate'->>'currency'<>'EUR' OR j->>'budget_usd_minor'<>'' OR j->'estimate'->>'fx_status'<>'not-configured' THEN
        RAISE EXCEPTION 'foreign currency handling incorrect'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w,p,s,(j->>'id')::uuid);
        RAISE EXCEPTION 'non-USD planning approval without FX';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'expired or non-USD quote' THEN RAISE; END IF; END;
    j:=public.neumae_cloud_quote_create(t,w,p,s,gen_random_uuid(),selection);
    PERFORM set_config('pricing.stale_quote',j->>'id',true);
END $$;

-- Same tenant but no workspace membership: scope denied. Developer cannot authorize tenant budget or accept.
SELECT set_config('neumae.actor','c1000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE t uuid:='c2000000-0000-4000-8000-000000000001'; w uuid:='c4000000-0000-4000-8000-000000000001';
BEGIN
    BEGIN
        PERFORM public.neumae_cloud_tenant_budget_set(t,w,2,9000);
        RAISE EXCEPTION 'developer changes finance'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w,current_setting('pricing.p')::uuid,current_setting('pricing.s')::uuid,current_setting('pricing.stale_quote')::uuid);
        RAISE EXCEPTION 'developer accepts financial plan'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_quotes(t,'c4000000-0000-4000-8000-000000000002',current_setting('pricing.p2')::uuid,current_setting('pricing.s2')::uuid);
        RAISE EXCEPTION 'cross-workspace quote read'; EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
SELECT set_config('neumae.actor','c1000000-0000-4000-8000-000000000004',true);
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_cloud_quote_create('c2000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001',
            current_setting('pricing.p')::uuid,current_setting('pricing.s')::uuid,gen_random_uuid(),current_setting('pricing.selection')::jsonb);
        RAISE EXCEPTION 'viewer wrote quote'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('neumae.actor','c1000000-0000-4000-8000-000000000003',true),
       set_config('neumae.tenant','c2000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_cloud_quote('c2000000-0000-4000-8000-000000000002','c4000000-0000-4000-8000-000000000003',
            current_setting('pricing.p')::uuid,current_setting('pricing.s')::uuid,current_setting('pricing.q')::uuid);
        RAISE EXCEPTION 'cross-tenant quote read'; EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_pricing_operator;
SELECT public.neumae_cloud_pricing_policy_update('cpu',1,1000,1500,10000);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.actor','c1000000-0000-4000-8000-000000000001',true),
       set_config('neumae.tenant','c2000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:='c2000000-0000-4000-8000-000000000001'; w uuid:='c4000000-0000-4000-8000-000000000001';
BEGIN
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w,current_setting('pricing.p')::uuid,current_setting('pricing.s')::uuid,current_setting('pricing.stale_quote')::uuid);
        RAISE EXCEPTION 'changed policy accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'quote source or plan version changed' THEN RAISE; END IF; END;
END $$;
-- Expired draft and replaced provider snapshot are rejected independently.
DO $$ DECLARE t uuid:='c2000000-0000-4000-8000-000000000001'; w uuid:='c4000000-0000-4000-8000-000000000001'; j jsonb;
BEGIN
    j:=public.neumae_cloud_quote_create(t,w,current_setting('pricing.p')::uuid,current_setting('pricing.s')::uuid,
        gen_random_uuid(),current_setting('pricing.selection')::jsonb);
    PERFORM set_config('pricing.expired',j->>'id',true);
    j:=public.neumae_cloud_quote_create(t,w,current_setting('pricing.p')::uuid,current_setting('pricing.s')::uuid,
        gen_random_uuid(),current_setting('pricing.selection')::jsonb);
    PERFORM set_config('pricing.changed_snapshot',j->>'id',true);
END $$;
RESET SESSION AUTHORIZATION;
UPDATE cloud_pricing.quotes SET created_at=clock_timestamp()-interval '20 minutes',expires_at=clock_timestamp()-interval '1 minute'
    WHERE id=current_setting('pricing.expired')::uuid;
SET SESSION AUTHORIZATION neumae_catalog_importer;
SELECT public.neumae_cloud_catalog_replace('digitalocean',current_setting('pricing.fixture')::jsonb);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
DO $$ DECLARE t uuid:='c2000000-0000-4000-8000-000000000001'; w uuid:='c4000000-0000-4000-8000-000000000001';
    p uuid:=current_setting('pricing.p')::uuid; s uuid:=current_setting('pricing.s')::uuid;
BEGIN
    IF public.neumae_cloud_quote(t,w,p,s,current_setting('pricing.expired')::uuid)->>'state'<>'expired' THEN RAISE EXCEPTION 'expiry state missing'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w,p,s,current_setting('pricing.expired')::uuid);
        RAISE EXCEPTION 'expired accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'expired or non-USD quote' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_quote_accept(t,w,p,s,current_setting('pricing.changed_snapshot')::uuid);
        RAISE EXCEPTION 'old snapshot accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'quote source or plan version changed' THEN RAISE; END IF; END;
END $$;
RESET SESSION AUTHORIZATION;
ROLLBACK;
