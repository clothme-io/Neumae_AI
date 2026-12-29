-- Disposable integration fixture. Run as bootstrap owner, against each isolated
-- local Compose database. All account, quota and worker changes roll back.
\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE rt02_dispatcher_fixture NOLOGIN;
CREATE ROLE rt02_worker_a_fixture NOLOGIN;
CREATE ROLE rt02_worker_b_fixture NOLOGIN;
CREATE ROLE rt02_recovery_fixture NOLOGIN;
GRANT USAGE ON SCHEMA public TO rt02_dispatcher_fixture,rt02_worker_a_fixture,rt02_worker_b_fixture,rt02_recovery_fixture;
GRANT EXECUTE ON FUNCTION public.neumae_execution_outbox_take(),public.neumae_execution_outbox_ack(uuid,uuid) TO rt02_dispatcher_fixture;
GRANT EXECUTE ON FUNCTION public.neumae_execution_claim(uuid),public.neumae_execution_heartbeat(uuid,uuid,boolean),public.neumae_execution_finish(uuid,uuid,text,boolean) TO rt02_worker_a_fixture,rt02_worker_b_fixture;
GRANT EXECUTE ON FUNCTION public.neumae_execution_reap(),public.neumae_execution_recover(uuid,boolean,text) TO rt02_recovery_fixture;
INSERT INTO runtime_control.workers(login_name,enabled) VALUES ('rt02_worker_a_fixture',true),('rt02_worker_b_fixture',true);
INSERT INTO public.account_identities(id,issuer,subject,email,display_name) VALUES
('10000000-0000-4000-8000-000000000001','https://fixture.invalid','rt02-a','a@fixture.invalid','RT02 A'),
('10000000-0000-4000-8000-000000000002','https://fixture.invalid','rt02-b','b@fixture.invalid','RT02 B');
INSERT INTO public.account_tenants(id,name,kind,created_by) VALUES
('20000000-0000-4000-8000-000000000001','RT02 tenant A','organization','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','RT02 tenant B','organization','10000000-0000-4000-8000-000000000002');
INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner'),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','owner');
INSERT INTO public.account_workspaces(id,tenant_id,name,product)
SELECT '40000000-0000-4000-8000-000000000001'::uuid,'20000000-0000-4000-8000-000000000001'::uuid,'RT02 workspace A',CASE WHEN service='foundation' THEN 'labs' ELSE 'cloud' END FROM public.neumae_platform_meta
UNION ALL SELECT '40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','RT02 workspace B',CASE WHEN service='foundation' THEN 'labs' ELSE 'cloud' END FROM public.neumae_platform_meta;
INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
DO $$ BEGIN
    IF (SELECT service FROM public.neumae_platform_meta)='foundation' THEN
        INSERT INTO public.contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline,research_authorized) VALUES
        (gen_random_uuid(),'10000000-0000-4000-8000-000000000001','RT02 A',ARRAY['researcher'],'researcher',true),
        (gen_random_uuid(),'10000000-0000-4000-8000-000000000002','RT02 B',ARRAY['researcher'],'researcher',true);
    END IF;
END $$;

SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.actor','10000000-0000-4000-8000-000000000001',true),set_config('neumae.tenant','20000000-0000-4000-8000-000000000001',true);
DO $$
BEGIN
    IF has_function_privilege(current_user,'public.neumae_execution_claim(uuid)','EXECUTE')
       OR has_function_privilege(current_user,'public.neumae_execution_outbox_take()','EXECUTE')
       OR has_schema_privilege(current_user,'runtime_control','USAGE') THEN
        RAISE EXCEPTION 'web role has worker or private schema access';
    END IF;
    BEGIN
        PERFORM public.neumae_execution_submit('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','python-base',500,512,128,0,60);
        RAISE EXCEPTION 'zero capacity allowed submission';
    EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
