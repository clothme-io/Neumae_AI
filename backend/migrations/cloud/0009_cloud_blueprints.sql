-- Immutable, versioned Cloud template recipes and tenant-scoped planning blueprints.
-- No service records, provider calls, reserved capacity, or spending authorization.
CREATE SCHEMA cloud_blueprints;
REVOKE ALL ON SCHEMA cloud_blueprints FROM PUBLIC,neumae_runtime;
CREATE TABLE cloud_blueprints.templates (
    key text NOT NULL CHECK(key ~ '^[a-z0-9-]{1,64}$'),
    version integer NOT NULL CHECK(version>0),
    title text NOT NULL,
    description text NOT NULL,
    maintenance_scope text NOT NULL,
    policy_key text NOT NULL REFERENCES cloud_pricing.policies(key),
    nodes jsonb NOT NULL CHECK(jsonb_typeof(nodes)='array' AND jsonb_array_length(nodes) BETWEEN 1 AND 32),
    PRIMARY KEY(key,version)
);
-- Reviewed recipes are published by migration initially; no contributor or API publication privilege.
INSERT INTO cloud_blueprints.templates(key,version,title,description,maintenance_scope,policy_key,nodes) VALUES
    ('full-backend',1,'Full backend','An API, database and supporting application services.','Proposed recipe security and compatibility updates; no active maintenance SLA.','full-backend',
      '[{"id":"network","name":"Private network","description":"Environment-scoped networking intent","layer":"Foundation","required":true,"dependencies":[],"optional_dependencies":[],"price_basis":""},{"id":"compute","name":"Application compute","description":"Underlying CPU hosting capacity; runtime fees not estimated","layer":"Foundation","required":true,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"db","name":"PostgreSQL database","description":"Private database; optional dedicated CPU host estimate, not managed database price","layer":"Data","required":true,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"cache","name":"Redis-compatible cache","description":"Cache preference; optional dedicated CPU host estimate","layer":"Data","required":false,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"queue","name":"Message queue","description":"Queue preference; optional dedicated CPU host estimate","layer":"Data","required":false,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"storage","name":"Object storage","description":"Object storage pricing not integrated","layer":"Data","required":false,"dependencies":[],"optional_dependencies":[],"price_basis":""},{"id":"api","name":"Backend API","description":"Source and runtime review required","layer":"Application","required":true,"dependencies":["compute","db"],"optional_dependencies":["cache","queue","storage"],"price_basis":""},{"id":"worker","name":"Background worker","description":"Shares planned compute; requires queue","layer":"Application","required":false,"dependencies":["compute","queue","db"],"optional_dependencies":[],"price_basis":""},{"id":"ingress","name":"Ingress / load balancer","description":"Ingress and TLS intent","layer":"Application","required":true,"dependencies":["api","network"],"optional_dependencies":[],"price_basis":""},{"id":"dns","name":"Domain and DNS","description":"Authorized domain connection pending","layer":"Application","required":true,"dependencies":["ingress"],"optional_dependencies":[],"price_basis":""},{"id":"telemetry","name":"Logs, metrics and traces","description":"Observability intent","layer":"Operations","required":false,"dependencies":["api","db"],"optional_dependencies":["worker"],"price_basis":""},{"id":"backups","name":"Database backups","description":"Backup and tested restoration requirements","layer":"Operations","required":false,"dependencies":["db"],"optional_dependencies":[],"price_basis":""}]'::jsonb),
    ('kubernetes-backend',1,'Kubernetes backend','A containerized backend with cluster and horizontal scaling intents.','Proposed orchestration, compatibility and security updates; staged upgrades and rollback require verification.','kubernetes-backend',
      '[{"id":"network","name":"Private network","description":"Environment-scoped networking intent","layer":"Foundation","required":true,"dependencies":[],"optional_dependencies":[],"price_basis":""},{"id":"compute","name":"Kubernetes cluster","description":"Worker node capacity only; control-plane fees not estimated","layer":"Foundation","required":true,"dependencies":["network"],"optional_dependencies":[],"price_basis":"worker-cpu-capacity-only"},{"id":"db","name":"PostgreSQL database","description":"Private database; optional dedicated CPU host estimate, not managed database price","layer":"Data","required":true,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"cache","name":"Redis-compatible cache","description":"Cache preference; optional dedicated CPU host estimate","layer":"Data","required":false,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"queue","name":"Message queue","description":"Queue preference; optional dedicated CPU host estimate","layer":"Data","required":false,"dependencies":["network"],"optional_dependencies":[],"price_basis":"dedicated-cpu-capacity-only"},{"id":"storage","name":"Object storage","description":"Object storage pricing not integrated","layer":"Data","required":false,"dependencies":[],"optional_dependencies":[],"price_basis":""},{"id":"api","name":"Backend API","description":"Source and runtime review required","layer":"Application","required":true,"dependencies":["compute","db"],"optional_dependencies":["cache","queue","storage"],"price_basis":""},{"id":"worker","name":"Background worker","description":"Shares planned compute; requires queue","layer":"Application","required":false,"dependencies":["compute","queue","db"],"optional_dependencies":[],"price_basis":""},{"id":"ingress","name":"Ingress / load balancer","description":"Ingress and TLS intent","layer":"Application","required":true,"dependencies":["api","network"],"optional_dependencies":[],"price_basis":""},{"id":"dns","name":"Domain and DNS","description":"Authorized domain connection pending","layer":"Application","required":true,"dependencies":["ingress"],"optional_dependencies":[],"price_basis":""},{"id":"hpa","name":"Horizontal pod autoscaling","description":"Metrics and runtime capability review required","layer":"Operations","required":true,"dependencies":["compute","api"],"optional_dependencies":[],"price_basis":""},{"id":"telemetry","name":"Logs, metrics and traces","description":"Observability intent","layer":"Operations","required":false,"dependencies":["api","db"],"optional_dependencies":["worker"],"price_basis":""},{"id":"backups","name":"Database backups","description":"Backup and tested restoration requirements","layer":"Operations","required":false,"dependencies":["db"],"optional_dependencies":[],"price_basis":""}]'::jsonb);
