-- Non-chargeable financial rehearsals. No payment, real provider usage or live spending authority.
CREATE SCHEMA cloud_billing;
REVOKE ALL ON SCHEMA cloud_billing FROM PUBLIC,neumae_runtime;

-- Quote price and markup are frozen at admission. Store exact rate-second numerators,
-- not floating point dollar amounts or per-event rounded cents.
CREATE TABLE cloud_billing.reservations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    project_id uuid NOT NULL,
    service_id uuid NOT NULL,
    deployment_id uuid NOT NULL UNIQUE REFERENCES cloud_deployments.jobs(id),
    quote_id uuid NOT NULL REFERENCES cloud_pricing.quotes(id),
    creator_id uuid NOT NULL REFERENCES public.account_identities(id),
    request_id uuid NOT NULL,
    period date NOT NULL CHECK(extract(day FROM period)=1),
    provider text NOT NULL REFERENCES cloud_catalog.providers(id),
    quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 10000),
    hourly_rate numeric NOT NULL CHECK(hourly_rate>=0),
    markup_bps integer NOT NULL CHECK(markup_bps BETWEEN 1000 AND 100000),
    max_seconds integer NOT NULL CHECK(max_seconds BETWEEN 3600 AND 2678400),
    reserved_minor bigint NOT NULL CHECK(reserved_minor BETWEEN 0 AND 999999999999),
    used_seconds integer NOT NULL DEFAULT 0 CHECK(used_seconds>=0 AND used_seconds<=max_seconds),
    state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','closed')),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    closed_at timestamptz,
    UNIQUE(tenant_id,workspace_id,creator_id,request_id),
    FOREIGN KEY(tenant_id,workspace_id,project_id) REFERENCES cloud_control.projects(tenant_id,workspace_id,id),
    FOREIGN KEY(project_id,service_id) REFERENCES cloud_control.services(project_id,id),
    CHECK((state='closed')=(closed_at IS NOT NULL))
);
CREATE UNIQUE INDEX cloud_billing_open_service ON cloud_billing.reservations(service_id) WHERE state='open';
CREATE INDEX cloud_billing_period_tenant ON cloud_billing.reservations(tenant_id,period,project_id,service_id);
CREATE INDEX cloud_billing_period_workspace ON cloud_billing.reservations(tenant_id,workspace_id,period,created_at,id);
CREATE TABLE cloud_billing.receipts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id uuid NOT NULL REFERENCES cloud_billing.reservations(id),
    event_id uuid NOT NULL,
    through_seconds integer NOT NULL CHECK(through_seconds>0),
    delta_seconds integer NOT NULL CHECK(delta_seconds>0 AND delta_seconds<=through_seconds),
    supplier_numerator numeric NOT NULL CHECK(supplier_numerator>=0),
    markup_numerator numeric NOT NULL CHECK(markup_numerator>=0),
    recorder text NOT NULL,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE(reservation_id,event_id), UNIQUE(reservation_id,through_seconds)
);
CREATE TABLE cloud_billing.reconciliations (
    reservation_id uuid PRIMARY KEY REFERENCES cloud_billing.reservations(id),
    report_id uuid NOT NULL,
    expected_supplier_minor bigint NOT NULL CHECK(expected_supplier_minor>=0),
    reported_supplier_minor bigint NOT NULL CHECK(reported_supplier_minor BETWEEN 0 AND 999999999999),
    recorder text NOT NULL,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Trusted operator logins are explicitly assigned to a tenant and a narrow purpose
-- outside the customer API. Even a metering login cannot write another tenant's data.
CREATE TABLE cloud_billing.operator_scopes (
    tenant_id uuid NOT NULL REFERENCES public.account_tenants(id),
    login_name name NOT NULL,
    purpose text NOT NULL CHECK(purpose IN ('meter','reconcile')),
    PRIMARY KEY(tenant_id,login_name,purpose)
);
REVOKE ALL ON ALL TABLES IN SCHEMA cloud_billing FROM PUBLIC,neumae_runtime;

CREATE FUNCTION cloud_billing.current_period() RETURNS date
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT date_trunc('month',statement_timestamp() AT TIME ZONE 'UTC')::date
$$;
CREATE FUNCTION cloud_billing.month(p text) RETURNS date
LANGUAGE plpgsql STABLE SET search_path=pg_catalog AS $$
DECLARE d date;
BEGIN
    IF p IS NULL OR p !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' OR left(p,4)<'2000' OR left(p,4)>'9999' THEN
        RAISE EXCEPTION 'invalid billing period' USING ERRCODE='22023'; END IF;
    d:=(p||'-01')::date;
    IF d>cloud_billing.current_period() THEN RAISE EXCEPTION 'future billing period' USING ERRCODE='22023'; END IF;
    RETURN d;
END $$;
-- Exact ceiling to USD cents: div/mod avoid precision loss on tiny rates.
CREATE FUNCTION cloud_billing.minor(n numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
    SELECT div(n*100,3600)+CASE WHEN mod(n*100,3600)>0 THEN 1 ELSE 0 END
$$;
CREATE FUNCTION cloud_billing.supplier(r cloud_billing.reservations) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
    SELECT r.hourly_rate*r.quantity*r.used_seconds
$$;
CREATE FUNCTION cloud_billing.markup(r cloud_billing.reservations) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
    SELECT cloud_billing.supplier(r)*r.markup_bps*0.0001::numeric
$$;
CREATE FUNCTION cloud_billing.used_minor(r cloud_billing.reservations) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
    SELECT cloud_billing.minor(cloud_billing.supplier(r)+cloud_billing.markup(r))
$$;
CREATE FUNCTION cloud_billing.commitment(r cloud_billing.reservations) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
    SELECT CASE WHEN r.state='open' THEN r.reserved_minor ELSE cloud_billing.used_minor(r) END
$$;
CREATE FUNCTION cloud_billing.amount(n numeric) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
    SELECT trim_scale(div(n*1000000000000::numeric+1800,3600)*0.000000000001::numeric)::text
$$;
CREATE FUNCTION cloud_billing.record_json(r cloud_billing.reservations) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',r.id,'project_id',r.project_id,'service_id',r.service_id,
        'deployment_id',r.deployment_id,'quote_id',r.quote_id,'period',to_char(r.period,'YYYY-MM'),
        'provider',r.provider,'currency','USD','state',r.state,'quantity',r.quantity::text,
        'hourly_provider_rate',trim_scale(r.hourly_rate)::text,'markup_bps',r.markup_bps::text,
        'reserved_usd_minor',r.reserved_minor::text,'max_seconds',r.max_seconds::text,'used_seconds',r.used_seconds::text,
        'supplier_usd',cloud_billing.amount(cloud_billing.supplier(r)),'markup_usd',cloud_billing.amount(cloud_billing.markup(r)),
        'subtotal_usd',cloud_billing.amount(cloud_billing.supplier(r)+cloud_billing.markup(r)),
        'used_usd_minor',cloud_billing.used_minor(r)::text,'committed_usd_minor',cloud_billing.commitment(r)::text,
        'reconciliation_state',coalesce((SELECT CASE WHEN x.expected_supplier_minor=x.reported_supplier_minor THEN 'matched' ELSE 'discrepancy' END
            FROM cloud_billing.reconciliations x WHERE x.reservation_id=r.id),'unreported'),
        'created_at',r.created_at::text,'closed_at',coalesce(r.closed_at::text,''),'mode','rehearsal','chargeable',false,'spending_enabled',false)
$$;

CREATE FUNCTION public.neumae_cloud_billing_reserve(t uuid,w uuid,k uuid,d uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; j cloud_deployments.jobs; q cloud_pricing.quotes; r cloud_billing.reservations; per date;
    cap_t bigint; cap_p bigint; cap_s bigint; total_t numeric; total_p numeric; total_s numeric; rate numeric; qty integer; secs integer; bps integer; cost numeric;
BEGIN
    a:=cloud_pricing.assert_finance(t,w); PERFORM cloud_control.check_request(k);
    SELECT * INTO r FROM cloud_billing.reservations WHERE tenant_id=t AND workspace_id=w AND creator_id=a AND request_id=k;
    IF FOUND THEN
        IF r.deployment_id IS DISTINCT FROM d THEN RAISE EXCEPTION 'billing request idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_billing.record_json(r);
    END IF;
    SELECT * INTO j FROM cloud_deployments.jobs WHERE id=d AND tenant_id=t AND workspace_id=w;
    IF NOT FOUND THEN RAISE EXCEPTION 'deployment not found' USING ERRCODE='P0002'; END IF;
    IF j.state<>'validated' OR j.mode<>'rehearsal' OR cloud_deployments.gate(j)<>'ok' THEN
        RAISE EXCEPTION 'validated current rehearsal required' USING ERRCODE='P0001'; END IF;
    SELECT * INTO q FROM cloud_pricing.quotes WHERE id=j.quote_id;
    IF q.estimate->>'billing_basis'<>'hourly' OR q.estimate->>'currency'<>'USD' OR q.usd_minor IS NULL THEN
        RAISE EXCEPTION 'hourly USD rehearsal required' USING ERRCODE='P0001'; END IF;
    rate:=(q.estimate->'offer'->>'hourly')::numeric; qty:=(q.estimate->>'quantity')::integer;
    secs:=(q.estimate->>'hours')::integer*3600; bps:=(q.estimate->>'markup_bps')::integer;
    cost:=cloud_billing.minor(rate*qty*secs*(1+bps*0.0001::numeric));
    IF cost IS NULL OR cost<>q.usd_minor THEN RAISE EXCEPTION 'quote arithmetic mismatch' USING ERRCODE='P0001'; END IF;
    per:=cloud_billing.current_period();
    IF EXISTS(SELECT 1 FROM cloud_billing.reservations WHERE deployment_id=d OR (service_id=j.service_id AND state='open'))
        OR (SELECT count(*) FROM cloud_billing.reservations WHERE tenant_id=t AND period=per)>=1000
        OR (SELECT count(*) FROM cloud_billing.reservations WHERE tenant_id=t AND workspace_id=w AND period=per)>=100 THEN
        RAISE EXCEPTION 'rehearsal billing quota exceeded' USING ERRCODE='P0001'; END IF;
    SELECT monthly_usd_minor INTO cap_t FROM cloud_pricing.tenant_budgets WHERE tenant_id=t;
    SELECT budget_usd_minor INTO cap_p FROM cloud_control.projects WHERE id=j.project_id;
    SELECT budget_usd_minor INTO cap_s FROM cloud_control.services WHERE id=j.service_id;
    SELECT coalesce(sum(cloud_billing.commitment(x)),0)+cost,
        coalesce(sum(cloud_billing.commitment(x)) FILTER (WHERE x.project_id=j.project_id),0)+cost,
        coalesce(sum(cloud_billing.commitment(x)) FILTER (WHERE x.service_id=j.service_id),0)+cost
        INTO total_t,total_p,total_s FROM cloud_billing.reservations x WHERE x.tenant_id=t AND x.period=per;
    IF cap_t IS NULL OR cap_p IS NULL OR cap_s IS NULL OR total_t>cap_t OR total_p>cap_p OR total_s>cap_s THEN
        RAISE EXCEPTION 'rehearsal spending limit exceeded or not configured' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_billing.reservations(tenant_id,workspace_id,project_id,service_id,deployment_id,quote_id,creator_id,request_id,
        period,provider,quantity,hourly_rate,markup_bps,max_seconds,reserved_minor)
    VALUES(t,w,j.project_id,j.service_id,d,q.id,a,k,per,j.provider,qty,rate,bps,secs,cost::bigint) RETURNING * INTO r;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-billing-rehearsal-reserved',r.id);
    RETURN cloud_billing.record_json(r);
END $$;

CREATE FUNCTION cloud_billing.scoped(t uuid,w uuid,rid uuid) RETURNS cloud_billing.reservations
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE r cloud_billing.reservations;
BEGIN
    SELECT * INTO r FROM cloud_billing.reservations WHERE id=rid AND tenant_id=t AND workspace_id=w FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'billing reservation not found' USING ERRCODE='P0002'; END IF;
    RETURN r;
END $$;
CREATE FUNCTION public.neumae_cloud_billing_close(t uuid,w uuid,rid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; r cloud_billing.reservations;
BEGIN
    a:=cloud_pricing.assert_finance(t,w); r:=cloud_billing.scoped(t,w,rid);
    IF r.state='closed' THEN RETURN cloud_billing.record_json(r); END IF;
    UPDATE cloud_billing.reservations SET state='closed',closed_at=clock_timestamp() WHERE id=rid RETURNING * INTO r;
    INSERT INTO public.account_audit(id,actor_id,tenant_id,action,target_id)
        VALUES(gen_random_uuid(),a,t,'cloud-billing-rehearsal-closed',r.id);
    RETURN cloud_billing.record_json(r);
END $$;
CREATE FUNCTION cloud_billing.assert_operator(t uuid,purpose_required text) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    -- Reject an unassigned tenant before acquiring its lock, then recheck under the lock.
    IF NOT EXISTS(SELECT 1 FROM cloud_billing.operator_scopes WHERE tenant_id=t AND login_name=session_user AND purpose=purpose_required) THEN
        RAISE EXCEPTION 'billing operator scope denied' USING ERRCODE='42501'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(t::text,1));
    PERFORM 1 FROM cloud_billing.operator_scopes WHERE tenant_id=t AND login_name=session_user AND purpose=purpose_required FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'billing operator scope denied' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION cloud_billing.receipt_json(x cloud_billing.receipts) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('id',x.id,'event_id',x.event_id,'through_seconds',x.through_seconds::text,
        'delta_seconds',x.delta_seconds::text,'supplier_usd',cloud_billing.amount(x.supplier_numerator),
        'markup_usd',cloud_billing.amount(x.markup_numerator),'recorded_at',x.recorded_at::text,'mode','rehearsal','chargeable',false)
$$;
-- Only a scoped trusted rehearsal meter can add monotonic cumulative observations.
-- A duplicate request returns its original receipt; never charge the same seconds twice.
CREATE FUNCTION public.neumae_cloud_billing_record(t uuid,w uuid,rid uuid,e uuid,observed_seconds integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r cloud_billing.reservations; x cloud_billing.receipts; delta integer; n numeric;
BEGIN
    PERFORM cloud_billing.assert_operator(t,'meter'); PERFORM cloud_control.check_request(e);
    r:=cloud_billing.scoped(t,w,rid);
    SELECT * INTO x FROM cloud_billing.receipts WHERE reservation_id=rid AND event_id=e;
    IF FOUND THEN
        IF x.through_seconds IS DISTINCT FROM observed_seconds THEN RAISE EXCEPTION 'meter event idempotency conflict' USING ERRCODE='P0001'; END IF;
        RETURN cloud_billing.receipt_json(x);
    END IF;
    IF r.state<>'open' OR r.period<>cloud_billing.current_period() OR observed_seconds IS NULL OR observed_seconds<=r.used_seconds OR observed_seconds>r.max_seconds
        THEN RAISE EXCEPTION 'rehearsal meter limit or sequence rejected' USING ERRCODE='P0001'; END IF;
    IF (SELECT count(*) FROM cloud_billing.receipts WHERE reservation_id=rid)>=1000 THEN
        RAISE EXCEPTION 'rehearsal receipt quota exceeded' USING ERRCODE='P0001'; END IF;
    delta:=observed_seconds-r.used_seconds; n:=r.hourly_rate*r.quantity*delta; r.used_seconds:=observed_seconds;
    IF cloud_billing.used_minor(r)>r.reserved_minor THEN RAISE EXCEPTION 'reservation exhausted' USING ERRCODE='P0001'; END IF;
    INSERT INTO cloud_billing.receipts(reservation_id,event_id,through_seconds,delta_seconds,supplier_numerator,markup_numerator,recorder)
        VALUES(rid,e,observed_seconds,delta,n,n*r.markup_bps*0.0001::numeric,session_user) RETURNING * INTO x;
    UPDATE cloud_billing.reservations SET used_seconds=observed_seconds WHERE id=rid;
    RETURN cloud_billing.receipt_json(x);
END $$;
CREATE FUNCTION cloud_billing.reconciliation_json(x cloud_billing.reconciliations) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('report_id',x.report_id,'expected_supplier_usd_minor',x.expected_supplier_minor::text,
        'reported_supplier_usd_minor',x.reported_supplier_minor::text,
        'state',CASE WHEN x.expected_supplier_minor=x.reported_supplier_minor THEN 'matched' ELSE 'discrepancy' END,
        'recorded_at',x.recorded_at::text,'mode','rehearsal','chargeable',false)
$$;
-- Reported supplier amount is a synthetic statement observation, never a new customer charge.
CREATE FUNCTION public.neumae_cloud_billing_reconcile(t uuid,w uuid,rid uuid,e uuid,reported bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r cloud_billing.reservations; x cloud_billing.reconciliations;
BEGIN
    PERFORM cloud_billing.assert_operator(t,'reconcile'); PERFORM cloud_control.check_request(e);
    IF reported IS NULL OR reported NOT BETWEEN 0 AND 999999999999 THEN RAISE EXCEPTION 'invalid statement amount' USING ERRCODE='22023'; END IF;
    r:=cloud_billing.scoped(t,w,rid);
    IF r.state<>'closed' THEN RAISE EXCEPTION 'close rehearsal before reconciliation' USING ERRCODE='P0001'; END IF;
    SELECT * INTO x FROM cloud_billing.reconciliations WHERE reservation_id=rid;
    IF FOUND THEN
        IF x.report_id IS DISTINCT FROM e OR x.reported_supplier_minor IS DISTINCT FROM reported THEN
            RAISE EXCEPTION 'reconciliation is immutable' USING ERRCODE='P0001'; END IF;
        RETURN cloud_billing.reconciliation_json(x);
    END IF;
    INSERT INTO cloud_billing.reconciliations(reservation_id,report_id,expected_supplier_minor,reported_supplier_minor,recorder)
        VALUES(rid,e,cloud_billing.minor(cloud_billing.supplier(r))::bigint,reported,session_user) RETURNING * INTO x;
    RETURN cloud_billing.reconciliation_json(x);
END $$;

CREATE FUNCTION public.neumae_cloud_billing_period(t uuid,w uuid,p text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE per date; cap bigint; commitment_t numeric; commitment_w numeric; supplier_n numeric; markup_n numeric;
    lines jsonb; open_count bigint; discrepancies bigint; unreported bigint;
BEGIN
    PERFORM cloud_pricing.assert_finance(t,w); per:=cloud_billing.month(p);
    SELECT monthly_usd_minor INTO cap FROM cloud_pricing.tenant_budgets WHERE tenant_id=t;
    SELECT coalesce(sum(cloud_billing.commitment(r)),0) INTO commitment_t FROM cloud_billing.reservations r WHERE r.tenant_id=t AND r.period=per;
    SELECT coalesce(sum(cloud_billing.commitment(r)),0),coalesce(sum(cloud_billing.supplier(r)),0),coalesce(sum(cloud_billing.markup(r)),0),
        count(*) FILTER (WHERE r.state='open'),count(*) FILTER (WHERE x.reported_supplier_minor<>x.expected_supplier_minor),
        count(*) FILTER (WHERE r.state='closed' AND x.reservation_id IS NULL)
        INTO commitment_w,supplier_n,markup_n,open_count,discrepancies,unreported
        FROM cloud_billing.reservations r LEFT JOIN cloud_billing.reconciliations x ON x.reservation_id=r.id
        WHERE r.tenant_id=t AND r.workspace_id=w AND r.period=per;
    SELECT coalesce(jsonb_agg(cloud_billing.record_json(r) ORDER BY r.created_at,r.id),'[]'::jsonb) INTO lines
        FROM cloud_billing.reservations r WHERE r.tenant_id=t AND r.workspace_id=w AND r.period=per;
    RETURN jsonb_build_object('period',p,'currency','USD','mode','rehearsal','invoice_state','preview-only',
        'supplier_usd',cloud_billing.amount(supplier_n),'markup_usd',cloud_billing.amount(markup_n),
        'subtotal_usd',cloud_billing.amount(supplier_n+markup_n),
        'preview_total_usd_minor',cloud_billing.minor(supplier_n+markup_n)::text,
        'workspace_committed_usd_minor',commitment_w::text,'tenant_committed_usd_minor',commitment_t::text,
        'current_tenant_limit_usd_minor',coalesce(cap::text,''),'open_reservations',open_count::text,
        'discrepancies',discrepancies::text,'unreported_closed',unreported::text,'reservations',lines,
        'tax_status','not-calculated','chargeable',false,'spending_enabled',false);
END $$;
CREATE FUNCTION public.neumae_cloud_billing_receipts(t uuid,w uuid,rid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r cloud_billing.reservations;
BEGIN
    PERFORM cloud_pricing.assert_finance(t,w); r:=cloud_billing.scoped(t,w,rid);
    RETURN jsonb_build_object('reservation',cloud_billing.record_json(r),
        'receipts',(SELECT coalesce(jsonb_agg(cloud_billing.receipt_json(x) ORDER BY x.through_seconds),'[]'::jsonb)
            FROM cloud_billing.receipts x WHERE x.reservation_id=r.id),
        'reconciliation',(SELECT coalesce(jsonb_agg(cloud_billing.reconciliation_json(x)),'[]'::jsonb)
            FROM cloud_billing.reconciliations x WHERE x.reservation_id=r.id));
END $$;

-- Do not let changes to an existing planning cap undercut current rehearsal commitments.
-- The normal account APIs already hold the tenant lock; these triggers also protect direct authorized updates.
CREATE FUNCTION cloud_billing.guard_budget() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE t uuid; used numeric; cap bigint;
BEGIN
    IF TG_TABLE_NAME='tenant_budgets' THEN
        t:=NEW.tenant_id; cap:=NEW.monthly_usd_minor;
    ELSIF TG_TABLE_NAME='projects' THEN
        t:=NEW.tenant_id; cap:=NEW.budget_usd_minor;
    ELSE
        SELECT tenant_id INTO t FROM cloud_control.projects WHERE id=NEW.project_id; cap:=NEW.budget_usd_minor;
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(t::text,1));
    IF TG_TABLE_NAME='tenant_budgets' THEN
        SELECT coalesce(sum(cloud_billing.commitment(r)),0) INTO used FROM cloud_billing.reservations r WHERE tenant_id=t AND period=cloud_billing.current_period();
    ELSIF TG_TABLE_NAME='projects' THEN
        SELECT coalesce(sum(cloud_billing.commitment(r)),0) INTO used FROM cloud_billing.reservations r WHERE tenant_id=t AND project_id=NEW.id AND period=cloud_billing.current_period();
    ELSE
        SELECT coalesce(sum(cloud_billing.commitment(r)),0) INTO used FROM cloud_billing.reservations r WHERE tenant_id=t AND service_id=NEW.id AND period=cloud_billing.current_period();
    END IF;
    IF used>0 AND (cap IS NULL OR cap<used) THEN RAISE EXCEPTION 'cap below rehearsal commitments' USING ERRCODE='P0001'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER cloud_billing_tenant_cap BEFORE UPDATE OF monthly_usd_minor ON cloud_pricing.tenant_budgets
    FOR EACH ROW EXECUTE FUNCTION cloud_billing.guard_budget();
CREATE TRIGGER cloud_billing_project_cap BEFORE UPDATE OF budget_usd_minor ON cloud_control.projects
    FOR EACH ROW EXECUTE FUNCTION cloud_billing.guard_budget();
CREATE TRIGGER cloud_billing_service_cap BEFORE UPDATE OF budget_usd_minor ON cloud_control.services
    FOR EACH ROW EXECUTE FUNCTION cloud_billing.guard_budget();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cloud_billing FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_cloud_billing_reserve(uuid,uuid,uuid,uuid),
    public.neumae_cloud_billing_close(uuid,uuid,uuid),public.neumae_cloud_billing_period(uuid,uuid,text),
    public.neumae_cloud_billing_receipts(uuid,uuid,uuid),
    public.neumae_cloud_billing_record(uuid,uuid,uuid,uuid,integer),public.neumae_cloud_billing_reconcile(uuid,uuid,uuid,uuid,bigint)
    FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_billing_reserve(uuid,uuid,uuid,uuid),
    public.neumae_cloud_billing_close(uuid,uuid,uuid),public.neumae_cloud_billing_period(uuid,uuid,text),
    public.neumae_cloud_billing_receipts(uuid,uuid,uuid) TO neumae_runtime;
