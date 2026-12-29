-- LABS-INT-03E/F: defense in depth. Preserve existing Foundation and Cloud
-- fixture paths; do not enable contributor code, GPU, or empirical recommendations.
CREATE OR REPLACE FUNCTION public.neumae_execution_submit(t uuid,w uuid,request uuid,p text,cpu integer,mem integer,disk integer,gpu integer,wall integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j runtime_control.executions;
BEGIN
    -- A Lab session must never admit an execution before a real provider is validated.
    IF public.neumae_auth_audience()='labs' THEN
        RAISE EXCEPTION 'Labs execution provider disabled' USING ERRCODE='55000';
    END IF;
    a:=runtime_control.assert_scope(t,w,true);
    IF request IS NULL OR p IS NULL OR cpu IS NULL OR mem IS NULL OR disk IS NULL OR gpu IS NULL OR wall IS NULL
    OR request::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    OR p NOT IN ('python-base','pytorch-cpu','pytorch-cuda','keras-tensorflow','jax-cpu')
    OR cpu NOT BETWEEN 250 AND 64000 OR mem NOT BETWEEN 256 AND 1048576
    OR disk NOT BETWEEN 64 AND 1048576 OR gpu NOT BETWEEN 0 AND 8 OR wall NOT BETWEEN 60 AND 86400
    OR ((p='pytorch-cuda')<>(gpu>0)) THEN RAISE EXCEPTION 'invalid execution request' USING ERRCODE='22023'; END IF;
    PERFORM runtime_control.lock_capacity();
    SELECT * INTO j FROM runtime_control.executions WHERE tenant_id=t AND workspace_id=w AND requester_id=a AND request_id=request;
    IF FOUND THEN
        IF (j.profile,j.cpu_millis,j.memory_mib,j.disk_mib,j.gpu_count,j.wall_seconds) IS DISTINCT FROM (p,cpu,mem,disk,gpu,wall) THEN
            RAISE EXCEPTION 'idempotency conflict' USING ERRCODE='P0001';
        END IF;
        RETURN runtime_control.project(j);
    END IF;
    PERFORM runtime_control.check_limit('surface','00000000-0000-0000-0000-000000000000',cpu,mem,disk,gpu);
    PERFORM runtime_control.check_limit('tenant',t,cpu,mem,disk,gpu);
    PERFORM runtime_control.check_limit('workspace',w,cpu,mem,disk,gpu);
    INSERT INTO runtime_control.executions(tenant_id,workspace_id,requester_id,request_id,profile,cpu_millis,memory_mib,disk_mib,gpu_count,wall_seconds)
    VALUES(t,w,a,request,p,cpu,mem,disk,gpu,wall) RETURNING * INTO j;
    INSERT INTO runtime_control.outbox(execution_id) VALUES(j.id);
    PERFORM runtime_control.event(j.id,'queued','admitted');
    RETURN runtime_control.project(j);
END $$;

-- The API already denies empirical recommendations without trusted experiment
-- evidence. Enforce the same boundary at the database, including direct runtime-role writes.
CREATE FUNCTION neumae_require_independent_proposal_review() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    IF NEW.stage='technical-recommendation' AND NEW.stage IS DISTINCT FROM OLD.stage THEN
        IF NEW.category IN ('research','implementation')
            OR OLD.stage<>'independent-validation'
            OR OLD.reviewer_id IS DISTINCT FROM public.neumae_actor()
            OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id
            OR public.neumae_actor()=OLD.author_id
            OR NOT public.neumae_proposal_reviewer() THEN
            RAISE EXCEPTION 'independent validated recommendation required' USING ERRCODE='42501';
        END IF;
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION neumae_require_independent_proposal_review() FROM PUBLIC,neumae_runtime;
CREATE TRIGGER proposal_independent_recommendation_gate BEFORE UPDATE OF stage ON improvement_proposals
FOR EACH ROW EXECUTE FUNCTION neumae_require_independent_proposal_review();
