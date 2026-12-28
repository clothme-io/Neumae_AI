-- Deployment control plane, not the AI execution plane. Rehearsals cannot provision or spend.
CREATE SCHEMA cloud_deployments;
REVOKE ALL ON SCHEMA cloud_deployments FROM PUBLIC,neumae_runtime;
CREATE TABLE cloud_deployments.credential_slots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    provider text NOT NULL REFERENCES cloud_catalog.providers(id),
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    state text NOT NULL DEFAULT 'unconfigured' CHECK(state IN ('unconfigured','revoked')),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE(tenant_id,workspace_id,provider,id),
    UNIQUE(tenant_id,workspace_id,creator_id,request_id),
    FOREIGN KEY(tenant_id,workspace_id) REFERENCES public.account_workspaces(tenant_id,id)
);
CREATE UNIQUE INDEX cloud_credential_active ON cloud_deployments.credential_slots(tenant_id,workspace_id,provider)
    WHERE state='unconfigured';

CREATE TABLE cloud_deployments.jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    service_id uuid NOT NULL,
    environment_id uuid NOT NULL,
    environment_version bigint NOT NULL,
    quote_id uuid NOT NULL REFERENCES cloud_pricing.quotes(id),
    provider text NOT NULL REFERENCES cloud_catalog.providers(id),
    resource_kind text NOT NULL CHECK(resource_kind='cpu'),
    credential_slot_id uuid,
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    mode text NOT NULL CHECK(mode='rehearsal'),
    state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','validating','validated','blocked','failed','cancelled')),
    attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
    worker_login text,
    worker_fence uuid,
    lease_until timestamptz,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE(project_id,service_id,creator_id,request_id),
    FOREIGN KEY(tenant_id,workspace_id,project_id) REFERENCES cloud_control.projects(tenant_id,workspace_id,id),
    FOREIGN KEY(project_id,service_id) REFERENCES cloud_control.services(project_id,id),
    FOREIGN KEY(project_id,environment_id) REFERENCES cloud_control.environments(project_id,id),
    FOREIGN KEY(tenant_id,workspace_id,provider,credential_slot_id)
        REFERENCES cloud_deployments.credential_slots(tenant_id,workspace_id,provider,id),
    CHECK((state='validating')=(worker_fence IS NOT NULL AND worker_login IS NOT NULL AND lease_until IS NOT NULL)),
    CHECK(state='validating' OR (worker_fence IS NULL AND worker_login IS NULL AND lease_until IS NULL))
);
CREATE UNIQUE INDEX cloud_deployment_active_service ON cloud_deployments.jobs(service_id)
    WHERE state IN ('queued','validating');
CREATE INDEX cloud_deployment_active_tenant ON cloud_deployments.jobs(tenant_id)
    WHERE state IN ('queued','validating');
CREATE INDEX cloud_deployment_history ON cloud_deployments.jobs(project_id,service_id,created_at DESC,id);
CREATE TABLE cloud_deployments.events (
    sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deployment_id uuid NOT NULL REFERENCES cloud_deployments.jobs(id),
    code text NOT NULL CHECK(code IN ('queued','validating','validated','cancelled','quote-invalid','scope-revoked',
        'credential-revoked','budget-invalid','capability-blocked','attempts-exhausted','adapter-failed')),
    happened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX cloud_deployment_events ON cloud_deployments.events(deployment_id,sequence);
CREATE TABLE cloud_deployments.outbox (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    deployment_id uuid NOT NULL UNIQUE REFERENCES cloud_deployments.jobs(id),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    lease_fence uuid,
    lease_until timestamptz,
    published_at timestamptz
);
CREATE INDEX cloud_deployment_unpublished ON cloud_deployments.outbox(created_at,id) WHERE published_at IS NULL;
REVOKE ALL ON ALL TABLES IN SCHEMA cloud_deployments FROM PUBLIC,neumae_runtime;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA cloud_deployments FROM PUBLIC,neumae_runtime;

CREATE FUNCTION cloud_deployments.slot_json(s cloud_deployments.credential_slots) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',s.id,'provider',s.provider,'state',s.state,'created_at',s.created_at::text,
        'secret_configured',false)
