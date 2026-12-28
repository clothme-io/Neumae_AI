-- Cloud planning estimates only. No provider operation, invoice, payment or spending authority.
CREATE SCHEMA cloud_pricing;
REVOKE ALL ON SCHEMA cloud_pricing FROM PUBLIC,neumae_runtime;
CREATE TABLE cloud_pricing.policies (
    key text PRIMARY KEY,
    scope text NOT NULL CHECK(scope IN ('resource','template')),
    minimum_bps integer NOT NULL CHECK(minimum_bps>=1000),
    default_bps integer NOT NULL,
    maximum_bps integer NOT NULL CHECK(maximum_bps<=100000),
    version bigint NOT NULL DEFAULT 1,
    CHECK(minimum_bps<=default_bps AND default_bps<=maximum_bps AND version>=1)
);
INSERT INTO cloud_pricing.policies(key,scope,minimum_bps,default_bps,maximum_bps) VALUES
    ('cpu','resource',1000,1000,10000),('gpu','resource',1000,1000,10000),
    ('storage','resource',1000,1000,10000),('full-backend','template',1000,2000,10000),
    ('kubernetes-backend','template',1000,2500,10000);
CREATE TABLE cloud_pricing.policy_audit (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_key text NOT NULL REFERENCES cloud_pricing.policies(key),
    previous jsonb NOT NULL, current_policy jsonb NOT NULL,
    operator text NOT NULL, happened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE cloud_pricing.tenant_budgets (
    tenant_id uuid PRIMARY KEY REFERENCES public.account_tenants(id),
    monthly_usd_minor bigint NOT NULL CHECK(monthly_usd_minor BETWEEN 1 AND 999999999999),
    version bigint NOT NULL DEFAULT 1 CHECK(version>=1),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Enforce the service/project relationship on every stored quote.
ALTER TABLE cloud_control.services ADD CONSTRAINT cloud_services_project_id_unique UNIQUE(project_id,id);
CREATE TABLE cloud_pricing.quotes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    service_id uuid NOT NULL,
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    request_spec jsonb NOT NULL,
    estimate jsonb NOT NULL,
    provider text NOT NULL REFERENCES cloud_catalog.providers(id),
    snapshot_id uuid NOT NULL,
    policy_key text NOT NULL REFERENCES cloud_pricing.policies(key),
    policy_version bigint NOT NULL,
    project_version bigint NOT NULL,
    service_version bigint NOT NULL,
    usd_minor bigint CHECK(usd_minor BETWEEN 0 AND 999999999999),
    state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','accepted','superseded','released')),
    budget_status text NOT NULL DEFAULT 'not-evaluated' CHECK(budget_status IN ('not-evaluated','within-limit','threshold-reached')),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    expires_at timestamptz NOT NULL,
    accepted_at timestamptz,
    accepted_by uuid REFERENCES public.account_identities(id),
    CHECK(expires_at>=created_at),
    CHECK((state='draft')=(accepted_at IS NULL)),
    UNIQUE(project_id,service_id,creator_id,request_id),
    FOREIGN KEY(tenant_id,workspace_id,project_id) REFERENCES cloud_control.projects(tenant_id,workspace_id,id),
    FOREIGN KEY(project_id,service_id) REFERENCES cloud_control.services(project_id,id)
);
CREATE UNIQUE INDEX cloud_active_service_estimate ON cloud_pricing.quotes(service_id) WHERE state='accepted';
CREATE INDEX cloud_tenant_estimates ON cloud_pricing.quotes(tenant_id,project_id) WHERE state='accepted';
CREATE INDEX cloud_quote_service_history ON cloud_pricing.quotes(project_id,service_id,created_at DESC,id);
CREATE TABLE cloud_pricing.budget_audit (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.account_tenants(id),
    actor_id uuid NOT NULL REFERENCES public.account_identities(id),
    previous_minor bigint, current_minor bigint NOT NULL,
    version bigint NOT NULL, happened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON ALL TABLES IN SCHEMA cloud_pricing FROM PUBLIC,neumae_runtime;

CREATE FUNCTION cloud_pricing.policy(j cloud_pricing.policies) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('key',j.key,'scope',j.scope,'minimum_bps',j.minimum_bps::text,
        'default_bps',j.default_bps::text,'maximum_bps',j.maximum_bps::text,'version',j.version::text)
$$;

CREATE FUNCTION public.neumae_cloud_pricing_policy_update(k text,expected bigint,minimum integer,standard integer,maximum integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old cloud_pricing.policies; updated cloud_pricing.policies;
BEGIN
    SELECT * INTO old FROM cloud_pricing.policies WHERE key=k FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'pricing policy not found' USING ERRCODE='P0002'; END IF;
    IF expected IS NULL OR expected<>old.version THEN RAISE EXCEPTION 'pricing policy version conflict' USING ERRCODE='P0001'; END IF;
    IF minimum IS NULL OR standard IS NULL OR maximum IS NULL OR minimum<1000 OR minimum>standard OR standard>maximum OR maximum>100000 THEN
        RAISE EXCEPTION 'invalid pricing policy' USING ERRCODE='22023';
    END IF;
    UPDATE cloud_pricing.policies SET minimum_bps=minimum,default_bps=standard,maximum_bps=maximum,version=version+1
        WHERE key=k RETURNING * INTO updated;
    INSERT INTO cloud_pricing.policy_audit(policy_key,previous,current_policy,operator)
        VALUES(k,cloud_pricing.policy(old),cloud_pricing.policy(updated),session_user);
    RETURN cloud_pricing.policy(updated);
END $$;

CREATE FUNCTION public.neumae_cloud_pricing_policies(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    RETURN (SELECT jsonb_agg(cloud_pricing.policy(p) ORDER BY p.scope,p.key) FROM cloud_pricing.policies p);
END $$;

CREATE FUNCTION cloud_pricing.assert_finance(t uuid,w uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true);
    IF NOT EXISTS(SELECT 1 FROM public.account_memberships WHERE tenant_id=t AND identity_id=a AND role IN ('owner','administrator')) THEN
        RAISE EXCEPTION 'financial planning permission denied' USING ERRCODE='42501';
    END IF;
    RETURN a;
END $$;

CREATE FUNCTION cloud_pricing.service(t uuid,w uuid,p uuid,s uuid) RETURNS cloud_control.services
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE j cloud_control.services;
BEGIN
    PERFORM cloud_control.assert_project(t,w,p);
    SELECT * INTO j FROM cloud_control.services WHERE project_id=p AND id=s;
    IF NOT FOUND THEN RAISE EXCEPTION 'service plan not found' USING ERRCODE='P0002'; END IF;
    RETURN j;
END $$;

-- Exact numeric arithmetic. Bound every input and derive every price from a private snapshot.
CREATE FUNCTION cloud_pricing.estimate(svc cloud_control.services,selection jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE snap cloud_catalog.snapshots; policy cloud_pricing.policies; offer jsonb; k text; v jsonb;
    provider_id text; resource text; sku_id text; loc text; basis text; qty integer; hrs integer; bps integer;
    hourly numeric; monthly numeric; cost numeric; fee numeric; subtotal numeric; hourly_total numeric; monthly_total numeric;
BEGIN
    IF selection IS NULL OR jsonb_typeof(selection)<>'object'
        OR NOT (selection ?& ARRAY['provider','snapshot_id','sku','region','resource_kind','quantity','billing_basis','hours','markup_bps'])
        OR (SELECT count(*) FROM jsonb_object_keys(selection))<>9 THEN
        RAISE EXCEPTION 'invalid quote selection' USING ERRCODE='22023';
    END IF;
    FOR k,v IN SELECT key,value FROM jsonb_each(selection) LOOP
        IF jsonb_typeof(v)<>'string' OR length(v#>>'{}')>96 OR (v#>>'{}') !~ '^[A-Za-z0-9._-]*$' THEN
            RAISE EXCEPTION 'invalid selection field' USING ERRCODE='22023';
        END IF;
    END LOOP;
    provider_id:=selection->>'provider'; resource:=selection->>'resource_kind'; sku_id:=selection->>'sku';
    loc:=selection->>'region'; basis:=selection->>'billing_basis';
    IF selection->>'snapshot_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR selection->>'quantity' !~ '^[1-9][0-9]{0,4}$'
        OR selection->>'hours' !~ '^(|[1-9][0-9]{0,2})$'
        OR selection->>'markup_bps' !~ '^(|[1-9][0-9]{0,5})$'
        OR resource NOT IN ('cpu','gpu','storage') OR basis NOT IN ('hourly','monthly')
        OR sku_id='' THEN RAISE EXCEPTION 'invalid quote selection' USING ERRCODE='22023'; END IF;
    qty:=(selection->>'quantity')::integer; hrs:=coalesce(nullif(selection->>'hours','')::integer,0);
    IF qty>10000 OR (basis='hourly' AND (hrs NOT BETWEEN 1 AND 744 OR resource='storage'))
        OR (basis='monthly' AND hrs<>0)
        OR (resource='cpu' AND svc.kind NOT IN ('app','server','virtual','train','serve'))
        OR (resource='gpu' AND svc.kind NOT IN ('gpu','train','serve'))
        OR (resource='storage' AND svc.kind NOT IN ('storage','volume'))
        THEN RAISE EXCEPTION 'unsupported service or billing basis' USING ERRCODE='22023'; END IF;
    SELECT * INTO snap FROM cloud_catalog.snapshots WHERE cloud_catalog.snapshots.provider=provider_id FOR SHARE;
    IF NOT FOUND OR snap.snapshot_id IS DISTINCT FROM (selection->>'snapshot_id')::uuid
        OR snap.observed_at <= clock_timestamp()-interval '24 hours' THEN
        RAISE EXCEPTION 'catalog stale or changed' USING ERRCODE='P0001';
    END IF;
    SELECT x INTO offer FROM jsonb_array_elements(snap.offers) x
        WHERE x->>'sku'=sku_id AND x->>'region'=loc AND x->>'resource_kind'=resource;
    IF NOT FOUND THEN RAISE EXCEPTION 'provider offer not found' USING ERRCODE='P0002'; END IF;
    IF offer->>'availability'='unavailable' THEN RAISE EXCEPTION 'provider offer unavailable' USING ERRCODE='P0001'; END IF;
    SELECT * INTO policy FROM cloud_pricing.policies WHERE key=resource AND scope='resource' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'pricing policy unavailable' USING ERRCODE='P0001'; END IF;
    bps:=coalesce(nullif(selection->>'markup_bps','')::integer,policy.default_bps);
    IF bps NOT BETWEEN policy.minimum_bps AND policy.maximum_bps THEN
        RAISE EXCEPTION 'markup outside policy' USING ERRCODE='22023';
    END IF;
    hourly:=nullif(offer->>'hourly','')::numeric;
    monthly:=nullif(offer->>'monthly','')::numeric;
    cost:=CASE WHEN basis='hourly' THEN hourly*qty*hrs ELSE monthly*qty END;
    IF cost IS NULL THEN RAISE EXCEPTION 'source rate unavailable' USING ERRCODE='P0001'; END IF;
    -- Multiplication by an exact decimal, not division or floating-point rounding.
    fee:=cost*bps*0.0001::numeric; subtotal:=cost+fee;
    hourly_total:=hourly*qty*(1+bps*0.0001::numeric);
    monthly_total:=monthly*qty*(1+bps*0.0001::numeric);
    RETURN jsonb_build_object(
        'offer',offer,'provider',provider_id,'snapshot_id',snap.snapshot_id,'observed_at',snap.observed_at::text,
        'policy',cloud_pricing.policy(policy),'markup_bps',bps::text,'quantity',qty::text,
        'billing_basis',basis,'hours',CASE WHEN hrs=0 THEN '' ELSE hrs::text END,
        'currency',offer->>'currency','tax_basis',offer->>'tax_basis',
        'supplier_estimate',trim_scale(cost)::text,'markup_estimate',trim_scale(fee)::text,
        'subtotal',trim_scale(subtotal)::text,'hourly_subtotal',coalesce(trim_scale(hourly_total)::text,''),
        'monthly_rate_subtotal',coalesce(trim_scale(monthly_total)::text,''),
        'tax_status','not-calculated','fx_status',CASE WHEN offer->>'currency'='USD' THEN 'not-required' ELSE 'not-configured' END,
        'other_charges_status','not-included','capacity_confirmed',false,'chargeable',false,
        'valid_until',least(clock_timestamp()+interval '15 minutes',snap.observed_at+interval '24 hours')::text);
END $$;

CREATE FUNCTION public.neumae_cloud_pricing_compare(t uuid,w uuid,p uuid,s uuid,selections jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE svc cloud_control.services; selection jsonb; result jsonb:='[]'::jsonb;
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    svc:=cloud_pricing.service(t,w,p,s);
    IF selections IS NULL OR jsonb_typeof(selections)<>'array' OR jsonb_array_length(selections) NOT BETWEEN 1 AND 8 THEN
        RAISE EXCEPTION 'invalid comparison size' USING ERRCODE='22023';
    END IF;
    FOR selection IN SELECT value FROM jsonb_array_elements(selections) LOOP
        result:=result||jsonb_build_array(cloud_pricing.estimate(svc,selection));
    END LOOP;
    RETURN result;
END $$;

CREATE FUNCTION cloud_pricing.quote(j cloud_pricing.quotes) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',j.id,'project_id',j.project_id,'service_id',j.service_id,
        'state',CASE WHEN j.state='draft' AND j.expires_at<=statement_timestamp() THEN 'expired' ELSE j.state END,
        'estimate',j.estimate,'budget_usd_minor',coalesce(j.usd_minor::text,''),'budget_status',j.budget_status,
        'created_at',j.created_at::text,'expires_at',j.expires_at::text,'accepted_at',coalesce(j.accepted_at::text,''))
$$;

CREATE FUNCTION public.neumae_cloud_quote_create(t uuid,w uuid,p uuid,s uuid,k uuid,selection jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; svc cloud_control.services; proj cloud_control.projects; j cloud_pricing.quotes; est jsonb; minor numeric;
BEGIN
    a:=cloud_control.assert_workspace(t,w,true); PERFORM cloud_control.check_request(k);
    svc:=cloud_pricing.service(t,w,p,s);
    SELECT * INTO j FROM cloud_pricing.quotes WHERE project_id=p AND service_id=s AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF j.request_spec IS DISTINCT FROM selection THEN RAISE EXCEPTION 'quote idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_pricing.quote(j);
    END IF;
    IF (SELECT count(*) FROM cloud_pricing.quotes WHERE project_id=p)>=1000 THEN
        RAISE EXCEPTION 'quote history limit reached' USING ERRCODE='P0001';
    END IF;
    SELECT * INTO proj FROM cloud_control.projects WHERE id=p;
    est:=cloud_pricing.estimate(svc,selection);
    IF est->>'currency'='USD' THEN
        minor:=ceil((est->>'subtotal')::numeric*100);
        IF minor>999999999999 THEN RAISE EXCEPTION 'estimate exceeds planning bound' USING ERRCODE='22023'; END IF;
    END IF;
    INSERT INTO cloud_pricing.quotes(tenant_id,workspace_id,project_id,service_id,creator_id,request_id,request_spec,
        estimate,provider,snapshot_id,policy_key,policy_version,project_version,service_version,usd_minor,expires_at)
    VALUES(t,w,p,s,a,k,selection,est,est->>'provider',(est->>'snapshot_id')::uuid,
        est->'policy'->>'key',(est->'policy'->>'version')::bigint,proj.version,svc.version,minor::bigint,(est->>'valid_until')::timestamptz)
    RETURNING * INTO j;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-quote-created',j.id);
    RETURN cloud_pricing.quote(j);
END $$;

CREATE FUNCTION public.neumae_cloud_quotes(t uuid,w uuid,p uuid,s uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false); PERFORM cloud_pricing.service(t,w,p,s);
    RETURN (SELECT coalesce(jsonb_agg(cloud_pricing.quote(x.j) ORDER BY (x.j).created_at DESC,(x.j).id),'[]'::jsonb)
        FROM (SELECT q AS j FROM cloud_pricing.quotes q WHERE project_id=p AND service_id=s ORDER BY created_at DESC,id LIMIT 100) x);
END $$;

CREATE FUNCTION public.neumae_cloud_quote(t uuid,w uuid,p uuid,s uuid,qid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j cloud_pricing.quotes;
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false); PERFORM cloud_pricing.service(t,w,p,s);
    SELECT * INTO j FROM cloud_pricing.quotes WHERE id=qid AND tenant_id=t AND workspace_id=w AND project_id=p AND service_id=s;
    IF NOT FOUND THEN RAISE EXCEPTION 'quote not found' USING ERRCODE='P0002'; END IF;
    RETURN cloud_pricing.quote(j);
END $$;

CREATE FUNCTION public.neumae_cloud_quote_accept(t uuid,w uuid,p uuid,s uuid,qid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_pricing.quotes; svc cloud_control.services; proj cloud_control.projects;
    tenant_limit bigint; tenant_total numeric; project_total numeric; policy_version_now bigint; current_snapshot uuid;
BEGIN
    a:=cloud_pricing.assert_finance(t,w); svc:=cloud_pricing.service(t,w,p,s);
    SELECT * INTO j FROM cloud_pricing.quotes WHERE id=qid AND tenant_id=t AND workspace_id=w AND project_id=p AND service_id=s FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'quote not found' USING ERRCODE='P0002'; END IF;
    -- Retries never reactivate superseded or released quotes.
    IF j.state<>'draft' THEN RETURN cloud_pricing.quote(j); END IF;
    IF j.expires_at<=clock_timestamp() OR j.usd_minor IS NULL THEN RAISE EXCEPTION 'expired or non-USD quote' USING ERRCODE='P0001'; END IF;
    SELECT * INTO proj FROM cloud_control.projects WHERE id=p;
    SELECT version INTO policy_version_now FROM cloud_pricing.policies WHERE key=j.policy_key FOR SHARE;
    SELECT snapshot_id INTO current_snapshot FROM cloud_catalog.snapshots WHERE provider=j.provider
        AND observed_at>clock_timestamp()-interval '24 hours' FOR SHARE;
    IF proj.version<>j.project_version OR svc.version<>j.service_version
        OR policy_version_now IS DISTINCT FROM j.policy_version OR current_snapshot IS DISTINCT FROM j.snapshot_id THEN
        RAISE EXCEPTION 'quote source or plan version changed' USING ERRCODE='P0001';
    END IF;
    SELECT monthly_usd_minor INTO tenant_limit FROM cloud_pricing.tenant_budgets WHERE tenant_id=t;
    -- Serialize through the existing tenant advisory lock. Replace one active estimate per service atomically.
    SELECT coalesce(sum(usd_minor),0)+j.usd_minor INTO tenant_total FROM cloud_pricing.quotes
        WHERE tenant_id=t AND state='accepted' AND service_id<>s;
    SELECT coalesce(sum(usd_minor),0)+j.usd_minor INTO project_total FROM cloud_pricing.quotes
        WHERE project_id=p AND state='accepted' AND service_id<>s;
    IF tenant_limit IS NULL OR tenant_total>tenant_limit OR (proj.budget_usd_minor IS NOT NULL AND project_total>proj.budget_usd_minor)
        OR (svc.budget_usd_minor IS NOT NULL AND j.usd_minor>svc.budget_usd_minor) THEN
        RAISE EXCEPTION 'planning budget exceeded or not configured' USING ERRCODE='P0001';
    END IF;
    IF j.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'expired or non-USD quote' USING ERRCODE='P0001'; END IF;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        SELECT gen_random_uuid(),a,t,'cloud-planning-quote-superseded',id FROM cloud_pricing.quotes WHERE service_id=s AND state='accepted';
    UPDATE cloud_pricing.quotes SET state='superseded' WHERE service_id=s AND state='accepted';
    UPDATE cloud_pricing.quotes SET state='accepted',accepted_at=clock_timestamp(),accepted_by=a,
        budget_status=CASE WHEN proj.budget_usd_minor IS NOT NULL AND project_total*100>=proj.budget_usd_minor::numeric*proj.budget_threshold::integer
            THEN 'threshold-reached' ELSE 'within-limit' END
        WHERE id=qid RETURNING * INTO j;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-planning-quote-accepted',j.id);
    RETURN cloud_pricing.quote(j);
END $$;

CREATE FUNCTION public.neumae_cloud_quote_release(t uuid,w uuid,p uuid,s uuid,qid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_pricing.quotes;
BEGIN
    a:=cloud_pricing.assert_finance(t,w); PERFORM cloud_pricing.service(t,w,p,s);
    SELECT * INTO j FROM cloud_pricing.quotes WHERE id=qid AND tenant_id=t AND workspace_id=w AND project_id=p AND service_id=s FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'quote not found' USING ERRCODE='P0002'; END IF;
    IF j.state='released' OR j.state='superseded' THEN RETURN cloud_pricing.quote(j); END IF;
    IF j.state<>'accepted' THEN RAISE EXCEPTION 'quote not accepted' USING ERRCODE='P0001'; END IF;
    UPDATE cloud_pricing.quotes SET state='released' WHERE id=qid RETURNING * INTO j;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-planning-quote-released',j.id);
    RETURN cloud_pricing.quote(j);
END $$;

CREATE FUNCTION public.neumae_cloud_tenant_budget(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b cloud_pricing.tenant_budgets; used numeric;
BEGIN
    PERFORM cloud_pricing.assert_finance(t,w);
    SELECT * INTO b FROM cloud_pricing.tenant_budgets WHERE tenant_id=t;
    SELECT coalesce(sum(usd_minor),0) INTO used FROM cloud_pricing.quotes WHERE tenant_id=t AND state='accepted';
    RETURN jsonb_build_object('monthly_usd_minor',coalesce(b.monthly_usd_minor::text,''),'version',coalesce(b.version::text,'0'),
        'accepted_estimate_usd_minor',used::text,'updated_at',coalesce(b.updated_at::text,''),'spending_enabled',false);
END $$;

CREATE FUNCTION public.neumae_cloud_tenant_budget_set(t uuid,w uuid,expected bigint,limit_minor bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; b cloud_pricing.tenant_budgets; used numeric; prior_minor bigint;
BEGIN
    a:=cloud_pricing.assert_finance(t,w);
    IF limit_minor IS NULL OR limit_minor NOT BETWEEN 1 AND 999999999999 OR expected IS NULL OR expected<0 THEN
        RAISE EXCEPTION 'invalid tenant budget' USING ERRCODE='22023';
    END IF;
    SELECT * INTO b FROM cloud_pricing.tenant_budgets WHERE tenant_id=t;
    IF expected<>coalesce(b.version,0) THEN RAISE EXCEPTION 'tenant budget version conflict' USING ERRCODE='P0001'; END IF;
    prior_minor:=b.monthly_usd_minor;
    SELECT coalesce(sum(usd_minor),0) INTO used FROM cloud_pricing.quotes WHERE tenant_id=t AND state='accepted';
    IF limit_minor<used THEN RAISE EXCEPTION 'budget below accepted estimates' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_pricing.tenant_budgets(tenant_id,monthly_usd_minor) VALUES(t,limit_minor)
        ON CONFLICT(tenant_id) DO UPDATE SET monthly_usd_minor=excluded.monthly_usd_minor,version=cloud_pricing.tenant_budgets.version+1,updated_at=clock_timestamp()
        RETURNING * INTO b;
    INSERT INTO cloud_pricing.budget_audit(tenant_id,actor_id,previous_minor,current_minor,version)
        VALUES(t,a,prior_minor,b.monthly_usd_minor,b.version);
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id) VALUES(gen_random_uuid(),a,t,'cloud-planning-budget-updated',t);
    RETURN public.neumae_cloud_tenant_budget(t,w);
END $$;

-- Existing project and service planning caps cannot be reduced below accepted estimates.
CREATE FUNCTION cloud_pricing.guard_plan_budget() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE used numeric;
BEGIN
    IF NEW.budget_usd_minor IS NULL OR NEW.budget_usd_minor IS NOT DISTINCT FROM OLD.budget_usd_minor THEN RETURN NEW; END IF;
    IF TG_TABLE_NAME='projects' THEN
        SELECT coalesce(sum(usd_minor),0) INTO used FROM cloud_pricing.quotes WHERE project_id=NEW.id AND state='accepted';
    ELSE
        SELECT coalesce(sum(usd_minor),0) INTO used FROM cloud_pricing.quotes WHERE service_id=NEW.id AND state='accepted';
    END IF;
    IF NEW.budget_usd_minor<used THEN RAISE EXCEPTION 'plan budget below accepted estimates' USING ERRCODE='P0001'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER cloud_project_budget_guard BEFORE UPDATE OF budget_usd_minor ON cloud_control.projects
    FOR EACH ROW EXECUTE FUNCTION cloud_pricing.guard_plan_budget();
CREATE TRIGGER cloud_service_budget_guard BEFORE UPDATE OF budget_usd_minor ON cloud_control.services
    FOR EACH ROW EXECUTE FUNCTION cloud_pricing.guard_plan_budget();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cloud_pricing FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_cloud_pricing_policy_update(text,bigint,integer,integer,integer),
    public.neumae_cloud_pricing_policies(uuid,uuid),public.neumae_cloud_pricing_compare(uuid,uuid,uuid,uuid,jsonb),
    public.neumae_cloud_quote_create(uuid,uuid,uuid,uuid,uuid,jsonb),public.neumae_cloud_quotes(uuid,uuid,uuid,uuid),
    public.neumae_cloud_quote(uuid,uuid,uuid,uuid,uuid),public.neumae_cloud_quote_accept(uuid,uuid,uuid,uuid,uuid),
    public.neumae_cloud_quote_release(uuid,uuid,uuid,uuid,uuid),
    public.neumae_cloud_tenant_budget(uuid,uuid),public.neumae_cloud_tenant_budget_set(uuid,uuid,bigint,bigint)
    FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_pricing_policies(uuid,uuid),public.neumae_cloud_pricing_compare(uuid,uuid,uuid,uuid,jsonb),
    public.neumae_cloud_quote_create(uuid,uuid,uuid,uuid,uuid,jsonb),public.neumae_cloud_quotes(uuid,uuid,uuid,uuid),
    public.neumae_cloud_quote(uuid,uuid,uuid,uuid,uuid),public.neumae_cloud_quote_accept(uuid,uuid,uuid,uuid,uuid),
    public.neumae_cloud_quote_release(uuid,uuid,uuid,uuid,uuid),
    public.neumae_cloud_tenant_budget(uuid,uuid),public.neumae_cloud_tenant_budget_set(uuid,uuid,bigint,bigint) TO neumae_runtime;
