-- Cloud only. Persistent plans, not provider resources or spending authority.
CREATE SCHEMA cloud_control;
REVOKE ALL ON SCHEMA cloud_control FROM PUBLIC,neumae_runtime;
CREATE TABLE cloud_control.projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    create_spec jsonb NOT NULL,
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80 AND name=trim(name) AND name !~ '[[:cntrl:]]'),
    kind text NOT NULL CHECK (kind IN ('empty','ai-application','web-application','living-model')),
    budget_usd_minor bigint CHECK (budget_usd_minor BETWEEN 1 AND 999999999),
    budget_threshold text NOT NULL CHECK (budget_threshold IN ('50','80','100')),
    version bigint NOT NULL DEFAULT 1 CHECK (version>=1),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE(tenant_id,workspace_id,id),
    UNIQUE(tenant_id,workspace_id,creator_id,request_id),
    FOREIGN KEY(tenant_id,workspace_id) REFERENCES public.account_workspaces(tenant_id,id)
);
CREATE TABLE cloud_control.environments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES cloud_control.projects(id),
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid,
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 64 AND name=trim(name) AND name !~ '[[:cntrl:]]'),
    initial_name text NOT NULL,
    kind text NOT NULL CHECK (kind IN ('production','development','staging','custom')),
    version bigint NOT NULL DEFAULT 1 CHECK(version>=1),
    UNIQUE(project_id,id),
    UNIQUE(project_id,creator_id,request_id)
);
CREATE UNIQUE INDEX cloud_environment_name ON cloud_control.environments(project_id,lower(name));
CREATE TABLE cloud_control.services (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL,
    environment_id uuid NOT NULL,
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    create_spec jsonb NOT NULL,
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80 AND name=trim(name) AND name !~ '[[:cntrl:]]'),
    kind text NOT NULL CHECK (kind IN ('train','serve','app','database','storage','cache','monitor','server','virtual','gpu','bare-metal','volume','messaging','network','dns','load-balancer','backups')),
    provider_preference text NOT NULL CHECK (provider_preference IN ('recommend','hetzner','digitalocean','runpod','ovhcloud','vultr','hostinger','other')),
    region_preference text NOT NULL CHECK (region_preference IN ('recommend','canada','united-states','europe')),
    budget_usd_minor bigint CHECK (budget_usd_minor BETWEEN 1 AND 999999999),
    version bigint NOT NULL DEFAULT 1 CHECK(version>=1),
    UNIQUE(project_id,creator_id,request_id),
    FOREIGN KEY(project_id,environment_id) REFERENCES cloud_control.environments(project_id,id)
);
CREATE INDEX cloud_service_environment ON cloud_control.services(project_id,environment_id);
REVOKE ALL ON ALL TABLES IN SCHEMA cloud_control FROM PUBLIC,neumae_runtime;

CREATE FUNCTION cloud_control.assert_workspace(t uuid,w uuid,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid:=public.neumae_actor(); r text;
BEGIN
    IF a IS NULL OR t IS DISTINCT FROM public.neumae_tenant() THEN
        RAISE EXCEPTION 'cloud scope denied' USING ERRCODE='42501';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(t::text,1));
    SELECT m.role INTO r FROM public.account_memberships m
    JOIN public.account_workspace_memberships wm ON wm.tenant_id=m.tenant_id AND wm.identity_id=m.identity_id
    JOIN public.account_workspaces ws ON ws.tenant_id=wm.tenant_id AND ws.id=wm.workspace_id
    WHERE m.tenant_id=t AND m.identity_id=a AND wm.workspace_id=w AND ws.product IN ('cloud','enterprise') FOR SHARE OF m;
    IF NOT FOUND THEN RAISE EXCEPTION 'cloud workspace not found' USING ERRCODE='P0002'; END IF;
    IF writing AND r NOT IN ('owner','administrator','developer') THEN
        RAISE EXCEPTION 'cloud plan write denied' USING ERRCODE='42501';
    END IF;
    RETURN a;
END $$;

CREATE FUNCTION cloud_control.assert_project(t uuid,w uuid,p uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM 1 FROM cloud_control.projects WHERE id=p AND tenant_id=t AND workspace_id=w;
    IF NOT FOUND THEN RAISE EXCEPTION 'cloud project not found' USING ERRCODE='P0002'; END IF;
END $$;

CREATE FUNCTION cloud_control.check_request(k uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    IF k IS NULL OR k::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION 'invalid request identifier' USING ERRCODE='22023';
    END IF;
END $$;

CREATE FUNCTION cloud_control.project(j cloud_control.projects) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',j.id,'tenant_id',j.tenant_id,'workspace_id',j.workspace_id,
        'name',j.name,'kind',j.kind,'budget_usd_minor',coalesce(j.budget_usd_minor::text,''),'budget_threshold',j.budget_threshold,
        'version',j.version::text,'created_at',j.created_at::text)
$$;
CREATE FUNCTION cloud_control.environment(j cloud_control.environments) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',j.id,'project_id',j.project_id,'name',j.name,'kind',j.kind,'version',j.version::text)
$$;
CREATE FUNCTION cloud_control.service(j cloud_control.services) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',j.id,'project_id',j.project_id,'environment_id',j.environment_id,'name',j.name,'kind',j.kind,
        'provider_preference',j.provider_preference,'region_preference',j.region_preference,
        'budget_usd_minor',coalesce(j.budget_usd_minor::text,''),'version',j.version::text,'state','planned')