UPDATE runtime_control.limits SET max_jobs=2,cpu_millis=1000,memory_mib=1024,disk_mib=256,gpu_count=1 WHERE scope_kind='surface';
INSERT INTO runtime_control.limits(scope_kind,scope_id,max_jobs,cpu_millis,memory_mib,disk_mib,gpu_count) VALUES
('tenant','20000000-0000-4000-8000-000000000001',1,500,512,128,1),
('tenant','20000000-0000-4000-8000-000000000002',1,500,512,128,1),
('workspace','40000000-0000-4000-8000-000000000001',1,500,512,128,1),
('workspace','40000000-0000-4000-8000-000000000002',1,500,512,128,1);

-- Foundation contributor caps are separately provisioned by the disposable owner.
-- Tenant/workspace A intentionally has spare capacity: an additional reservation
-- must still be blocked by its contributor cap. Cloud retains its old limits.
DO $$ BEGIN
    IF (SELECT service FROM public.neumae_platform_meta)='foundation' THEN
        UPDATE runtime_control.limits SET max_jobs=2,cpu_millis=1000,memory_mib=1024,disk_mib=256
        WHERE scope_id IN ('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001');
    END IF;
END $$;
SET SESSION AUTHORIZATION neumae_app;
DO $$ BEGIN
    IF (SELECT service FROM public.neumae_platform_meta)='foundation' THEN
        BEGIN
            PERFORM public.neumae_execution_submit('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',gen_random_uuid(),'python-base',500,512,128,0,60);
            RAISE EXCEPTION 'ungranted contributor admitted';
        EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
    END IF;
END $$;
RESET SESSION AUTHORIZATION;
DO $$ BEGIN
    IF (SELECT service FROM public.neumae_platform_meta)='foundation' THEN
        INSERT INTO runtime_control.contributor_limits(identity_id,max_jobs,cpu_millis,memory_mib,disk_mib,gpu_count) VALUES
        ('10000000-0000-4000-8000-000000000001',1,500,512,128,1),
        ('10000000-0000-4000-8000-000000000002',1,500,512,128,1);
        INSERT INTO public.account_memberships(id,tenant_id,identity_id,role) VALUES
        (gen_random_uuid(),'20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','researcher');
        INSERT INTO public.account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES
        ('20000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001');
    END IF;
END $$;

SET SESSION AUTHORIZATION neumae_app;
DO $$
DECLARE t uuid:='20000000-0000-4000-8000-000000000001'; w uuid:='40000000-0000-4000-8000-000000000001'; key uuid:='50000000-0000-4000-8000-000000000001'; a jsonb; b jsonb; denied boolean:=false;
BEGIN
    IF (SELECT service FROM public.neumae_platform_meta)='foundation' THEN
        PERFORM set_config('neumae.auth_audience','labs',true);
        BEGIN
            PERFORM public.neumae_execution_submit(t,w,key,'python-base',500,512,128,0,60);
            RAISE EXCEPTION 'Lab audience admitted without a provider';
        EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
        PERFORM set_config('neumae.auth_audience','foundation',true);
    END IF;
    a:=public.neumae_execution_submit(t,w,key,'python-base',500,512,128,0,60);
    b:=public.neumae_execution_submit(t,w,key,'python-base',500,512,128,0,60);
    IF a->>'id' IS DISTINCT FROM b->>'id' OR a->>'state'<>'queued' THEN RAISE EXCEPTION 'idempotency failed'; END IF;
    PERFORM set_config('rt02.a',a->>'id',true);
    BEGIN
        PERFORM public.neumae_execution_submit(t,w,key,'python-base',250,512,128,0,60);
    EXCEPTION WHEN SQLSTATE 'P0001' THEN denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'idempotency mismatch accepted'; END IF;
    denied:=false;
    BEGIN
        PERFORM public.neumae_execution_submit(t,w,gen_random_uuid(),'python-base',250,256,64,0,60);
    EXCEPTION WHEN SQLSTATE 'P0001' THEN denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'tenant or contributor quota overbooked'; END IF;
    IF jsonb_array_length(public.neumae_execution_list(t,w))<>1 THEN RAISE EXCEPTION 'list projection failed'; END IF;
