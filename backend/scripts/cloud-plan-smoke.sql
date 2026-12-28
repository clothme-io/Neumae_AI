\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.account_identities(id,issuer,subject,email,display_name) VALUES
('a1000000-0000-4000-8000-000000000001','https://fixture.invalid','ncbe-a','a@fixture.invalid','Cloud A'),
('a1000000-0000-4000-8000-000000000002','https://fixture.invalid','ncbe-b','b@fixture.invalid','Cloud B'),
('a1000000-0000-4000-8000-000000000003','https://fixture.invalid','ncbe-c','c@fixture.invalid','Cloud C');
INSERT INTO public.account_tenants(id,name,kind,created_by) VALUES
('a2000000-0000-4000-8000-000000000001','Cloud A','organization','a1000000-0000-4000-8000-000000000001');
INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
('a3000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','owner'),
('a3000000-0000-4000-8000-000000000002','a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002','developer'),
('a3000000-0000-4000-8000-000000000003','a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000003','viewer');
INSERT INTO public.account_workspaces(id,tenant_id,name,product) VALUES
('a4000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','Cloud workspace','cloud');
INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
('a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001'),
('a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000003');
SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.tenant','a2000000-0000-4000-8000-000000000001',true),set_config('neumae.actor','a1000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE j jsonb;
BEGIN
    IF has_schema_privilege(current_user,'cloud_control','USAGE') THEN RAISE EXCEPTION 'direct cloud table access'; END IF;
    j:=public.neumae_cloud_project_create('a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001',gen_random_uuid(),'Test','empty',NULL,'80');
    PERFORM set_config('ncbe.project',j->'project'->>'id',true);
END $$;
SELECT set_config('neumae.actor','a1000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_cloud_projects('a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001');
        RAISE EXCEPTION 'tenant developer without workspace membership read plans';
    EXCEPTION WHEN no_data_found THEN NULL; END;
END $$;
SELECT set_config('neumae.actor','a1000000-0000-4000-8000-000000000003',true);
DO $$ BEGIN
    IF jsonb_array_length(public.neumae_cloud_projects('a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001'))<>1 THEN RAISE EXCEPTION 'viewer cannot read workspace'; END IF;
    BEGIN
        PERFORM public.neumae_cloud_project_update('a2000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001',current_setting('ncbe.project')::uuid,1,'Forbidden',NULL,'80');
        RAISE EXCEPTION 'viewer wrote workspace plan';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
ROLLBACK;
