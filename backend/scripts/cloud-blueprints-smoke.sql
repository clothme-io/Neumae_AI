\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.account_identities(id,issuer,subject,email,display_name) VALUES
('d1000000-0000-4000-8000-000000000001','https://fixture.invalid','blueprint-owner','blueprint-owner@fixture.invalid','Pricing Owner'),
('d1000000-0000-4000-8000-000000000002','https://fixture.invalid','blueprint-dev','blueprint-dev@fixture.invalid','Pricing Developer'),
('d1000000-0000-4000-8000-000000000003','https://fixture.invalid','blueprint-other','blueprint-other@fixture.invalid','Other Owner'),
('d1000000-0000-4000-8000-000000000004','https://fixture.invalid','blueprint-viewer','blueprint-viewer@fixture.invalid','Pricing Viewer');
INSERT INTO public.account_tenants(id,name,kind,created_by) VALUES
('d2000000-0000-4000-8000-000000000001','Pricing','organization','d1000000-0000-4000-8000-000000000001'),
('d2000000-0000-4000-8000-000000000002','Other','organization','d1000000-0000-4000-8000-000000000003');
INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
('d3000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','owner'),
('d3000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000002','developer'),
('d3000000-0000-4000-8000-000000000003','d2000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000003','owner'),
('d3000000-0000-4000-8000-000000000004','d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000004','viewer');
INSERT INTO public.account_workspaces(id,tenant_id,name,product) VALUES
('d4000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000001','Pricing workspace','cloud'),
('d4000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000001','Pricing second workspace','cloud'),
('d4000000-0000-4000-8000-000000000003','d2000000-0000-4000-8000-000000000002','Other workspace','cloud');
INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
('d2000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001'),
('d2000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000001'),
('d2000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000002'),
('d2000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000004'),
('d2000000-0000-4000-8000-000000000002','d4000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000003');
SELECT set_config('blueprint.fixture',jsonb_build_array(jsonb_build_object(
    'sku','fixture','region','tor1','resource_kind','cpu','vcpus','1','memory','1024','memory_unit','mb',
    'disk_gb','25','gpu_count','','gpu_model','','gpu_memory','','gpu_memory_unit','','currency','USD',
    'tax_basis','provider-unspecified','billing_unit','instance','hourly','0.05','monthly','30','availability','listed'))::text,true);
SELECT set_config('blueprint.fixture',(current_setting('blueprint.fixture')::jsonb ||
    jsonb_build_array((current_setting('blueprint.fixture')::jsonb->0)||'{"sku":"precise","hourly":"0.000000000000000000000001"}'::jsonb))::text,true);
SET SESSION AUTHORIZATION neumae_catalog_importer;
SELECT set_config('blueprint.snapshot',public.neumae_cloud_catalog_replace('digitalocean',current_setting('blueprint.fixture')::jsonb)::text,true);
SELECT set_config('blueprint.eur_snapshot',public.neumae_cloud_catalog_replace('hetzner',
    jsonb_build_array((current_setting('blueprint.fixture')::jsonb->0)||'{"currency":"EUR","region":"fsn1","tax_basis":"net"}'::jsonb))::text,true);