END $$;
DO $$ BEGIN
    IF (SELECT service FROM public.neumae_platform_meta)='foundation' THEN
        PERFORM set_config('neumae.tenant','20000000-0000-4000-8000-000000000002',true);
        BEGIN
            PERFORM public.neumae_execution_submit('20000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',gen_random_uuid(),'python-base',500,512,128,0,60);
            RAISE EXCEPTION 'same contributor bypassed cap via another workspace';
        EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
    END IF;
END $$;
SELECT set_config('neumae.actor','10000000-0000-4000-8000-000000000002',true),set_config('neumae.tenant','20000000-0000-4000-8000-000000000002',true);
DO $$
DECLARE t uuid:='20000000-0000-4000-8000-000000000002'; w uuid:='40000000-0000-4000-8000-000000000002'; a jsonb;
BEGIN
    BEGIN
        PERFORM public.neumae_execution_cancel(t,w,current_setting('rt02.a')::uuid);
        RAISE EXCEPTION 'cross-tenant cancellation allowed';
    EXCEPTION WHEN no_data_found THEN NULL; END;
    a:=public.neumae_execution_submit(t,w,gen_random_uuid(),'python-base',500,512,128,0,60);
    PERFORM set_config('rt02.b',a->>'id',true);
    IF jsonb_array_length(public.neumae_execution_list(t,w))<>1 THEN RAISE EXCEPTION 'tenant list leaked'; END IF;
END $$;
RESET SESSION AUTHORIZATION;

SET SESSION AUTHORIZATION rt02_dispatcher_fixture;
DO $$
DECLARE msg record;
BEGIN
    SELECT * INTO msg FROM public.neumae_execution_outbox_take();
    IF NOT FOUND THEN RAISE EXCEPTION 'missing transactional outbox'; END IF;
    IF public.neumae_execution_outbox_ack(msg.event_id,gen_random_uuid()) THEN RAISE EXCEPTION 'stale publisher acknowledged'; END IF;
    IF NOT public.neumae_execution_outbox_ack(msg.event_id,msg.publish_token) THEN RAISE EXCEPTION 'valid publisher rejected'; END IF;
    IF public.neumae_execution_outbox_ack(msg.event_id,msg.publish_token) THEN RAISE EXCEPTION 'duplicate outbox ack accepted'; END IF;
    SELECT * INTO msg FROM public.neumae_execution_outbox_take();
    IF NOT FOUND OR NOT public.neumae_execution_outbox_ack(msg.event_id,msg.publish_token) THEN RAISE EXCEPTION 'second event unavailable'; END IF;
END $$;
RESET SESSION AUTHORIZATION;

SET SESSION AUTHORIZATION rt02_worker_a_fixture;
DO $$
DECLARE e uuid:=current_setting('rt02.a')::uuid; j jsonb;
BEGIN
    j:=public.neumae_execution_claim(e);
    IF j IS NULL OR j->>'state'<>'leased' THEN RAISE EXCEPTION 'claim failed'; END IF;
    PERFORM set_config('rt02.fence_a',j->>'lease_token',true);
    IF public.neumae_execution_claim(e) IS NOT NULL THEN RAISE EXCEPTION 'double lease'; END IF;
    IF public.neumae_execution_heartbeat(e,(j->>'lease_token')::uuid,true)<>'running' THEN RAISE EXCEPTION 'start failed'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION rt02_worker_b_fixture;
DO $$
DECLARE e uuid:=current_setting('rt02.b')::uuid; j jsonb;
BEGIN
    BEGIN
        PERFORM public.neumae_execution_heartbeat(current_setting('rt02.a')::uuid,current_setting('rt02.fence_a')::uuid,false);
        RAISE EXCEPTION 'foreign worker heartbeat allowed';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    j:=public.neumae_execution_claim(e);
    IF j IS NULL THEN RAISE EXCEPTION 'independent job not claimable'; END IF;
    PERFORM set_config('rt02.fence_b',j->>'lease_token',true);
    PERFORM public.neumae_execution_finish(e,(j->>'lease_token')::uuid,'failed',true);
    PERFORM public.neumae_execution_finish(e,(j->>'lease_token')::uuid,'failed',true);