$$;
CREATE FUNCTION public.neumae_cloud_credential_slots(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    RETURN (SELECT coalesce(jsonb_agg(cloud_deployments.slot_json(s) ORDER BY s.created_at DESC,s.id),'[]'::jsonb)
        FROM cloud_deployments.credential_slots s WHERE s.tenant_id=t AND s.workspace_id=w);
END $$;
CREATE FUNCTION public.neumae_cloud_credential_slot_create(t uuid,w uuid,k uuid,pid text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; s cloud_deployments.credential_slots;
BEGIN
    a:=cloud_pricing.assert_finance(t,w); PERFORM cloud_control.check_request(k);
    IF pid IS NULL OR NOT EXISTS(SELECT 1 FROM cloud_catalog.providers WHERE id=pid) THEN
        RAISE EXCEPTION 'unknown provider' USING ERRCODE='22023'; END IF;
    SELECT * INTO s FROM cloud_deployments.credential_slots
        WHERE tenant_id=t AND workspace_id=w AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF s.provider<>pid THEN RAISE EXCEPTION 'credential slot idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_deployments.slot_json(s);
    END IF;
    IF (SELECT count(*) FROM cloud_deployments.credential_slots WHERE tenant_id=t AND workspace_id=w)>=100 THEN
        RAISE EXCEPTION 'credential slot history limit' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_deployments.credential_slots(tenant_id,workspace_id,provider,creator_id,request_id)
        VALUES(t,w,pid,a,k) RETURNING * INTO s;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-credential-slot-created',s.id);
    RETURN cloud_deployments.slot_json(s);
END $$;
CREATE FUNCTION public.neumae_cloud_credential_slot_revoke(t uuid,w uuid,sid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; s cloud_deployments.credential_slots;
BEGIN
    a:=cloud_pricing.assert_finance(t,w);
    SELECT * INTO s FROM cloud_deployments.credential_slots WHERE tenant_id=t AND workspace_id=w AND id=sid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'credential slot not found' USING ERRCODE='P0002'; END IF;
    IF s.state='revoked' THEN RETURN cloud_deployments.slot_json(s); END IF;
    UPDATE cloud_deployments.credential_slots SET state='revoked' WHERE id=sid RETURNING * INTO s;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-credential-slot-revoked',s.id);
    RETURN cloud_deployments.slot_json(s);
END $$;

CREATE FUNCTION cloud_deployments.job_json(j cloud_deployments.jobs) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',j.id,'project_id',j.project_id,'service_id',j.service_id,
        'environment_id',j.environment_id,'quote_id',j.quote_id,'provider',j.provider,
        'credential_slot_id',coalesce(j.credential_slot_id::text,''),'mode',j.mode,'state',j.state,
        'attempts',j.attempts::text,'created_at',j.created_at::text,'updated_at',j.updated_at::text,
        'provisioning_enabled',false,'chargeable',false,'resources_created',false)
$$;
-- Run under tenant advisory lock. Recheck rather than trusting cached or client-supplied prices.
-- No conditional result can confer authority to spend.
CREATE FUNCTION cloud_deployments.gate(j cloud_deployments.jobs) RETURNS text
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE q cloud_pricing.quotes; svc cloud_control.services; proj cloud_control.projects; env cloud_control.environments;
    tv bigint; total_t numeric; total_p numeric; pv bigint; snapshot uuid;
BEGIN
    IF NOT EXISTS(SELECT 1 FROM public.account_memberships m JOIN public.account_workspace_memberships wm
        ON wm.tenant_id=m.tenant_id AND wm.identity_id=m.identity_id
        WHERE m.tenant_id=j.tenant_id AND m.identity_id=j.creator_id AND wm.workspace_id=j.workspace_id
        AND m.role IN ('owner','administrator','developer')) THEN RETURN 'scope-revoked'; END IF;
    IF j.credential_slot_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM cloud_deployments.credential_slots
        WHERE id=j.credential_slot_id AND tenant_id=j.tenant_id AND workspace_id=j.workspace_id
        AND provider=j.provider AND state='unconfigured') THEN RETURN 'credential-revoked'; END IF;
    SELECT * INTO q FROM cloud_pricing.quotes WHERE id=j.quote_id AND tenant_id=j.tenant_id AND workspace_id=j.workspace_id
        AND project_id=j.project_id AND service_id=j.service_id;
    IF NOT FOUND OR q.state<>'accepted' OR q.usd_minor IS NULL OR q.expires_at<=clock_timestamp()
        OR q.provider<>j.provider OR q.request_spec->>'resource_kind'<>j.resource_kind THEN RETURN 'quote-invalid'; END IF;
    SELECT * INTO svc FROM cloud_control.services WHERE project_id=j.project_id AND id=j.service_id;
    SELECT * INTO proj FROM cloud_control.projects WHERE id=j.project_id AND tenant_id=j.tenant_id AND workspace_id=j.workspace_id;
    SELECT * INTO env FROM cloud_control.environments WHERE project_id=j.project_id AND id=j.environment_id;
    IF svc.id IS NULL OR proj.id IS NULL OR env.id IS NULL OR svc.environment_id<>env.id
        OR env.version<>j.environment_version OR svc.version<>q.service_version OR proj.version<>q.project_version
        THEN RETURN 'quote-invalid'; END IF;
    IF j.mode<>'rehearsal' OR j.provider NOT IN ('digitalocean','hetzner') OR j.resource_kind<>'cpu'
        OR svc.kind NOT IN ('app','server','virtual') THEN RETURN 'capability-blocked'; END IF;
    SELECT version INTO pv FROM cloud_pricing.policies WHERE key=q.policy_key FOR SHARE;
    SELECT snapshot_id INTO snapshot FROM cloud_catalog.snapshots WHERE provider=q.provider
        AND observed_at>clock_timestamp()-interval '24 hours' FOR SHARE;
    IF pv IS DISTINCT FROM q.policy_version OR snapshot IS DISTINCT FROM q.snapshot_id
        OR q.expires_at<=clock_timestamp() THEN RETURN 'quote-invalid'; END IF;
    SELECT monthly_usd_minor INTO tv FROM cloud_pricing.tenant_budgets WHERE tenant_id=j.tenant_id;
    SELECT coalesce(sum(usd_minor),0) INTO total_t FROM cloud_pricing.quotes WHERE tenant_id=j.tenant_id AND state='accepted';
    SELECT coalesce(sum(usd_minor),0) INTO total_p FROM cloud_pricing.quotes WHERE project_id=j.project_id AND state='accepted';
    IF tv IS NULL OR total_t>tv OR (proj.budget_usd_minor IS NOT NULL AND total_p>proj.budget_usd_minor)
        OR (svc.budget_usd_minor IS NOT NULL AND q.usd_minor>svc.budget_usd_minor) THEN RETURN 'budget-invalid'; END IF;
    RETURN 'ok';
END $$;

CREATE FUNCTION public.neumae_cloud_deployment_create(t uuid,w uuid,p uuid,s uuid,k uuid,qid uuid,md text,slot uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_deployments.jobs; svc cloud_control.services; q cloud_pricing.quotes; reason text;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); PERFORM cloud_control.check_request(k);
    svc:=cloud_pricing.service(t,w,p,s);
    IF md IS DISTINCT FROM 'rehearsal' THEN RAISE EXCEPTION 'live deployment disabled' USING ERRCODE='22023'; END IF;
    SELECT * INTO j FROM cloud_deployments.jobs WHERE project_id=p AND service_id=s AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF j.quote_id IS DISTINCT FROM qid OR j.credential_slot_id IS DISTINCT FROM slot
            THEN RAISE EXCEPTION 'deployment idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_deployments.job_json(j);
    END IF;
    SELECT * INTO q FROM cloud_pricing.quotes WHERE id=qid AND tenant_id=t AND workspace_id=w AND project_id=p AND service_id=s;
    IF NOT FOUND THEN RAISE EXCEPTION 'quote not found' USING ERRCODE='P0002'; END IF;
    IF slot IS NOT NULL AND NOT EXISTS(SELECT 1 FROM cloud_deployments.credential_slots WHERE id=slot
        AND tenant_id=t AND workspace_id=w AND provider=q.provider AND state='unconfigured') THEN
        RAISE EXCEPTION 'credential slot not found' USING ERRCODE='P0002'; END IF;
    IF (SELECT count(*) FROM cloud_deployments.jobs WHERE tenant_id=t AND state IN ('queued','validating'))>=3
        OR EXISTS(SELECT 1 FROM cloud_deployments.jobs WHERE service_id=s AND state IN ('queued','validating'))
        OR (SELECT count(*) FROM cloud_deployments.jobs WHERE service_id=s)>=100 THEN
        RAISE EXCEPTION 'deployment planning quota exceeded' USING ERRCODE='P0001'; END IF;
    j.tenant_id:=t; j.workspace_id:=w; j.project_id:=p; j.service_id:=s; j.environment_id:=svc.environment_id;
    SELECT version INTO j.environment_version FROM cloud_control.environments WHERE project_id=p AND id=svc.environment_id;
    j.quote_id:=qid; j.provider:=q.provider; j.resource_kind:=q.request_spec->>'resource_kind';
    j.credential_slot_id:=slot; j.creator_id:=a; j.mode:=md;
    reason:=cloud_deployments.gate(j);
    IF reason<>'ok' THEN RAISE EXCEPTION 'deployment planning gate rejected' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_deployments.jobs(tenant_id,workspace_id,project_id,service_id,environment_id,environment_version,
        quote_id,provider,resource_kind,credential_slot_id,creator_id,request_id,mode)
        VALUES(t,w,p,s,j.environment_id,j.environment_version,qid,j.provider,j.resource_kind,slot,a,k,md)
        RETURNING * INTO j;
    INSERT INTO cloud_deployments.outbox(deployment_id) VALUES(j.id);
    INSERT INTO cloud_deployments.events(deployment_id,code) VALUES(j.id,'queued');
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-deployment-rehearsal-queued',j.id);
    RETURN cloud_deployments.job_json(j);
END $$;
CREATE FUNCTION public.neumae_cloud_deployments(t uuid,w uuid,p uuid,s uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false); PERFORM cloud_pricing.service(t,w,p,s);
    RETURN (SELECT coalesce(jsonb_agg(cloud_deployments.job_json(j) ORDER BY j.created_at DESC,j.id),'[]'::jsonb)
        FROM cloud_deployments.jobs j WHERE tenant_id=t AND workspace_id=w AND project_id=p AND service_id=s);
END $$;
CREATE FUNCTION cloud_deployments.scoped(t uuid,w uuid,p uuid,s uuid,d uuid) RETURNS cloud_deployments.jobs
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE j cloud_deployments.jobs;
BEGIN
    PERFORM cloud_pricing.service(t,w,p,s);
    SELECT * INTO j FROM cloud_deployments.jobs WHERE id=d AND tenant_id=t AND workspace_id=w AND project_id=p AND service_id=s;
    IF NOT FOUND THEN RAISE EXCEPTION 'deployment not found' USING ERRCODE='P0002'; END IF;
    RETURN j;
END $$;
CREATE FUNCTION public.neumae_cloud_deployment(t uuid,w uuid,p uuid,s uuid,d uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    RETURN cloud_deployments.job_json(cloud_deployments.scoped(t,w,p,s,d));
END $$;
CREATE FUNCTION public.neumae_cloud_deployment_events(t uuid,w uuid,p uuid,s uuid,d uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false); PERFORM cloud_deployments.scoped(t,w,p,s,d);
    RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('sequence',sequence::text,'code',code,'happened_at',happened_at::text)
        ORDER BY sequence),'[]'::jsonb) FROM cloud_deployments.events WHERE deployment_id=d);
