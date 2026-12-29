-- Foundation-only. No grant, live provider, or additional capacity is created.
-- Even when the same contributor belongs to multiple tenants/workspaces, the
-- sum of active reservations must remain within the operator-assigned cap.
CREATE TABLE runtime_control.contributor_limits (
    identity_id uuid PRIMARY KEY REFERENCES public.account_identities(id),
    max_jobs integer NOT NULL CHECK(max_jobs BETWEEN 0 AND 100000),
    cpu_millis bigint NOT NULL CHECK(cpu_millis BETWEEN 0 AND 1000000000),
    memory_mib bigint NOT NULL CHECK(memory_mib BETWEEN 0 AND 1000000000000),
    disk_mib bigint NOT NULL CHECK(disk_mib BETWEEN 0 AND 1000000000000),
    gpu_count bigint NOT NULL CHECK(gpu_count BETWEEN 0 AND 1000000)
);
REVOKE ALL ON runtime_control.contributor_limits FROM PUBLIC,neumae_runtime;
CREATE INDEX execution_active_contributor ON runtime_control.executions(requester_id)
WHERE finished_at IS NULL;

CREATE FUNCTION runtime_control.enforce_contributor_cap() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b runtime_control.contributor_limits; n bigint; c bigint; m bigint; d bigint; g bigint;
BEGIN
    -- The same surface lock serializes all admission, settlement and recovery.
    PERFORM runtime_control.lock_capacity();
    SELECT * INTO b FROM runtime_control.contributor_limits WHERE identity_id=NEW.requester_id FOR SHARE;
    IF NOT FOUND OR b.max_jobs=0 THEN
        RAISE EXCEPTION 'contributor capacity disabled' USING ERRCODE='55000';
    END IF;
    SELECT count(*),coalesce(sum(cpu_millis),0),coalesce(sum(memory_mib),0),
        coalesce(sum(disk_mib),0),coalesce(sum(gpu_count),0) INTO n,c,m,d,g
    FROM runtime_control.executions WHERE requester_id=NEW.requester_id AND finished_at IS NULL;
    IF n>=b.max_jobs OR c+NEW.cpu_millis>b.cpu_millis OR m+NEW.memory_mib>b.memory_mib
       OR d+NEW.disk_mib>b.disk_mib OR g+NEW.gpu_count>b.gpu_count THEN
        RAISE EXCEPTION 'contributor capacity exhausted' USING ERRCODE='P0001';
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION runtime_control.enforce_contributor_cap() FROM PUBLIC,neumae_runtime;
CREATE TRIGGER execution_contributor_cap BEFORE INSERT ON runtime_control.executions
FOR EACH ROW EXECUTE FUNCTION runtime_control.enforce_contributor_cap();
