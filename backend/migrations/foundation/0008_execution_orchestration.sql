-- Shared scheduler schema, applied independently to each surface database.
-- No capacity, worker access or user execution is enabled by this migration.
CREATE SCHEMA runtime_control;
REVOKE ALL ON SCHEMA runtime_control FROM PUBLIC, neumae_runtime;

CREATE TABLE runtime_control.limits (
    scope_kind text NOT NULL CHECK (scope_kind IN ('surface','tenant','workspace')),
    scope_id uuid NOT NULL,
    max_jobs integer NOT NULL DEFAULT 0 CHECK (max_jobs BETWEEN 0 AND 100000),
    cpu_millis bigint NOT NULL DEFAULT 0 CHECK (cpu_millis BETWEEN 0 AND 1000000000),
    memory_mib bigint NOT NULL DEFAULT 0 CHECK (memory_mib BETWEEN 0 AND 1000000000000),
    disk_mib bigint NOT NULL DEFAULT 0 CHECK (disk_mib BETWEEN 0 AND 1000000000000),
    gpu_count bigint NOT NULL DEFAULT 0 CHECK (gpu_count BETWEEN 0 AND 1000000),
    PRIMARY KEY(scope_kind,scope_id)
);
INSERT INTO runtime_control.limits(scope_kind,scope_id)
VALUES ('surface','00000000-0000-0000-0000-000000000000');

CREATE TABLE runtime_control.workers (
    login_name name PRIMARY KEY,
    enabled boolean NOT NULL DEFAULT false
);