RESET SESSION AUTHORIZATION;
SELECT set_config('blueprint.selection',jsonb_build_object('provider','digitalocean','snapshot_id',current_setting('blueprint.snapshot'),
    'sku','fixture','region','tor1','resource_kind','cpu','quantity','2','billing_basis','hourly','hours','100','markup_bps','')::text,true);
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant','d2000000-0000-4000-8000-000000000001',true),
       set_config('neumae.actor','d1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:='d2000000-0000-4000-8000-000000000001'; w uuid:='d4000000-0000-4000-8000-000000000001';
    w2 uuid:='d4000000-0000-4000-8000-000000000002'; p uuid; e uuid; e2 uuid; p2 uuid; other_env uuid;
    j jsonb; spec jsonb; selection jsonb:=current_setting('blueprint.selection')::jsonb;
    saved uuid; req uuid:=gen_random_uuid();
BEGIN
    IF has_schema_privilege(current_user,'cloud_blueprints','USAGE') THEN RAISE EXCEPTION 'runtime has direct blueprint access'; END IF;
    j:=public.neumae_cloud_templates(t,w);
    IF jsonb_array_length(j)<>2 OR j->0->>'key'<>'full-backend' OR j->0->'policy'->>'default_bps'<>'2000'
        OR j->1->'policy'->>'default_bps'<>'2500' THEN RAISE EXCEPTION 'template registry wrong: %',j; END IF;

    j:=public.neumae_cloud_project_create(t,w,gen_random_uuid(),'Blueprint project','empty',10000,'80');
    p:=(j->'project'->>'id')::uuid; e:=(j->'environments'->0->>'id')::uuid; e2:=(j->'environments'->1->>'id')::uuid;
    j:=public.neumae_cloud_project_create(t,w2,gen_random_uuid(),'Other workspace project','empty',10000,'80');
    p2:=(j->'project'->>'id')::uuid; other_env:=(j->'environments'->0->>'id')::uuid;
    PERFORM set_config('blueprint.p',p::text,true); PERFORM set_config('blueprint.e',e::text,true);
    PERFORM set_config('blueprint.e2',e2::text,true);
    PERFORM set_config('blueprint.p2',p2::text,true); PERFORM set_config('blueprint.other_env',other_env::text,true);
    spec:=jsonb_build_object('template_key','full-backend','template_version','1','policy_version','1','name','Stack',
        'traffic','steady','reliability','standard','provider','recommend','region','recommend','budget_usd_minor','5000',
        'markup_bps','','optional_components',jsonb_build_array('queue','worker'),
        'selections',jsonb_build_array(jsonb_build_object('component_key','compute','selection',selection),
            jsonb_build_object('component_key','db','selection',selection||'{"quantity":"1","billing_basis":"monthly","hours":""}'::jsonb)));
    PERFORM set_config('blueprint.spec',spec::text,true); PERFORM set_config('blueprint.req',req::text,true);
    j:=public.neumae_cloud_blueprint_preview(t,w,p,e,spec);
    IF j->>'selected_markup_bps'<>'2000' OR j->'estimate'->>'supplier_estimate'<>'40'
        OR j->'estimate'->>'markup_estimate'<>'8' OR j->'estimate'->>'subtotal'<>'48'
        OR j->'estimate'->>'budget_usd_minor'<>'4800' OR j->'estimate'->>'budget_status'<>'partial-within-limit'
        OR j->'estimate'->>'status'<>'partial' OR j->'estimate'->>'complete'<>'false'
        OR j->'estimate'->>'chargeable'<>'false' OR j->>'provisioning_enabled'<>'false'
        OR j->>'capabilities_verified'<>'false' THEN RAISE EXCEPTION 'partial estimate semantics wrong: %',j; END IF;
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'nodes') n WHERE n->>'id'='worker'
        AND n->'dependencies' ? 'queue') OR EXISTS(SELECT 1 FROM jsonb_array_elements(j->'nodes') n WHERE n->>'id'='hpa')
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'nodes') n WHERE n->>'id'='api'
            AND n->'dependencies' ? 'queue' AND NOT(n->'dependencies' ? 'cache')) THEN
        RAISE EXCEPTION 'topology dependency selection wrong'; END IF;
    IF NOT (j->'estimate'->'unestimated_components' ? 'network') OR j->'estimate'->'unestimated_components' ? 'compute'
        THEN RAISE EXCEPTION 'coverage incorrect'; END IF;
    j:=public.neumae_cloud_blueprint_preview(t,w,p,e,spec||'{"template_key":"kubernetes-backend","selections":[]}'::jsonb);
    IF j->>'selected_markup_bps'<>'2500' OR j->'estimate'->>'status'<>'not-priced'
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'nodes') n WHERE n->>'id'='hpa')
        THEN RAISE EXCEPTION 'kubernetes intent wrong'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"optional_components":["worker"]}'::jsonb);
        RAISE EXCEPTION 'missing dependency saved'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"optional_components":["cache","cache"]}'::jsonb);
        RAISE EXCEPTION 'duplicate component saved'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"optional_components":["hpa"]}'::jsonb);
        RAISE EXCEPTION 'unregistered required component saved'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"markup_bps":"999"}'::jsonb);
        RAISE EXCEPTION 'below-floor markup saved'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"supplier_estimate":"0"}'::jsonb);
        RAISE EXCEPTION 'forged price saved'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||jsonb_build_object('selections',
            jsonb_build_array(jsonb_build_object('component_key','dns','selection',selection))));
        RAISE EXCEPTION 'unsupported priced component saved'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||jsonb_build_object('selections',
            jsonb_build_array(jsonb_build_object('component_key','compute','selection',selection),
                jsonb_build_object('component_key','db','selection',selection||jsonb_build_object('provider','hetzner',
                    'snapshot_id',current_setting('blueprint.eur_snapshot'),'region','fsn1')))));
        RAISE EXCEPTION 'mixed currency aggregated'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    j:=public.neumae_cloud_blueprint_preview(t,w,p,e,spec||'{"budget_usd_minor":"1000"}'::jsonb);
    IF j->'estimate'->>'budget_status'<>'known-over-limit' THEN RAISE EXCEPTION 'budget warning absent'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"budget_usd_minor":"1000"}'::jsonb);
        RAISE EXCEPTION 'over-budget plan saved'; EXCEPTION WHEN raise_exception THEN
            IF SQLERRM<>'known capacity costs exceed planning budget' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,other_env,gen_random_uuid(),spec);
        RAISE EXCEPTION 'cross-project environment accepted'; EXCEPTION WHEN no_data_found THEN NULL; END;
    IF jsonb_array_length(public.neumae_cloud_blueprints(t,w,p,e))<>0 THEN RAISE EXCEPTION 'failed save or preview persisted a plan'; END IF;

    j:=public.neumae_cloud_blueprint_create(t,w,p,e,req,spec); saved:=(j->>'id')::uuid;
    PERFORM set_config('blueprint.saved',saved::text,true);
    IF j->>'state'<>'planned' OR j->'snapshot'->'estimate'->>'subtotal'<>'48'
        OR public.neumae_cloud_blueprint_create(t,w,p,e,req,spec)->>'id'<>saved::text
        OR jsonb_array_length(public.neumae_cloud_blueprints(t,w,p,e))<>1 THEN
        RAISE EXCEPTION 'atomic save or retry wrong'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,req,spec||'{"name":"Changed"}'::jsonb);
        RAISE EXCEPTION 'idempotency mutation accepted'; EXCEPTION WHEN raise_exception THEN
            IF SQLERRM<>'blueprint idempotency conflict' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint(t,w,p,e2,saved);
        RAISE EXCEPTION 'cross-environment read'; EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
