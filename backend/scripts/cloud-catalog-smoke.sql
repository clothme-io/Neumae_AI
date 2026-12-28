\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.account_identities(id,issuer,subject,email,display_name) VALUES
('b1000000-0000-4000-8000-000000000001','https://fixture.invalid','catalog-owner','cat-owner@fixture.invalid','Catalog Owner'),
('b1000000-0000-4000-8000-000000000002','https://fixture.invalid','catalog-no-workspace','cat-no-workspace@fixture.invalid','Catalog Developer');
INSERT INTO public.account_tenants(id,name,kind,created_by) VALUES
('b2000000-0000-4000-8000-000000000001','Catalog','organization','b1000000-0000-4000-8000-000000000001');
INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
('b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','viewer'),
('b3000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000002','developer');
INSERT INTO public.account_workspaces(id,tenant_id,name,product) VALUES
('b4000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Catalog workspace','cloud');
INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001');
SELECT set_config('ncbe.catalog_fixture',(
    SELECT jsonb_agg(jsonb_build_object(
        'sku','fixture-'||n,'region','tor1','resource_kind','cpu','vcpus','1','memory','1024','memory_unit','mb',
        'disk_gb','25','gpu_count','','gpu_model','','gpu_memory','','gpu_memory_unit','','currency','USD',
        'tax_basis','provider-unspecified','billing_unit','instance','hourly','0.00743999984115362','monthly','5','availability','listed') ORDER BY n)
    FROM generate_series(1,101) n
)::text,true);
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant','b2000000-0000-4000-8000-000000000001',true),set_config('neumae.actor','b1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE j jsonb;
BEGIN
    IF has_schema_privilege(current_user,'cloud_catalog','USAGE') OR
       has_function_privilege(current_user,'public.neumae_cloud_catalog_replace(text,jsonb)','EXECUTE') THEN
        RAISE EXCEPTION 'API login has catalog import privileges';
    END IF;
    j:=public.neumae_cloud_catalog_offers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','digitalocean',0,NULL);
    IF j->'provider'->>'snapshot_state'<>'never-synced' OR jsonb_array_length(j->'offers')<>0 THEN
        RAISE EXCEPTION 'unsynced provider returned invented data';
    END IF;
    j:=public.neumae_cloud_catalog_offers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','runpod',0,NULL);
    IF j->'provider'->>'snapshot_state'<>'not-integrated' THEN RAISE EXCEPTION 'unintegrated provider state'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_catalog_importer;
DO $$ DECLARE s uuid;
BEGIN
    IF has_schema_privilege(current_user,'cloud_catalog','USAGE') OR
       has_function_privilege(current_user,'public.neumae_cloud_catalog_providers(uuid,uuid)','EXECUTE') THEN
        RAISE EXCEPTION 'importer has direct catalog or workspace API access';
    END IF;
    s:=public.neumae_cloud_catalog_replace('digitalocean',current_setting('ncbe.catalog_fixture')::jsonb);
    PERFORM set_config('ncbe.catalog_version',s::text,true);
    BEGIN
        PERFORM public.neumae_cloud_catalog_replace('digitalocean','[]');
        RAISE EXCEPTION 'empty catalog overwrote snapshot';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    BEGIN
        PERFORM public.neumae_cloud_catalog_replace('digitalocean','[{"secret":"invalid"}]');
        RAISE EXCEPTION 'malformed catalog overwrote snapshot';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
DO $$ DECLARE j jsonb;
BEGIN
    j:=public.neumae_cloud_catalog_offers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','digitalocean',0,NULL);
    IF j->'provider'->>'snapshot_state'<>'fresh' OR j->'provider'->>'snapshot_id'<>current_setting('ncbe.catalog_version')
        OR jsonb_array_length(j->'offers')<>100 OR j->>'next_offset'<>'100' OR j->'offers'->0->>'hourly'<>'0.00743999984115362'
        THEN RAISE EXCEPTION 'catalog initial page incorrect'; END IF;
    j:=public.neumae_cloud_catalog_offers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','digitalocean',100,current_setting('ncbe.catalog_version')::uuid);
    IF jsonb_array_length(j->'offers')<>1 OR j->>'next_offset'<>'' THEN RAISE EXCEPTION 'catalog continuation incorrect'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_catalog_offers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','digitalocean',100,gen_random_uuid());
        RAISE EXCEPTION 'catalog version mismatch accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM<>'catalog version changed' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.neumae_cloud_catalog_providers(gen_random_uuid(),'b4000000-0000-4000-8000-000000000001');
        RAISE EXCEPTION 'cross-tenant read accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('neumae.actor','b1000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_cloud_catalog_providers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001');
        RAISE EXCEPTION 'non-member read catalog';
    EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
UPDATE cloud_catalog.snapshots SET observed_at=clock_timestamp()-interval '25 hours' WHERE provider='digitalocean';
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.actor','b1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE j jsonb;
BEGIN
    j:=public.neumae_cloud_catalog_offers('b2000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','digitalocean',0,NULL);
    IF j->'provider'->>'snapshot_state'<>'stale' THEN RAISE EXCEPTION 'stale snapshot not labelled'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
ROLLBACK;