END $$;
RESET SESSION AUTHORIZATION;
DO $$ BEGIN
    IF (SELECT state FROM runtime_control.executions WHERE id=current_setting('rt02.a')::uuid)<>'running'
       OR (SELECT count(*) FROM runtime_control.usage WHERE execution_id=current_setting('rt02.b')::uuid)<>1 THEN
        RAISE EXCEPTION 'failure affected another job or double recorded usage';
    END IF;
END $$;

SET SESSION AUTHORIZATION neumae_app;
SELECT set_config('neumae.actor','10000000-0000-4000-8000-000000000001',true),set_config('neumae.tenant','20000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE j jsonb;
BEGIN
    j:=public.neumae_execution_cancel('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',current_setting('rt02.a')::uuid);
    IF j->>'state'<>'cancelling' THEN RAISE EXCEPTION 'active cancellation released early'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
UPDATE runtime_control.executions SET lease_until=clock_timestamp()-interval '1 second' WHERE id=current_setting('rt02.a')::uuid;
SET SESSION AUTHORIZATION rt02_recovery_fixture;
DO $$ BEGIN
    IF public.neumae_execution_reap()<>1 THEN RAISE EXCEPTION 'expired active job was not quarantined'; END IF;
    BEGIN
        PERFORM public.neumae_execution_recover(current_setting('rt02.a')::uuid,false,'not actually stopped');
        RAISE EXCEPTION 'unverified recovery allowed';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
DO $$
DECLARE denied boolean:=false; j jsonb;
BEGIN
    j:=public.neumae_execution_get('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',current_setting('rt02.a')::uuid);
    IF j->>'state'<>'orphaned' THEN RAISE EXCEPTION 'expired worker not quarantined'; END IF;
    BEGIN
        PERFORM public.neumae_execution_submit('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',gen_random_uuid(),'python-base',250,256,64,0,60);
    EXCEPTION WHEN SQLSTATE 'P0001' THEN denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'orphaned capacity reused'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION rt02_worker_a_fixture;
DO $$ BEGIN
    BEGIN
        PERFORM public.neumae_execution_finish(current_setting('rt02.a')::uuid,current_setting('rt02.fence_a')::uuid,'cancelled',true);
        RAISE EXCEPTION 'expired fence allowed settlement';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION rt02_recovery_fixture;
SELECT public.neumae_execution_recover(current_setting('rt02.a')::uuid,true,'fixture supervisor confirmed teardown');
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
DO $$
DECLARE j jsonb;
BEGIN
    j:=public.neumae_execution_submit('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',gen_random_uuid(),'pytorch-cuda',500,512,128,1,60);
    PERFORM set_config('rt02.gpu',j->>'id',true);
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION rt02_worker_a_fixture;
DO $$ BEGIN
    IF public.neumae_execution_claim(current_setting('rt02.gpu')::uuid) IS NOT NULL THEN RAISE EXCEPTION 'GPU leased without provider gate'; END IF;
END $$;
RESET SESSION AUTHORIZATION;
SET SESSION AUTHORIZATION neumae_app;
SELECT public.neumae_execution_cancel('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',current_setting('rt02.gpu')::uuid)->>'state';
RESET SESSION AUTHORIZATION;
DO $$ BEGIN
    IF EXISTS(SELECT 1 FROM runtime_control.executions WHERE finished_at IS NULL)
       OR (SELECT count(*) FROM runtime_control.usage)<>3 THEN RAISE EXCEPTION 'terminal capacity or usage accounting incorrect'; END IF;
END $$;
ROLLBACK;
