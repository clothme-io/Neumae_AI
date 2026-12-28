-- Read-only observed provider offers. No tenant data, credentials, quotes or provisioning.
CREATE SCHEMA cloud_catalog;
REVOKE ALL ON SCHEMA cloud_catalog FROM PUBLIC, neumae_runtime;
CREATE TABLE cloud_catalog.providers (
    id text PRIMARY KEY,
    name text NOT NULL,
    capabilities text[] NOT NULL
);
INSERT INTO cloud_catalog.providers VALUES
    ('digitalocean','DigitalOcean',ARRAY['cpu','gpu']),
    ('hetzner','Hetzner',ARRAY['cpu','storage']),
    ('runpod','Runpod',ARRAY[]::text[]),
    ('ovhcloud','OVHcloud',ARRAY[]::text[]),
    ('vultr','Vultr',ARRAY[]::text[]),
    ('hostinger','Hostinger',ARRAY[]::text[]);
CREATE TABLE cloud_catalog.snapshots (
    provider text PRIMARY KEY REFERENCES cloud_catalog.providers(id),
    snapshot_id uuid NOT NULL DEFAULT gen_random_uuid(),
    observed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    offers jsonb NOT NULL CHECK (jsonb_typeof(offers)='array' AND jsonb_array_length(offers) BETWEEN 1 AND 10000)
);
REVOKE ALL ON ALL TABLES IN SCHEMA cloud_catalog FROM PUBLIC,neumae_runtime;

CREATE FUNCTION cloud_catalog.summary(p cloud_catalog.providers,s cloud_catalog.snapshots) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
    SELECT jsonb_build_object('provider',p.id,'name',p.name,'catalog_capabilities',to_jsonb(p.capabilities),
        'snapshot_state',CASE WHEN cardinality(p.capabilities)=0 THEN 'not-integrated'
             WHEN s.snapshot_id IS NULL THEN 'never-synced'
             WHEN s.observed_at < statement_timestamp() - interval '24 hours' THEN 'stale'
             ELSE 'fresh' END,
        'snapshot_id',coalesce(s.snapshot_id::text,''),'observed_at',coalesce(s.observed_at::text,''))
$$;

