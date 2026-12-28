-- Disposable development environment ONLY. Create a dedicated NOLOGIN
-- neumae_fixture_worker role and a LOGIN inheriting it first. Never grant
-- the normal claim function, direct table access or API credentials.
BEGIN;
GRANT USAGE ON SCHEMA public TO neumae_fixture_worker;
GRANT SELECT ON public.neumae_platform_meta TO neumae_fixture_worker;
GRANT EXECUTE ON FUNCTION public.neumae_execution_claim_fixture(uuid),
    public.neumae_execution_heartbeat(uuid,uuid,boolean),
    public.neumae_execution_finish(uuid,uuid,text,boolean) TO neumae_fixture_worker;
COMMIT;