END $$;
-- Terminal transition clears the worker fence and releases the active planning slot.
CREATE FUNCTION cloud_deployments.finish(d uuid,st text,reason text) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    UPDATE cloud_deployments.jobs SET state=st,worker_login=NULL,worker_fence=NULL,lease_until=NULL,updated_at=clock_timestamp() WHERE id=d;
    INSERT INTO cloud_deployments.events(deployment_id,code) VALUES(d,reason);
END $$;
CREATE FUNCTION public.neumae_cloud_deployment_cancel(t uuid,w uuid,p uuid,s uuid,d uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_deployments.jobs;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); j:=cloud_deployments.scoped(t,w,p,s,d);
    IF j.state NOT IN ('queued','validating') THEN RETURN cloud_deployments.job_json(j); END IF;
    -- Only safe because this slice has no external operation or resource to terminate.
    PERFORM cloud_deployments.finish(d,'cancelled','cancelled');
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-deployment-rehearsal-cancelled',d);
    SELECT * INTO j FROM cloud_deployments.jobs WHERE id=d;
    RETURN cloud_deployments.job_json(j);
END $$;

-- A dedicated publisher can see only opaque event/deployment identifiers.
CREATE FUNCTION public.neumae_deployment_outbox_take() RETURNS TABLE(event_id uuid,deployment_id uuid,fence uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    RETURN QUERY WITH picked AS (
        SELECT o.id FROM cloud_deployments.outbox o WHERE o.published_at IS NULL
            AND (o.lease_until IS NULL OR o.lease_until<=clock_timestamp()) ORDER BY o.created_at,o.id
            FOR UPDATE SKIP LOCKED LIMIT 1
    ) UPDATE cloud_deployments.outbox o SET lease_fence=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds'
        FROM picked WHERE o.id=picked.id RETURNING o.id,o.deployment_id,o.lease_fence;
END $$;
CREATE FUNCTION public.neumae_deployment_outbox_ack(e uuid,f uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    UPDATE cloud_deployments.outbox SET published_at=clock_timestamp(),lease_fence=NULL,lease_until=NULL
        WHERE id=e AND lease_fence=f AND lease_until>clock_timestamp() AND published_at IS NULL;
    RETURN FOUND;
END $$;

-- Worker role is independent of publisher/API roles. Claims are bound to session_user and fenced.
CREATE FUNCTION public.neumae_deployment_claim(e uuid,d uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j cloud_deployments.jobs; t uuid; reason text;
BEGIN
    SELECT k.tenant_id INTO t FROM cloud_deployments.jobs k JOIN cloud_deployments.outbox o ON o.deployment_id=k.id
        WHERE o.id=e AND k.id=d;
    IF NOT FOUND THEN RETURN jsonb_build_object('disposition','invalid'); END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(t::text,1));
    SELECT * INTO j FROM cloud_deployments.jobs WHERE id=d FOR UPDATE;
    IF j.state NOT IN ('queued','validating') THEN RETURN jsonb_build_object('disposition','done'); END IF;
    IF j.state='validating' AND j.lease_until>clock_timestamp() THEN RETURN jsonb_build_object('disposition','busy'); END IF;
    reason:=cloud_deployments.gate(j);
    IF reason<>'ok' THEN
        PERFORM cloud_deployments.finish(d,'blocked',reason); RETURN jsonb_build_object('disposition','done'); END IF;
    IF j.attempts>=3 THEN
        PERFORM cloud_deployments.finish(d,'failed','attempts-exhausted'); RETURN jsonb_build_object('disposition','done'); END IF;
    UPDATE cloud_deployments.jobs SET state='validating',attempts=attempts+1,worker_login=session_user,
        worker_fence=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds',updated_at=clock_timestamp()
        WHERE id=d RETURNING * INTO j;
    INSERT INTO cloud_deployments.events(deployment_id,code) VALUES(d,'validating');
    RETURN jsonb_build_object('disposition','claimed','fence',j.worker_fence,'provider',j.provider,'resource_kind',j.resource_kind);
END $$;
CREATE FUNCTION public.neumae_deployment_complete(d uuid,f uuid,outcome text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j cloud_deployments.jobs; t uuid; reason text;
BEGIN
    IF outcome IS NULL OR outcome NOT IN ('validated','adapter-failed') THEN
        RAISE EXCEPTION 'invalid adapter result' USING ERRCODE='22023'; END IF;
    SELECT tenant_id INTO t FROM cloud_deployments.jobs WHERE id=d;
    IF NOT FOUND THEN RETURN 'invalid'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(t::text,1));
    SELECT * INTO j FROM cloud_deployments.jobs WHERE id=d FOR UPDATE;
    IF j.state NOT IN ('queued','validating') THEN RETURN 'done'; END IF;
    IF j.state<>'validating' OR j.worker_login IS DISTINCT FROM session_user::text OR j.worker_fence IS DISTINCT FROM f
        OR j.lease_until<=clock_timestamp() THEN RETURN 'stale'; END IF;
    reason:=cloud_deployments.gate(j);
    IF reason<>'ok' THEN PERFORM cloud_deployments.finish(d,'blocked',reason);
    ELSIF outcome='validated' THEN PERFORM cloud_deployments.finish(d,'validated','validated');
    ELSE PERFORM cloud_deployments.finish(d,'failed','adapter-failed'); END IF;
    RETURN 'done';
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cloud_deployments FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_cloud_credential_slots(uuid,uuid),
    public.neumae_cloud_credential_slot_create(uuid,uuid,uuid,text),public.neumae_cloud_credential_slot_revoke(uuid,uuid,uuid),
    public.neumae_cloud_deployment_create(uuid,uuid,uuid,uuid,uuid,uuid,text,uuid),
    public.neumae_cloud_deployments(uuid,uuid,uuid,uuid),public.neumae_cloud_deployment(uuid,uuid,uuid,uuid,uuid),
    public.neumae_cloud_deployment_events(uuid,uuid,uuid,uuid,uuid),public.neumae_cloud_deployment_cancel(uuid,uuid,uuid,uuid,uuid),
    public.neumae_deployment_outbox_take(),public.neumae_deployment_outbox_ack(uuid,uuid),
    public.neumae_deployment_claim(uuid,uuid),public.neumae_deployment_complete(uuid,uuid,text) FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_credential_slots(uuid,uuid),
    public.neumae_cloud_credential_slot_create(uuid,uuid,uuid,text),public.neumae_cloud_credential_slot_revoke(uuid,uuid,uuid),
    public.neumae_cloud_deployment_create(uuid,uuid,uuid,uuid,uuid,uuid,text,uuid),
    public.neumae_cloud_deployments(uuid,uuid,uuid,uuid),public.neumae_cloud_deployment(uuid,uuid,uuid,uuid,uuid),
    public.neumae_cloud_deployment_events(uuid,uuid,uuid,uuid,uuid),public.neumae_cloud_deployment_cancel(uuid,uuid,uuid,uuid,uuid) TO neumae_runtime;