CREATE TABLE cloud_blueprints.plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    environment_id uuid NOT NULL,
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    request_spec jsonb NOT NULL,
    template_key text NOT NULL,
    template_version integer NOT NULL,
    snapshot jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE(project_id,environment_id,creator_id,request_id),
    FOREIGN KEY(tenant_id,workspace_id,project_id) REFERENCES cloud_control.projects(tenant_id,workspace_id,id),
    FOREIGN KEY(project_id,environment_id) REFERENCES cloud_control.environments(project_id,id),
    FOREIGN KEY(template_key,template_version) REFERENCES cloud_blueprints.templates(key,version)
);
-- A published recipe or saved snapshot must be replaced by a new version/plan, never edited in place.
CREATE FUNCTION cloud_blueprints.reject_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    RAISE EXCEPTION 'blueprint records are immutable' USING ERRCODE='P0001';
END $$;
CREATE TRIGGER cloud_template_immutable BEFORE UPDATE OR DELETE ON cloud_blueprints.templates
    FOR EACH ROW EXECUTE FUNCTION cloud_blueprints.reject_mutation();
CREATE TRIGGER cloud_blueprint_immutable BEFORE UPDATE OR DELETE ON cloud_blueprints.plans
    FOR EACH ROW EXECUTE FUNCTION cloud_blueprints.reject_mutation();
CREATE INDEX cloud_blueprint_environment ON cloud_blueprints.plans(project_id,environment_id,created_at DESC,id);
REVOKE ALL ON ALL TABLES IN SCHEMA cloud_blueprints FROM PUBLIC,neumae_runtime;

CREATE FUNCTION cloud_blueprints.template_json(r cloud_blueprints.templates,p cloud_pricing.policies) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('key',r.key,'version',r.version::text,'title',r.title,'description',r.description,
        'maintenance_scope',r.maintenance_scope,'nodes',r.nodes,'policy',cloud_pricing.policy(p))
