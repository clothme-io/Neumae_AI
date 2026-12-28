-- Only migration/operator identities may designate disposable trusted fixture jobs.
-- This is NOT an entitlement to run arbitrary code or access customer data.
CREATE TABLE runtime_control.fixture_jobs (
    execution_id uuid PRIMARY KEY REFERENCES runtime_control.executions(id),
    fixture text NOT NULL CHECK (fixture IN ('isolation','failure','oom','wait')),
    approved_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON runtime_control.fixture_jobs FROM PUBLIC,neumae_runtime;

CREATE FUNCTION public.neumae_execution_claim_fixture(e uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f text; j jsonb;
BEGIN
    PERFORM runtime_control.assert_worker();
    -- Never acknowledge a currently queued, unapproved job as a fixture.
    SELECT fixture INTO f FROM runtime_control.fixture_jobs WHERE execution_id=e FOR SHARE;
    IF NOT FOUND THEN
        IF EXISTS(SELECT 1 FROM runtime_control.executions WHERE id=e AND state='queued' AND queue_deadline>clock_timestamp()) THEN
            RAISE EXCEPTION 'trusted fixture approval required' USING ERRCODE='42501';
        END IF;
        RETURN NULL;
    END IF;
    j:=public.neumae_execution_claim(e);
    IF j IS NULL THEN RETURN NULL; END IF;
    RETURN j||jsonb_build_object('fixture',f);
END $$;
REVOKE ALL ON FUNCTION public.neumae_execution_claim_fixture(uuid) FROM PUBLIC,neumae_runtime;

-- Safe requester-private timeline; never return operator incident text,
-- container IDs, lease tokens, other identities, stdout or stderr.
CREATE FUNCTION public.neumae_execution_timeline(t uuid,w uuid,e uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; result jsonb;
BEGIN
    a:=runtime_control.assert_scope(t,w,false);
    IF NOT EXISTS(SELECT 1 FROM runtime_control.executions WHERE id=e AND tenant_id=t AND workspace_id=w AND requester_id=a) THEN
        RAISE EXCEPTION 'execution not found' USING ERRCODE='P0002';
    END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object('state',s.state,'happened_at',s.happened_at::text) ORDER BY s.sequence),'[]'::jsonb)
    INTO result FROM (SELECT sequence,state,happened_at FROM runtime_control.events WHERE execution_id=e ORDER BY sequence DESC LIMIT 100) s;
    RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.neumae_execution_timeline(uuid,uuid,uuid) FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_execution_timeline(uuid,uuid,uuid) TO neumae_runtime;
