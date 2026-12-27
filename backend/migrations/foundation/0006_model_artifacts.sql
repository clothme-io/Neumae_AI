-- Private Foundation artifact bytes live in object storage; Postgres is the authorization and integrity authority.
CREATE TABLE model_artifacts (
 version_id uuid PRIMARY KEY REFERENCES model_versions(id),
 state text NOT NULL DEFAULT 'uploading' CHECK(state IN ('uploading','verifying','verified','failed')),
 next_chunk integer NOT NULL DEFAULT 0 CHECK(next_chunk BETWEEN 0 AND 8192),
 uploaded_bytes bigint NOT NULL DEFAULT 0 CHECK(uploaded_bytes BETWEEN 0 AND 34359738368),
 attempt uuid,
 lease_until timestamptz,
 CHECK((state='verifying')=(attempt IS NOT NULL AND lease_until IS NOT NULL))
);
CREATE TABLE model_artifact_chunks (
 version_id uuid NOT NULL REFERENCES model_artifacts(version_id),
 chunk_index integer NOT NULL CHECK(chunk_index BETWEEN 0 AND 8191),
 chunk_bytes integer NOT NULL CHECK(chunk_bytes BETWEEN 1 AND 4194304),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 PRIMARY KEY(version_id,chunk_index)
);
ALTER TABLE model_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_artifacts FORCE ROW LEVEL SECURITY;
ALTER TABLE model_artifact_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_artifact_chunks FORCE ROW LEVEL SECURITY;
CREATE FUNCTION neumae_artifact_author(wanted uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT public.neumae_model_role('model-author') AND EXISTS(
 SELECT 1 FROM public.model_versions v JOIN public.model_projects p ON p.id=v.model_id
 WHERE v.id=wanted AND v.status='draft' AND p.owner_id=public.neumae_actor())
$$;
REVOKE ALL ON FUNCTION neumae_artifact_author(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_artifact_author(uuid) TO neumae_runtime;
CREATE POLICY artifact_read ON model_artifacts FOR SELECT USING(
 EXISTS(SELECT 1 FROM model_versions v WHERE v.id=version_id) OR
 (state='verified' AND EXISTS(SELECT 1 FROM model_public_releases r WHERE r.id=version_id)));
CREATE POLICY artifact_insert ON model_artifacts FOR INSERT WITH CHECK(neumae_artifact_author(version_id) AND state='uploading' AND next_chunk=0 AND uploaded_bytes=0);
CREATE POLICY artifact_update ON model_artifacts FOR UPDATE USING(neumae_artifact_author(version_id)) WITH CHECK(neumae_artifact_author(version_id));
CREATE POLICY chunk_read ON model_artifact_chunks FOR SELECT USING(EXISTS(SELECT 1 FROM model_artifacts a WHERE a.version_id=model_artifact_chunks.version_id));
CREATE POLICY chunk_insert ON model_artifact_chunks FOR INSERT WITH CHECK(neumae_artifact_author(version_id));
GRANT SELECT,INSERT ON model_artifacts,model_artifact_chunks TO neumae_runtime;
GRANT UPDATE(state,next_chunk,uploaded_bytes,attempt,lease_until) ON model_artifacts TO neumae_runtime;
-- Independent DB-level gate: a candidate cannot be newly submitted or published without a verified payload.
CREATE FUNCTION neumae_require_verified_artifact() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.status IN ('submitted','published') AND NEW.status IS DISTINCT FROM OLD.status AND NOT EXISTS(
 SELECT 1 FROM public.model_artifacts a WHERE a.version_id=NEW.id AND a.state='verified' AND a.uploaded_bytes=NEW.artifact_bytes::bigint
 ) THEN RAISE EXCEPTION 'verified artifact required'; END IF;
 RETURN NEW;
END
$$;
CREATE TRIGGER model_artifact_release_gate BEFORE UPDATE OF status ON model_versions
 FOR EACH ROW EXECUTE FUNCTION neumae_require_verified_artifact();