$$;
CREATE FUNCTION public.neumae_cloud_templates(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    RETURN (SELECT coalesce(jsonb_agg(cloud_blueprints.template_json(r,p) ORDER BY r.key,r.version DESC),'[]'::jsonb)
        FROM cloud_blueprints.templates r JOIN cloud_pricing.policies p ON r.policy_key=p.key
        WHERE p.scope='template');
END $$;

CREATE FUNCTION cloud_blueprints.assert_environment(t uuid,w uuid,p uuid,e uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_project(t,w,p);
    IF NOT EXISTS(SELECT 1 FROM cloud_control.environments WHERE project_id=p AND id=e) THEN
        RAISE EXCEPTION 'cloud environment not found' USING ERRCODE='P0002';
    END IF;
END $$;

-- Compute the complete topology and the explicitly partial provider-capacity estimate at the server.
-- A template estimate uses its own versioned markup; reuse the existing catalog validator
-- and exact supplier rate calculation (never trust a client supplier amount).
CREATE FUNCTION cloud_blueprints.preview(p uuid, spec jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE r cloud_blueprints.templates; policy cloud_pricing.policies; node jsonb; chosen jsonb;
    k text; v jsonb; selected text[]; node_ids text[]:='{}'; dependencies jsonb; opts jsonb;
    nodes jsonb:='[]'; lines jsonb:='[]'; omitted jsonb:='[]'; priced text[]:='{}';
    svc cloud_control.services; estimate jsonb; sel jsonb; currency text; bps integer;
    supplier numeric:=0; markup numeric:=0; subtotal numeric:=0; cost numeric; fee numeric;
    budget bigint; project_budget bigint; project_accepted numeric; minor numeric; valid_until timestamptz;
    budget_state text:='not-evaluated'; quote_currency text:='';
BEGIN
    IF spec IS NULL OR jsonb_typeof(spec)<>'object'
        OR NOT (spec ?& ARRAY['template_key','template_version','policy_version','name','traffic','reliability',
            'provider','region','budget_usd_minor','markup_bps','optional_components','selections'])
        OR (SELECT count(*) FROM jsonb_object_keys(spec))<>12 THEN
        RAISE EXCEPTION 'invalid blueprint specification' USING ERRCODE='22023';
    END IF;
    FOR k,v IN SELECT key,value FROM jsonb_each(spec) LOOP
        IF k IN ('optional_components','selections') THEN
            IF jsonb_typeof(v)<>'array' THEN RAISE EXCEPTION 'invalid blueprint arrays' USING ERRCODE='22023'; END IF;
        ELSIF jsonb_typeof(v)<>'string' OR length(v#>>'{}')>96 THEN
            RAISE EXCEPTION 'invalid blueprint field' USING ERRCODE='22023';
        END IF;
    END LOOP;
    IF spec->>'template_key' !~ '^[a-z0-9-]{1,64}$'
        OR spec->>'template_version' !~ '^[1-9][0-9]{0,8}$'
        OR spec->>'policy_version' !~ '^[1-9][0-9]{0,17}$'
        OR length(spec->>'name') NOT BETWEEN 1 AND 80 OR spec->>'name'<>trim(spec->>'name') OR spec->>'name' ~ '[[:cntrl:]]'
        OR spec->>'traffic' NOT IN ('development','steady','growing')
        OR spec->>'reliability' NOT IN ('standard','high-availability','disaster-recovery')
        OR spec->>'provider' NOT IN ('recommend','digitalocean','hetzner','runpod','ovhcloud','vultr','hostinger','other')
        OR spec->>'region' NOT IN ('recommend','canada','united-states','europe')
        OR spec->>'budget_usd_minor' !~ '^(|[1-9][0-9]{0,8})$'
        OR spec->>'markup_bps' !~ '^(|[1-9][0-9]{0,5})$'
        OR jsonb_array_length(spec->'optional_components')>16 OR jsonb_array_length(spec->'selections')>8
        THEN RAISE EXCEPTION 'invalid blueprint preferences' USING ERRCODE='22023'; END IF;
    SELECT * INTO r FROM cloud_blueprints.templates
        WHERE key=spec->>'template_key' AND version=(spec->>'template_version')::integer;
    IF NOT FOUND THEN RAISE EXCEPTION 'template version not found' USING ERRCODE='P0002'; END IF;
    SELECT * INTO policy FROM cloud_pricing.policies WHERE key=r.policy_key AND scope='template' FOR SHARE;
    IF NOT FOUND OR policy.version<>(spec->>'policy_version')::bigint THEN
        RAISE EXCEPTION 'template pricing policy changed' USING ERRCODE='P0001'; END IF;
    bps:=coalesce(nullif(spec->>'markup_bps','')::integer,policy.default_bps);
    IF bps NOT BETWEEN policy.minimum_bps AND policy.maximum_bps THEN
        RAISE EXCEPTION 'template markup outside policy' USING ERRCODE='22023'; END IF;
    budget:=nullif(spec->>'budget_usd_minor','')::bigint;

    -- Only optional component keys from the approved, pinned recipe can be selected.
    selected:=ARRAY(SELECT value#>>'{}' FROM jsonb_array_elements(spec->'optional_components'));
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(spec->'optional_components') x
        WHERE jsonb_typeof(x)<>'string' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r.nodes) n
            WHERE n->>'id'=x#>>'{}' AND n->>'required'='false'))
        OR cardinality(selected)<>(SELECT count(DISTINCT id) FROM unnest(selected) id) THEN
        RAISE EXCEPTION 'invalid optional components' USING ERRCODE='22023';
    END IF;
    -- Recipe order is topological. Every required dependency must already be included.
    -- Optional dependencies are included only when their component is selected.
    FOR node IN SELECT value FROM jsonb_array_elements(r.nodes) LOOP
        IF node->>'required'='true' OR node->>'id'=ANY(selected) THEN
            IF node->>'id'=ANY(node_ids) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(node->'dependencies') d
                WHERE NOT d=ANY(node_ids)) THEN
                RAISE EXCEPTION 'blueprint dependency missing' USING ERRCODE='22023'; END IF;
            opts:=coalesce((SELECT jsonb_agg(d ORDER BY ord)
                FROM jsonb_array_elements_text(node->'optional_dependencies') WITH ORDINALITY x(d,ord)
                WHERE d=ANY(node_ids)),'[]'::jsonb);
            dependencies:=(node->'dependencies')||opts;
            nodes:=nodes||jsonb_build_array((node-'optional_dependencies')||jsonb_build_object('dependencies',dependencies));
            node_ids:=array_append(node_ids,node->>'id');
        END IF;
    END LOOP;

    FOR chosen IN SELECT value FROM jsonb_array_elements(spec->'selections') LOOP
        IF jsonb_typeof(chosen)<>'object' OR NOT(chosen ?& ARRAY['component_key','selection'])
            OR (SELECT count(*) FROM jsonb_object_keys(chosen))<>2 OR jsonb_typeof(chosen->'component_key')<>'string'
            OR jsonb_typeof(chosen->'selection')<>'object' THEN
            RAISE EXCEPTION 'invalid component selection' USING ERRCODE='22023'; END IF;
        k:=chosen->>'component_key'; sel:=chosen->'selection';
        SELECT n INTO node FROM jsonb_array_elements(nodes) n WHERE n->>'id'=k;
        IF NOT FOUND OR node->>'price_basis'='' OR k=ANY(priced)
            OR sel->>'resource_kind' IS DISTINCT FROM 'cpu' OR sel->>'markup_bps' IS DISTINCT FROM '' THEN
            RAISE EXCEPTION 'unsupported or repeated component selection' USING ERRCODE='22023'; END IF;
        -- Price an explicit raw CPU capacity intent, never infer a managed service price.
        -- Resource markup is ignored; the template policy determines all fees.
        svc.kind:='server';
        estimate:=cloud_pricing.estimate(svc,sel);
        currency:=estimate->>'currency';
        IF quote_currency<>'' AND currency<>quote_currency THEN
            RAISE EXCEPTION 'mixed currency blueprint estimates unsupported' USING ERRCODE='22023'; END IF;
        quote_currency:=currency;
        cost:=(estimate->>'supplier_estimate')::numeric;
        fee:=cost*bps*0.0001::numeric;
        supplier:=supplier+cost; markup:=markup+fee; subtotal:=subtotal+cost+fee;
        valid_until:=least(valid_until,(estimate->>'valid_until')::timestamptz);
        priced:=array_append(priced,k);
        lines:=lines||jsonb_build_array(jsonb_build_object('component_key',k,'price_basis',node->>'price_basis',
            'offer',estimate->'offer','provider',estimate->>'provider','snapshot_id',estimate->>'snapshot_id',
            'observed_at',estimate->>'observed_at','billing_basis',estimate->>'billing_basis',
            'quantity',estimate->>'quantity','hours',estimate->>'hours','currency',currency,
            'supplier_estimate',trim_scale(cost)::text,'markup_estimate',trim_scale(fee)::text,
            'subtotal',trim_scale(cost+fee)::text,'valid_until',estimate->>'valid_until'));
    END LOOP;
    SELECT coalesce(jsonb_agg(n->>'id' ORDER BY ord),'[]'::jsonb) INTO omitted
        FROM jsonb_array_elements(nodes) WITH ORDINALITY x(n,ord) WHERE NOT (n->>'id'=ANY(priced));
    IF quote_currency='USD' THEN
        minor:=ceil(subtotal*100);
        IF minor>999999999999 THEN RAISE EXCEPTION 'estimate exceeds planning bound' USING ERRCODE='22023'; END IF;
        SELECT budget_usd_minor INTO project_budget FROM cloud_control.projects WHERE id=p;
        SELECT coalesce(sum(usd_minor),0) INTO project_accepted FROM cloud_pricing.quotes WHERE project_id=p AND state='accepted';
        budget_state:=CASE WHEN (budget IS NOT NULL AND minor>budget)
            OR (project_budget IS NOT NULL AND minor+project_accepted>project_budget)
            THEN 'known-over-limit' WHEN budget IS NULL AND project_budget IS NULL THEN 'not-configured'
            ELSE 'partial-within-limit' END;
    END IF;
    IF valid_until IS NOT NULL AND valid_until<=clock_timestamp() THEN
        RAISE EXCEPTION 'blueprint price source expired' USING ERRCODE='P0001'; END IF;
    RETURN jsonb_build_object('template',cloud_blueprints.template_json(r,policy),
        'preferences',spec,'nodes',nodes,'selected_markup_bps',bps::text,
        'estimate',jsonb_build_object('status',CASE WHEN cardinality(priced)=0 THEN 'not-priced' ELSE 'partial' END,
            'currency',quote_currency,'lines',lines,'unestimated_components',omitted,
            'supplier_estimate',CASE WHEN quote_currency='' THEN '' ELSE trim_scale(supplier)::text END,
            'markup_estimate',CASE WHEN quote_currency='' THEN '' ELSE trim_scale(markup)::text END,
            'subtotal',CASE WHEN quote_currency='' THEN '' ELSE trim_scale(subtotal)::text END,
            'budget_usd_minor',coalesce(minor::text,''),'budget_status',budget_state,
            'valid_until',coalesce(valid_until::text,''),'tax_status','not-calculated','other_charges_status','not-included',
            'fx_status',CASE WHEN quote_currency='' THEN 'not-evaluated' WHEN quote_currency='USD' THEN 'not-required' ELSE 'not-configured' END,
            'capacity_confirmed',false,'complete',false,'chargeable',false),
        'capabilities_verified',false,'provisioning_enabled',false);
END $$;
CREATE FUNCTION public.neumae_cloud_blueprint_preview(t uuid,w uuid,p uuid,e uuid,spec jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    PERFORM cloud_blueprints.assert_environment(t,w,p,e);
    RETURN cloud_blueprints.preview(p,spec);
END $$;

CREATE FUNCTION cloud_blueprints.plan_json(b cloud_blueprints.plans) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',b.id,'project_id',b.project_id,'environment_id',b.environment_id,
        'created_at',b.created_at::text,'state','planned','snapshot',b.snapshot)
$$;
CREATE FUNCTION public.neumae_cloud_blueprint_create(t uuid,w uuid,p uuid,e uuid,k uuid,spec jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; b cloud_blueprints.plans; snap jsonb;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true);
    PERFORM cloud_blueprints.assert_environment(t,w,p,e);
    PERFORM cloud_control.check_request(k);
    SELECT * INTO b FROM cloud_blueprints.plans WHERE project_id=p AND environment_id=e AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF b.request_spec IS DISTINCT FROM spec THEN RAISE EXCEPTION 'blueprint idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_blueprints.plan_json(b);
    END IF;
    IF (SELECT count(*) FROM cloud_blueprints.plans WHERE project_id=p)>=100 THEN
        RAISE EXCEPTION 'project blueprint limit reached' USING ERRCODE='P0001'; END IF;
    snap:=cloud_blueprints.preview(p,spec);
    IF snap->'estimate'->>'budget_status'='known-over-limit' THEN
        RAISE EXCEPTION 'known capacity costs exceed planning budget' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_blueprints.plans(tenant_id,workspace_id,project_id,environment_id,creator_id,request_id,request_spec,
        template_key,template_version,snapshot)
        VALUES(t,w,p,e,a,k,spec,spec->>'template_key',(spec->>'template_version')::integer,snap) RETURNING * INTO b;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-blueprint-created',b.id);
    RETURN cloud_blueprints.plan_json(b);
END $$;
CREATE FUNCTION public.neumae_cloud_blueprints(t uuid,w uuid,p uuid,e uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    PERFORM cloud_blueprints.assert_environment(t,w,p,e);
    RETURN (SELECT coalesce(jsonb_agg(cloud_blueprints.plan_json(b) ORDER BY b.created_at DESC,b.id),'[]'::jsonb)
        FROM cloud_blueprints.plans b WHERE tenant_id=t AND workspace_id=w AND project_id=p AND environment_id=e);
END $$;
CREATE FUNCTION public.neumae_cloud_blueprint(t uuid,w uuid,p uuid,e uuid,bid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b cloud_blueprints.plans;
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    PERFORM cloud_blueprints.assert_environment(t,w,p,e);
    SELECT * INTO b FROM cloud_blueprints.plans WHERE id=bid AND tenant_id=t AND workspace_id=w AND project_id=p AND environment_id=e;
    IF NOT FOUND THEN RAISE EXCEPTION 'blueprint not found' USING ERRCODE='P0002'; END IF;
    RETURN cloud_blueprints.plan_json(b);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cloud_blueprints FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_cloud_templates(uuid,uuid),
    public.neumae_cloud_blueprint_preview(uuid,uuid,uuid,uuid,jsonb),
    public.neumae_cloud_blueprint_create(uuid,uuid,uuid,uuid,uuid,jsonb),
    public.neumae_cloud_blueprints(uuid,uuid,uuid,uuid),public.neumae_cloud_blueprint(uuid,uuid,uuid,uuid,uuid)
    FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_templates(uuid,uuid),
    public.neumae_cloud_blueprint_preview(uuid,uuid,uuid,uuid,jsonb),
    public.neumae_cloud_blueprint_create(uuid,uuid,uuid,uuid,uuid,jsonb),
    public.neumae_cloud_blueprints(uuid,uuid,uuid,uuid),public.neumae_cloud_blueprint(uuid,uuid,uuid,uuid,uuid)
    TO neumae_runtime;