$$;
CREATE FUNCTION public.neumae_cloud_projects(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    SELECT coalesce(jsonb_agg(cloud_control.project(x.j) ORDER BY (x.j).created_at DESC,(x.j).id),'[]'::jsonb) INTO result
    FROM (SELECT p AS j FROM cloud_control.projects p WHERE tenant_id=t AND workspace_id=w ORDER BY created_at DESC,id LIMIT 100) x;
    RETURN result;
END $$;
CREATE FUNCTION public.neumae_cloud_project(t uuid,w uuid,p uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j cloud_control.projects; env jsonb; svc jsonb;
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    SELECT * INTO j FROM cloud_control.projects WHERE id=p AND tenant_id=t AND workspace_id=w;
    IF NOT FOUND THEN RAISE EXCEPTION 'cloud project not found' USING ERRCODE='P0002'; END IF;
    SELECT coalesce(jsonb_agg(cloud_control.environment(e) ORDER BY e.name,e.id),'[]'::jsonb) INTO env
        FROM cloud_control.environments e WHERE project_id=p;
    SELECT coalesce(jsonb_agg(cloud_control.service(s) ORDER BY s.name,s.id),'[]'::jsonb) INTO svc
        FROM cloud_control.services s WHERE project_id=p;
    RETURN jsonb_build_object('project',cloud_control.project(j),'environments',env,'services',svc);
END $$;
CREATE FUNCTION public.neumae_cloud_project_create(t uuid,w uuid,k uuid,n text,y text,b bigint,threshold text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_control.projects; spec jsonb;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true);
    PERFORM cloud_control.check_request(k);
    spec:=jsonb_build_object('name',n,'kind',y,'budget',b,'threshold',threshold);
    SELECT * INTO j FROM cloud_control.projects WHERE tenant_id=t AND workspace_id=w AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF j.create_spec IS DISTINCT FROM spec THEN RAISE EXCEPTION 'cloud idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN public.neumae_cloud_project(t,w,j.id);
    END IF;
    IF (SELECT count(*) FROM cloud_control.projects WHERE tenant_id=t AND workspace_id=w)>=100 THEN
        RAISE EXCEPTION 'cloud project limit reached' USING ERRCODE='P0001';
    END IF;
    INSERT INTO cloud_control.projects(tenant_id,workspace_id,creator_id,request_id,create_spec,name,kind,budget_usd_minor,budget_threshold)
    VALUES(t,w,a,k,spec,n,y,b,threshold) RETURNING * INTO j;
    INSERT INTO cloud_control.environments(project_id,creator_id,name,initial_name,kind)
    VALUES(j.id,a,'Production','Production','production'),(j.id,a,'Development','Development','development'),(j.id,a,'Staging','Staging','staging');
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-project-created',j.id);
    RETURN public.neumae_cloud_project(t,w,j.id);
END $$;
CREATE FUNCTION public.neumae_cloud_project_update(t uuid,w uuid,p uuid,v bigint,n text,b bigint,threshold text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true);
    PERFORM cloud_control.assert_project(t,w,p);
    UPDATE cloud_control.projects SET name=n,budget_usd_minor=b,budget_threshold=threshold,version=version+1
    WHERE id=p AND version=v;
    IF NOT FOUND THEN RAISE EXCEPTION 'cloud version conflict' USING ERRCODE='P0001'; END IF;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-project-updated',p);
    RETURN public.neumae_cloud_project(t,w,p);
END $$;
CREATE FUNCTION public.neumae_cloud_environment_create(t uuid,w uuid,p uuid,k uuid,n text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_control.environments;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); PERFORM cloud_control.assert_project(t,w,p);
    PERFORM cloud_control.check_request(k);
    SELECT * INTO j FROM cloud_control.environments WHERE project_id=p AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF j.initial_name IS DISTINCT FROM n THEN RAISE EXCEPTION 'cloud idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_control.environment(j);
    END IF;
    IF (SELECT count(*) FROM cloud_control.environments WHERE project_id=p)>=20 THEN RAISE EXCEPTION 'cloud environment limit reached' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_control.environments(project_id,creator_id,request_id,name,initial_name,kind)
        VALUES(p,a,k,n,n,'custom') RETURNING * INTO j;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-environment-created',j.id);
    RETURN cloud_control.environment(j);
END $$;
CREATE FUNCTION public.neumae_cloud_environment_update(t uuid,w uuid,p uuid,e uuid,v bigint,n text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_control.environments;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); PERFORM cloud_control.assert_project(t,w,p);
    IF NOT EXISTS(SELECT 1 FROM cloud_control.environments WHERE id=e AND project_id=p) THEN RAISE EXCEPTION 'cloud environment not found' USING ERRCODE='P0002'; END IF;
    UPDATE cloud_control.environments SET name=n,version=version+1 WHERE id=e AND project_id=p AND version=v RETURNING * INTO j;
    IF NOT FOUND THEN RAISE EXCEPTION 'cloud version conflict' USING ERRCODE='P0001'; END IF;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-environment-updated',e);
    RETURN cloud_control.environment(j);
END $$;
CREATE FUNCTION public.neumae_cloud_service_create(t uuid,w uuid,p uuid,e uuid,k uuid,n text,y text,provider text,region text,b bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_control.services; spec jsonb;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); PERFORM cloud_control.assert_project(t,w,p);
    PERFORM cloud_control.check_request(k);
    IF NOT EXISTS(SELECT 1 FROM cloud_control.environments WHERE id=e AND project_id=p) THEN RAISE EXCEPTION 'cloud environment not found' USING ERRCODE='P0002'; END IF;
    spec:=jsonb_build_object('environment',e,'name',n,'kind',y,'provider',provider,'region',region,'budget',b);
    SELECT * INTO j FROM cloud_control.services WHERE project_id=p AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF j.create_spec IS DISTINCT FROM spec THEN RAISE EXCEPTION 'cloud idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_control.service(j);
    END IF;
    IF (SELECT count(*) FROM cloud_control.services WHERE project_id=p)>=100 THEN RAISE EXCEPTION 'cloud service limit reached' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_control.services(project_id,environment_id,creator_id,request_id,create_spec,name,kind,provider_preference,region_preference,budget_usd_minor)
        VALUES(p,e,a,k,spec,n,y,provider,region,b) RETURNING * INTO j;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-service-plan-created',j.id);
    RETURN cloud_control.service(j);
END $$;
CREATE FUNCTION public.neumae_cloud_service_update(t uuid,w uuid,p uuid,s uuid,v bigint,n text,provider text,region text,b bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_control.services;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); PERFORM cloud_control.assert_project(t,w,p);
    IF NOT EXISTS(SELECT 1 FROM cloud_control.services WHERE id=s AND project_id=p) THEN RAISE EXCEPTION 'cloud service not found' USING ERRCODE='P0002'; END IF;
    UPDATE cloud_control.services SET name=n,provider_preference=provider,region_preference=region,budget_usd_minor=b,version=version+1
        WHERE id=s AND project_id=p AND version=v RETURNING * INTO j;
    IF NOT FOUND THEN RAISE EXCEPTION 'cloud version conflict' USING ERRCODE='P0001'; END IF;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-service-plan-updated',s);
    RETURN cloud_control.service(j);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cloud_control FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_cloud_projects(uuid,uuid),public.neumae_cloud_project(uuid,uuid,uuid),
    public.neumae_cloud_project_create(uuid,uuid,uuid,text,text,bigint,text),public.neumae_cloud_project_update(uuid,uuid,uuid,bigint,text,bigint,text),
    public.neumae_cloud_environment_create(uuid,uuid,uuid,uuid,text),public.neumae_cloud_environment_update(uuid,uuid,uuid,uuid,bigint,text),
    public.neumae_cloud_service_create(uuid,uuid,uuid,uuid,uuid,text,text,text,text,bigint),public.neumae_cloud_service_update(uuid,uuid,uuid,uuid,bigint,text,text,text,bigint)
    FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_projects(uuid,uuid),public.neumae_cloud_project(uuid,uuid,uuid),
    public.neumae_cloud_project_create(uuid,uuid,uuid,text,text,bigint,text),public.neumae_cloud_project_update(uuid,uuid,uuid,bigint,text,bigint,text),
    public.neumae_cloud_environment_create(uuid,uuid,uuid,uuid,text),public.neumae_cloud_environment_update(uuid,uuid,uuid,uuid,bigint,text),
    public.neumae_cloud_service_create(uuid,uuid,uuid,uuid,uuid,text,text,text,text,bigint),public.neumae_cloud_service_update(uuid,uuid,uuid,uuid,bigint,text,text,text,bigint)
    TO neumae_runtime;