CREATE FUNCTION public.neumae_cloud_catalog_providers(t uuid,w uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    RETURN (SELECT jsonb_agg(cloud_catalog.summary(p,s) ORDER BY p.id)
        FROM cloud_catalog.providers p LEFT JOIN cloud_catalog.snapshots s ON s.provider=p.id);
END $$;

CREATE FUNCTION public.neumae_cloud_catalog_offers(t uuid,w uuid,pid text,off integer,expected uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE p cloud_catalog.providers; s cloud_catalog.snapshots; result jsonb; total integer;
BEGIN
    PERFORM cloud_control.assert_workspace(t,w,false);
    SELECT * INTO p FROM cloud_catalog.providers WHERE id=pid;
    IF NOT FOUND THEN RAISE EXCEPTION 'provider not found' USING ERRCODE='P0002'; END IF;
    IF off IS NULL OR off<0 OR off>10000 OR (off>0 AND expected IS NULL) THEN
        RAISE EXCEPTION 'invalid catalog page' USING ERRCODE='22023';
    END IF;
    SELECT * INTO s FROM cloud_catalog.snapshots WHERE provider=pid;
    IF expected IS NOT NULL AND expected IS DISTINCT FROM s.snapshot_id THEN
        RAISE EXCEPTION 'catalog version changed' USING ERRCODE='P0001';
    END IF;
    total:=coalesce(jsonb_array_length(s.offers),0);
    SELECT coalesce(jsonb_agg(x.value ORDER BY x.ordinality),'[]'::jsonb) INTO result
    FROM (SELECT value,ordinality FROM jsonb_array_elements(coalesce(s.offers,'[]'::jsonb))
        WITH ORDINALITY ORDER BY ordinality OFFSET off LIMIT 100) x;
    RETURN jsonb_build_object('provider',cloud_catalog.summary(p,s),'offers',result,
        'next_offset',CASE WHEN off+100<total THEN (off+100)::text ELSE '' END);
END $$;

-- Grant this function separately to a dedicated, non-runtime catalog importer.
-- Validate the normalized fixed field set before atomic provider-only replacement.
CREATE FUNCTION public.neumae_cloud_catalog_replace(pid text,items jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE snapshot uuid; capabilities text[]; item jsonb; k text; v jsonb;
BEGIN
    SELECT p.capabilities INTO capabilities FROM cloud_catalog.providers p WHERE p.id=pid;
    IF NOT FOUND OR cardinality(capabilities)=0 OR items IS NULL OR jsonb_typeof(items)<>'array' THEN
        RAISE EXCEPTION 'invalid catalog import' USING ERRCODE='22023';
    END IF;
    IF jsonb_array_length(items) NOT BETWEEN 1 AND 10000 OR pg_column_size(items)>8388608 THEN
        RAISE EXCEPTION 'invalid catalog size' USING ERRCODE='22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(pid,419));
    FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
        IF jsonb_typeof(item)<>'object' OR NOT (item ?& ARRAY[
            'sku','region','resource_kind','vcpus','memory','memory_unit','disk_gb','gpu_count','gpu_model',
            'gpu_memory','gpu_memory_unit','currency','tax_basis','billing_unit','hourly','monthly','availability'])
            OR (SELECT count(*) FROM jsonb_object_keys(item))<>17 THEN
            RAISE EXCEPTION 'invalid catalog fields' USING ERRCODE='22023';
        END IF;
        FOR k,v IN SELECT key,value FROM jsonb_each(item) LOOP
            IF jsonb_typeof(v)<>'string' OR length(v#>>'{}')>96 OR (v#>>'{}') !~ '^[A-Za-z0-9._-]*$' THEN
                RAISE EXCEPTION 'invalid catalog field' USING ERRCODE='22023';
            END IF;
        END LOOP;
        IF item->>'sku'='' OR NOT (item->>'resource_kind'=ANY(capabilities))
            OR item->>'currency' !~ '^[A-Z]{3}$'
            OR item->>'availability' NOT IN ('listed','unavailable','unknown')
            OR item->>'tax_basis' NOT IN ('net','provider-unspecified')
            OR item->>'billing_unit' NOT IN ('instance','gb')
            OR (item->>'hourly'='' AND item->>'monthly'='')
            OR (item->>'resource_kind'='storage') IS DISTINCT FROM (item->>'billing_unit'='gb')
            OR (item->>'resource_kind'<>'storage' AND (item->>'region'='' OR item->>'hourly'='' OR item->>'monthly'='' OR item->>'vcpus'='' OR item->>'memory'=''))
            OR (item->>'resource_kind'='storage' AND (item->>'hourly'<>'' OR item->>'region'<>'' OR item->>'availability'<>'unknown'))
            THEN RAISE EXCEPTION 'invalid catalog offer' USING ERRCODE='22023';
        END IF;
        FOREACH k IN ARRAY ARRAY['hourly','monthly','memory','gpu_memory','vcpus','disk_gb','gpu_count'] LOOP
            IF item->>k !~ '^(|(0|[1-9][0-9]{0,9})(\.[0-9]{1,24})?)$' THEN
                RAISE EXCEPTION 'invalid catalog decimal' USING ERRCODE='22023';
            END IF;
        END LOOP;
    END LOOP;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(items) x GROUP BY x->>'resource_kind',x->>'sku',x->>'region' HAVING count(*)>1) THEN
        RAISE EXCEPTION 'duplicate provider offer' USING ERRCODE='22023';
    END IF;
    INSERT INTO cloud_catalog.snapshots(provider,offers) VALUES(pid,items)
        ON CONFLICT(provider) DO UPDATE SET offers=excluded.offers,snapshot_id=gen_random_uuid(),observed_at=clock_timestamp()
        RETURNING snapshot_id INTO snapshot;
    RETURN snapshot;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cloud_catalog FROM PUBLIC,neumae_runtime;
REVOKE ALL ON FUNCTION public.neumae_cloud_catalog_providers(uuid,uuid),
    public.neumae_cloud_catalog_offers(uuid,uuid,text,integer,uuid),
    public.neumae_cloud_catalog_replace(text,jsonb) FROM PUBLIC,neumae_runtime;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_catalog_providers(uuid,uuid),
    public.neumae_cloud_catalog_offers(uuid,uuid,text,integer,uuid) TO neumae_runtime;