-- Viewer can read and preview, but cannot create; developer can create a plan, not spend.
SELECT set_config('neumae.actor','d1000000-0000-4000-8000-000000000004',true);
DO $$ DECLARE t uuid:='d2000000-0000-4000-8000-000000000001'; w uuid:='d4000000-0000-4000-8000-000000000001';
    p uuid:=current_setting('blueprint.p')::uuid; e uuid:=current_setting('blueprint.e')::uuid;
BEGIN
    PERFORM public.neumae_cloud_blueprint(t,w,p,e,current_setting('blueprint.saved')::uuid);
    PERFORM public.neumae_cloud_blueprint_preview(t,w,p,e,current_setting('blueprint.spec')::jsonb);
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),current_setting('blueprint.spec')::jsonb);
        RAISE EXCEPTION 'viewer created plan'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('neumae.actor','d1000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE t uuid:='d2000000-0000-4000-8000-000000000001'; w uuid:='d4000000-0000-4000-8000-000000000001';
BEGIN
    PERFORM public.neumae_cloud_blueprint_create(t,w,current_setting('blueprint.p')::uuid,current_setting('blueprint.e')::uuid,
        gen_random_uuid(),current_setting('blueprint.spec')::jsonb||'{"selections":[]}'::jsonb);
    BEGIN
        PERFORM public.neumae_cloud_blueprints(t,'d4000000-0000-4000-8000-000000000002',current_setting('blueprint.p2')::uuid,
            current_setting('blueprint.other_env')::uuid);
        RAISE EXCEPTION 'nonmember viewed workspace'; EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
SELECT set_config('neumae.actor','d1000000-0000-4000-8000-000000000003',true),
       set_config('neumae.tenant','d2000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_cloud_blueprint('d2000000-0000-4000-8000-000000000002','d4000000-0000-4000-8000-000000000003',
            current_setting('blueprint.p')::uuid,current_setting('blueprint.e')::uuid,current_setting('blueprint.saved')::uuid);
        RAISE EXCEPTION 'cross-tenant blueprint leak'; EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_pricing_operator;
SELECT public.neumae_cloud_pricing_policy_update('full-backend',1,1000,3000,10000);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_catalog_importer;
SELECT public.neumae_cloud_catalog_replace('digitalocean',current_setting('blueprint.fixture')::jsonb);
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.actor','d1000000-0000-4000-8000-000000000001',true),
       set_config('neumae.tenant','d2000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE t uuid:='d2000000-0000-4000-8000-000000000001'; w uuid:='d4000000-0000-4000-8000-000000000001';
    p uuid:=current_setting('blueprint.p')::uuid; e uuid:=current_setting('blueprint.e')::uuid; j jsonb; spec jsonb:=current_setting('blueprint.spec')::jsonb;
BEGIN
    j:=public.neumae_cloud_blueprint_create(t,w,p,e,current_setting('blueprint.req')::uuid,spec);
    IF j->'snapshot'->'template'->'policy'->>'version'<>'1' OR
        j->'snapshot'->'estimate'->>'subtotal'<>'48' THEN RAISE EXCEPTION 'saved snapshot mutated'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec);
        RAISE EXCEPTION 'stale policy saved'; EXCEPTION WHEN raise_exception THEN
            IF SQLERRM<>'template pricing policy changed' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.neumae_cloud_blueprint_create(t,w,p,e,gen_random_uuid(),spec||'{"policy_version":"2"}'::jsonb);
        RAISE EXCEPTION 'stale catalog saved'; EXCEPTION WHEN raise_exception THEN
            IF SQLERRM<>'catalog stale or changed' THEN RAISE; END IF; END;
    IF jsonb_array_length(public.neumae_cloud_blueprints(t,w,p,e))<>2 THEN RAISE EXCEPTION 'partial failure persisted a plan'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
DO $$ BEGIN
    BEGIN
        UPDATE cloud_blueprints.templates SET title='Changed' WHERE key='full-backend' AND version=1;
        RAISE EXCEPTION 'published recipe mutation accepted'; EXCEPTION WHEN raise_exception THEN
            IF SQLERRM<>'blueprint records are immutable' THEN RAISE; END IF; END;
    BEGIN
        UPDATE cloud_blueprints.plans SET snapshot='{}'::jsonb WHERE id=current_setting('blueprint.saved')::uuid;
        RAISE EXCEPTION 'saved blueprint mutation accepted'; EXCEPTION WHEN raise_exception THEN
            IF SQLERRM<>'blueprint records are immutable' THEN RAISE; END IF; END;
    IF EXISTS(SELECT 1 FROM cloud_control.services WHERE project_id=current_setting('blueprint.p')::uuid)
        OR EXISTS(SELECT 1 FROM cloud_pricing.quotes WHERE project_id=current_setting('blueprint.p')::uuid)
        OR EXISTS(SELECT 1 FROM cloud_pricing.tenant_budgets WHERE tenant_id='d2000000-0000-4000-8000-000000000001')
        THEN RAISE EXCEPTION 'blueprint created service, quote, or financial authorization'; END IF;
    IF (SELECT count(*) FROM public.account_audit WHERE tenant_id='d2000000-0000-4000-8000-000000000001'
        AND action='cloud-blueprint-created')<>2 THEN RAISE EXCEPTION 'blueprint audit mismatch'; END IF;
END $$;
ROLLBACK;