CREATE TABLE runtime_control.executions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    requester_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    profile text NOT NULL CHECK (profile IN ('python-base','pytorch-cpu','pytorch-cuda','keras-tensorflow','jax-cpu')),
    cpu_millis integer NOT NULL CHECK (cpu_millis BETWEEN 250 AND 64000),
    memory_mib integer NOT NULL CHECK (memory_mib BETWEEN 256 AND 1048576),
    disk_mib integer NOT NULL CHECK (disk_mib BETWEEN 64 AND 1048576),
    gpu_count integer NOT NULL CHECK (gpu_count BETWEEN 0 AND 8),
    wall_seconds integer NOT NULL CHECK (wall_seconds BETWEEN 60 AND 86400),
    state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','leased','running','cancelling','orphaned','succeeded','failed','cancelled','timed-out')),
    queued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    queue_deadline timestamptz NOT NULL DEFAULT clock_timestamp()+interval '15 minutes',
    worker_login name REFERENCES runtime_control.workers(login_name),
    lease_token uuid,
    lease_until timestamptz,
    leased_at timestamptz,
    deadline timestamptz,
    started_at timestamptz,
    finished_at timestamptz,
    CHECK ((profile='pytorch-cuda')=(gpu_count>0)),
    CHECK ((state IN ('succeeded','failed','cancelled','timed-out'))=(finished_at IS NOT NULL)),
    CHECK ((worker_login IS NULL)=(lease_token IS NULL)),
    CHECK ((worker_login IS NULL)=(leased_at IS NULL)),
    CHECK ((worker_login IS NULL)=(deadline IS NULL)),
    CHECK ((worker_login IS NULL)=(lease_until IS NULL)),
    CHECK (state NOT IN ('leased','running','cancelling','orphaned') OR worker_login IS NOT NULL),
    CHECK (state <> 'queued' OR worker_login IS NULL),
    UNIQUE (tenant_id,workspace_id,requester_id,request_id),
    FOREIGN KEY (tenant_id,workspace_id) REFERENCES public.account_workspaces(tenant_id,id)
);
CREATE INDEX execution_active ON runtime_control.executions(tenant_id,workspace_id)
WHERE finished_at IS NULL;
CREATE INDEX execution_queue ON runtime_control.executions(queued_at,id)
WHERE state='queued';
CREATE INDEX execution_reaper ON runtime_control.executions(lease_until,queue_deadline)
WHERE finished_at IS NULL;
CREATE TABLE runtime_control.events (
    sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    execution_id uuid NOT NULL REFERENCES runtime_control.executions(id),
    state text NOT NULL,
    reason text NOT NULL,
    happened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE runtime_control.usage (
    execution_id uuid PRIMARY KEY REFERENCES runtime_control.executions(id),
    allocation_seconds bigint NOT NULL CHECK (allocation_seconds>=0),
    cpu_millis_seconds bigint NOT NULL CHECK (cpu_millis_seconds>=0),
    memory_mib_seconds bigint NOT NULL CHECK (memory_mib_seconds>=0),
    disk_mib_seconds bigint NOT NULL CHECK (disk_mib_seconds>=0),
    gpu_seconds bigint NOT NULL CHECK (gpu_seconds>=0),
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE runtime_control.outbox (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    execution_id uuid NOT NULL UNIQUE REFERENCES runtime_control.executions(id),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    sent_at timestamptz,
    publisher name,
    token uuid,
    lease_until timestamptz,
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts>=0)
);
CREATE INDEX outbox_pending ON runtime_control.outbox(created_at,id) WHERE sent_at IS NULL;
REVOKE ALL ON ALL TABLES IN SCHEMA runtime_control FROM PUBLIC, neumae_runtime;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA runtime_control FROM PUBLIC, neumae_runtime;

-- Functions are the only runtime boundary. No direct table grants, worker or
-- dispatcher membership to the web API role. Explicit identity predicates are
-- required even for a migration owner who can bypass account RLS.
CREATE FUNCTION runtime_control.assert_scope(t uuid,w uuid,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid := public.neumae_actor(); member_role text;
BEGIN
    IF a IS NULL OR t IS DISTINCT FROM public.neumae_tenant() THEN
        RAISE EXCEPTION 'execution scope denied' USING ERRCODE='42501';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(t::text,1));
    SELECT m.role INTO member_role FROM public.account_memberships m
    JOIN public.account_workspace_memberships wm ON wm.tenant_id=m.tenant_id AND wm.identity_id=m.identity_id
    JOIN public.account_workspaces ws ON ws.tenant_id=wm.tenant_id AND ws.id=wm.workspace_id
    WHERE m.tenant_id=t AND wm.workspace_id=w AND m.identity_id=a
    FOR SHARE OF m;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'execution scope not found' USING ERRCODE='P0002';
    END IF;
    IF writing AND member_role NOT IN ('owner','administrator','developer','researcher','member') THEN
        RAISE EXCEPTION 'execution submission denied' USING ERRCODE='42501';
    END IF;
    IF writing AND NOT EXISTS (SELECT 1 FROM public.contributor_profiles p WHERE p.identity_id=a AND p.research_authorized) THEN
        RAISE EXCEPTION 'research access not authorized' USING ERRCODE='42501';
    END IF;
    RETURN a;
END $$;

CREATE FUNCTION runtime_control.event(e uuid,s text,r text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
    INSERT INTO runtime_control.events(execution_id,state,reason) VALUES(e,s,r)
$$;

CREATE FUNCTION runtime_control.project(j runtime_control.executions) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object(
        'id',j.id,'tenant_id',j.tenant_id,'workspace_id',j.workspace_id,
        'profile',j.profile,'state',j.state,'queued_at',j.queued_at::text,
        'cpu_millis',j.cpu_millis::text,'memory_mib',j.memory_mib::text,
        'disk_mib',j.disk_mib::text,'gpu_count',j.gpu_count::text,
        'wall_seconds',j.wall_seconds::text,
        'allocation_seconds',coalesce((SELECT u.allocation_seconds::text FROM runtime_control.usage u WHERE u.execution_id=j.id),'0')
    )
$$;

CREATE FUNCTION runtime_control.lock_capacity() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM 1 FROM runtime_control.limits WHERE scope_kind='surface'
    AND scope_id='00000000-0000-0000-0000-000000000000' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'capacity unavailable' USING ERRCODE='55000'; END IF;
END $$;

CREATE FUNCTION runtime_control.check_limit(k text,scope uuid,cpu integer,mem integer,disk integer,gpu integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b runtime_control.limits; n bigint; c bigint; m bigint; d bigint; g bigint;
BEGIN
    SELECT * INTO b FROM runtime_control.limits WHERE scope_kind=k AND scope_id=scope FOR SHARE;
    IF NOT FOUND OR b.max_jobs=0 THEN RAISE EXCEPTION 'execution capacity disabled' USING ERRCODE='55000'; END IF;
    SELECT count(*),coalesce(sum(cpu_millis),0),coalesce(sum(memory_mib),0),
        coalesce(sum(disk_mib),0),coalesce(sum(gpu_count),0) INTO n,c,m,d,g
    FROM runtime_control.executions
    WHERE finished_at IS NULL AND
    (k='surface' OR (k='tenant' AND tenant_id=scope) OR (k='workspace' AND workspace_id=scope));
    IF n>=b.max_jobs OR c+cpu>b.cpu_millis OR m+mem>b.memory_mib OR d+disk>b.disk_mib OR g+gpu>b.gpu_count THEN
        RAISE EXCEPTION 'execution capacity exhausted' USING ERRCODE='P0001';
    END IF;
END $$;

CREATE FUNCTION public.neumae_execution_submit(t uuid,w uuid,request uuid,p text,cpu integer,mem integer,disk integer,gpu integer,wall integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j runtime_control.executions;
BEGIN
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

CREATE FUNCTION public.neumae_execution_list(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; result jsonb;
BEGIN
    a:=runtime_control.assert_scope(t,w,false);
    SELECT coalesce(jsonb_agg(runtime_control.project(x.execution) ORDER BY (x.execution).queued_at DESC,(x.execution).id),'[]'::jsonb) INTO result
    FROM (SELECT j AS execution FROM runtime_control.executions j WHERE tenant_id=t AND workspace_id=w AND requester_id=a ORDER BY queued_at DESC,id LIMIT 100) x;
    RETURN result;
END $$;

CREATE FUNCTION public.neumae_execution_get(t uuid,w uuid,e uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j runtime_control.executions;
BEGIN
    a:=runtime_control.assert_scope(t,w,false);
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND tenant_id=t AND workspace_id=w AND requester_id=a;
    IF NOT FOUND THEN RAISE EXCEPTION 'execution not found' USING ERRCODE='P0002'; END IF;
    RETURN runtime_control.project(j);
END $$;

-- Only called after no sandbox exists, or verified termination. Allocation time,
-- not measured CPU utilization, charges, pricing, or an invoice. No double settlement.
CREATE FUNCTION runtime_control.settle(e uuid,s text,why text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j runtime_control.executions; seconds bigint;
BEGIN
    IF s NOT IN ('succeeded','failed','cancelled','timed-out') THEN
        RAISE EXCEPTION 'invalid settlement' USING ERRCODE='22023';
    END IF;
    UPDATE runtime_control.executions SET state=s,finished_at=clock_timestamp()
    WHERE id=e AND finished_at IS NULL RETURNING * INTO j;
    IF NOT FOUND THEN RAISE EXCEPTION 'already settled' USING ERRCODE='P0001'; END IF;
    seconds:=CASE WHEN j.leased_at IS NULL THEN 0 ELSE greatest(0,ceil(extract(epoch FROM (j.finished_at-j.leased_at)))::bigint) END;
    INSERT INTO runtime_control.usage(execution_id,allocation_seconds,cpu_millis_seconds,memory_mib_seconds,disk_mib_seconds,gpu_seconds)
    VALUES(e,seconds,seconds*j.cpu_millis,seconds*j.memory_mib,seconds*j.disk_mib,seconds*j.gpu_count);
    PERFORM runtime_control.event(e,s,why);
END $$;

CREATE FUNCTION public.neumae_execution_cancel(t uuid,w uuid,e uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j runtime_control.executions;
BEGIN
    a:=runtime_control.assert_scope(t,w,false);
    PERFORM runtime_control.lock_capacity();
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND tenant_id=t AND workspace_id=w AND requester_id=a FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'execution not found' USING ERRCODE='P0002'; END IF;
    IF j.state='queued' THEN
        PERFORM runtime_control.settle(e,'cancelled','cancelled-before-lease');
    ELSIF j.state IN ('leased','running') THEN
        UPDATE runtime_control.executions SET state='cancelling' WHERE id=e;
        PERFORM runtime_control.event(e,'cancelling','requester-cancelled');
    END IF;
    SELECT * INTO j FROM runtime_control.executions WHERE id=e;
    RETURN runtime_control.project(j);
END $$;

-- The scheduler's separate DB login can claim outbox notifications, not job data.
-- A crash after publisher confirm but before acknowledgement results in duplicate
-- delivery, safely deduplicated by the single execution lease.
CREATE FUNCTION public.neumae_execution_outbox_take()
RETURNS TABLE(event_id uuid,execution_id uuid,publish_token uuid,surface text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
    WITH next AS (
        SELECT o.id FROM runtime_control.outbox o JOIN runtime_control.executions j ON j.id=o.execution_id
        WHERE o.sent_at IS NULL AND (o.lease_until IS NULL OR o.lease_until<=clock_timestamp())
        AND j.state='queued' AND j.queue_deadline>clock_timestamp()
        ORDER BY o.created_at,o.id LIMIT 1 FOR UPDATE OF o SKIP LOCKED
    ), picked AS (
        UPDATE runtime_control.outbox o SET publisher=session_user,token=gen_random_uuid(),
        lease_until=clock_timestamp()+interval '60 seconds',attempts=attempts+1 FROM next WHERE o.id=next.id
        RETURNING o.id,o.execution_id,o.token
    )
    SELECT p.id,p.execution_id,p.token,m.service FROM picked p CROSS JOIN public.neumae_platform_meta m
$$;

CREATE FUNCTION public.neumae_execution_outbox_ack(event uuid,fence uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
    WITH updated AS (
        UPDATE runtime_control.outbox SET sent_at=clock_timestamp() WHERE id=event AND token=fence
        AND publisher=session_user AND sent_at IS NULL AND lease_until>clock_timestamp() RETURNING id
    ) SELECT EXISTS(SELECT 1 FROM updated)
$$;

CREATE FUNCTION runtime_control.assert_worker() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM 1 FROM runtime_control.workers WHERE login_name=session_user AND enabled FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'worker not authorized' USING ERRCODE='42501'; END IF;
END $$;

-- GPU reservation counts are tracked at admission, but physical device assignment
-- is not implemented. Never lease GPU workloads in this phase.
CREATE FUNCTION public.neumae_execution_claim(e uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j runtime_control.executions;
BEGIN
    PERFORM runtime_control.assert_worker();
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND state='queued'
        AND queue_deadline>clock_timestamp() AND gpu_count=0;
    IF NOT FOUND THEN RETURN NULL; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(j.tenant_id::text,1));
    PERFORM runtime_control.lock_capacity();
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND state='queued'
        AND queue_deadline>clock_timestamp() AND gpu_count=0 FOR UPDATE;
    IF NOT FOUND THEN RETURN NULL; END IF;
    -- Authorization may have been revoked between admission and claim. Recheck
    -- the persisted actor and workspace in this transaction before leasing.
    PERFORM set_config('neumae.actor',j.requester_id::text,true);
    PERFORM set_config('neumae.tenant',j.tenant_id::text,true);
    BEGIN
        PERFORM runtime_control.assert_scope(j.tenant_id,j.workspace_id,true);
    EXCEPTION WHEN insufficient_privilege OR no_data_found THEN
        PERFORM runtime_control.settle(e,'cancelled','requester-authorization-revoked');
        RETURN NULL;
    END;
    UPDATE runtime_control.executions SET state='leased',worker_login=session_user,
        lease_token=gen_random_uuid(),leased_at=clock_timestamp(),
        deadline=clock_timestamp()+make_interval(secs=>wall_seconds),
        lease_until=least(clock_timestamp()+interval '30 seconds',clock_timestamp()+make_interval(secs=>wall_seconds))
    WHERE id=e AND state='queued' AND queue_deadline>clock_timestamp() AND gpu_count=0
    RETURNING * INTO j;
    IF NOT FOUND THEN RETURN NULL; END IF;
    PERFORM runtime_control.event(e,'leased','worker-claimed');
    RETURN runtime_control.project(j)||jsonb_build_object('lease_token',j.lease_token,'deadline',j.deadline::text,'lease_until',j.lease_until::text);
END $$;

-- Heartbeat and start are fenced by the unique execution lease and authenticated
-- DB login. An expired lease cannot restart or release capacity.
CREATE FUNCTION public.neumae_execution_heartbeat(e uuid,fence uuid,mark_running boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j runtime_control.executions; old text;
BEGIN
    PERFORM runtime_control.assert_worker();
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND worker_login=session_user AND lease_token=fence FOR UPDATE;
    IF NOT FOUND OR j.state NOT IN ('leased','running','cancelling') OR j.lease_until<=clock_timestamp() OR j.deadline<=clock_timestamp() THEN
        RAISE EXCEPTION 'execution lease invalid' USING ERRCODE='42501';
    END IF;
    old:=j.state;
    UPDATE runtime_control.executions SET
        state=CASE WHEN mark_running AND state='leased' THEN 'running' ELSE state END,
        started_at=CASE WHEN mark_running AND state='leased' THEN clock_timestamp() ELSE started_at END,
        lease_until=least(clock_timestamp()+interval '30 seconds',deadline)
    WHERE id=e RETURNING * INTO j;
    IF old<>j.state THEN PERFORM runtime_control.event(e,j.state,'worker-started'); END IF;
    RETURN j.state;
END $$;

CREATE FUNCTION public.neumae_execution_finish(e uuid,fence uuid,outcome text,confirmed_stopped boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j runtime_control.executions;
BEGIN
    PERFORM runtime_control.assert_worker();
    IF confirmed_stopped IS DISTINCT FROM true OR outcome IS NULL OR outcome NOT IN ('succeeded','failed','cancelled') THEN
        RAISE EXCEPTION 'verified teardown required' USING ERRCODE='22023';
    END IF;
    PERFORM runtime_control.lock_capacity();
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND worker_login=session_user AND lease_token=fence FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'execution lease invalid' USING ERRCODE='42501'; END IF;
    -- Exact same finalization can be retried, without another usage record.
    IF j.finished_at IS NOT NULL AND j.state=outcome THEN RETURN; END IF;
    IF j.state NOT IN ('leased','running','cancelling') OR j.lease_until<=clock_timestamp() OR j.deadline<=clock_timestamp() THEN
        RAISE EXCEPTION 'execution lease invalid' USING ERRCODE='42501';
    END IF;
    IF (j.state='cancelling' AND outcome<>'cancelled') OR (j.state<>'cancelling' AND outcome='cancelled')
       OR (j.state='leased' AND outcome='succeeded') THEN
        RAISE EXCEPTION 'invalid execution outcome' USING ERRCODE='P0001';
    END IF;
    PERFORM runtime_control.settle(e,outcome,'worker-confirmed-stopped');
END $$;

-- A reaper can settle only never-leased jobs; lost or expired active workers
-- enter quarantine. They retain CPU, memory, disk and GPU claims until proven stopped.
CREATE FUNCTION public.neumae_execution_reap() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j runtime_control.executions; n integer:=0;
BEGIN
    PERFORM runtime_control.lock_capacity();
    FOR j IN SELECT * FROM runtime_control.executions
        WHERE (state='queued' AND queue_deadline<=clock_timestamp())
        OR (state IN ('leased','running','cancelling') AND (lease_until<=clock_timestamp() OR deadline<=clock_timestamp()))
        ORDER BY queued_at,id LIMIT 100 FOR UPDATE
    LOOP
        IF j.state='queued' THEN PERFORM runtime_control.settle(j.id,'timed-out','queue-expired');
        ELSE
            UPDATE runtime_control.executions SET state='orphaned' WHERE id=j.id;
            PERFORM runtime_control.event(j.id,'orphaned','lease-or-wall-deadline-expired');
        END IF;
        n:=n+1;
    END LOOP;
    RETURN n;
END $$;

-- Restricted recovery operator only, never a web user or a general worker.
CREATE FUNCTION public.neumae_execution_recover(e uuid,confirmed_stopped boolean,reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j runtime_control.executions;
BEGIN
    IF confirmed_stopped IS DISTINCT FROM true OR reason IS NULL OR char_length(trim(reason)) NOT BETWEEN 10 AND 600 THEN
        RAISE EXCEPTION 'verified termination and incident record required' USING ERRCODE='22023';
    END IF;
    PERFORM runtime_control.lock_capacity();
    SELECT * INTO j FROM runtime_control.executions WHERE id=e AND state='orphaned' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'execution not quarantined' USING ERRCODE='P0002'; END IF;
    PERFORM runtime_control.settle(e,'timed-out',trim(reason));
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA runtime_control FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_execution_submit(uuid,uuid,uuid,text,integer,integer,integer,integer,integer),
    public.neumae_execution_list(uuid,uuid),public.neumae_execution_get(uuid,uuid,uuid),public.neumae_execution_cancel(uuid,uuid,uuid),
    public.neumae_execution_outbox_take(),public.neumae_execution_outbox_ack(uuid,uuid),public.neumae_execution_claim(uuid),
    public.neumae_execution_heartbeat(uuid,uuid,boolean),public.neumae_execution_finish(uuid,uuid,text,boolean),
    public.neumae_execution_reap(),public.neumae_execution_recover(uuid,boolean,text) FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_execution_submit(uuid,uuid,uuid,text,integer,integer,integer,integer,integer),
    public.neumae_execution_list(uuid,uuid),public.neumae_execution_get(uuid,uuid,uuid),public.neumae_execution_cancel(uuid,uuid,uuid) TO neumae_runtime;
