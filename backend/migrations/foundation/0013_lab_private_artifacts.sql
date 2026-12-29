-- Private, contributor-owned immutable bulk artifact manifests and chunk receipts.
-- No public reads, execution input binding, or Cloud migration.
CREATE TABLE lab_private_artifacts (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL,
    workspace_id uuid NOT NULL,
    owner_id uuid NOT NULL REFERENCES account_identities(id),
    kind text NOT NULL CHECK(kind IN ('dataset','checkpoint','research-artifact')),
    title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 80),
    source text NOT NULL CHECK(char_length(source) BETWEEN 3 AND 400),
    license_note text NOT NULL CHECK(char_length(license_note) BETWEEN 3 AND 400),
    previous_id uuid,
    byte_count bigint NOT NULL CHECK(byte_count BETWEEN 1 AND 67108864),
    sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
    state text NOT NULL DEFAULT 'uploading' CHECK(state IN ('uploading','verifying','verified','failed','revoked')),
    uploaded_bytes bigint NOT NULL DEFAULT 0 CHECK(uploaded_bytes BETWEEN 0 AND byte_count),
    next_chunk integer NOT NULL DEFAULT 0 CHECK(next_chunk BETWEEN 0 AND 16),
    attempt uuid,
    lease_until timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK((state='verifying')=(attempt IS NOT NULL AND lease_until IS NOT NULL)),
    UNIQUE(tenant_id, workspace_id, owner_id, kind, id),
    FOREIGN KEY(tenant_id,workspace_id) REFERENCES account_workspaces(tenant_id,id),
    FOREIGN KEY(tenant_id,workspace_id,owner_id,kind,previous_id)
        REFERENCES lab_private_artifacts(tenant_id,workspace_id,owner_id,kind,id)
);
CREATE TABLE lab_private_artifact_chunks (
    artifact_id uuid NOT NULL REFERENCES lab_private_artifacts(id),
    chunk_index integer NOT NULL CHECK(chunk_index BETWEEN 0 AND 15),
    chunk_bytes integer NOT NULL CHECK(chunk_bytes BETWEEN 1 AND 4194304),
    sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
    PRIMARY KEY(artifact_id,chunk_index)
);
-- Reservations include failed, revoked and partially uploaded versions until
-- an operator-verified physical deletion mechanism exists. No quota bypass by tombstoning.
CREATE TABLE lab_artifact_reservations (
    dimension text NOT NULL CHECK(dimension IN ('tenant','contributor')),
    subject uuid NOT NULL,
    reserved_bytes bigint NOT NULL CHECK(reserved_bytes BETWEEN 0 AND 268435456),
    reserved_versions integer NOT NULL CHECK(reserved_versions BETWEEN 0 AND 64),
    PRIMARY KEY(dimension,subject)
);
REVOKE ALL ON lab_artifact_reservations FROM PUBLIC,neumae_runtime;
CREATE FUNCTION neumae_lab_artifact_reserve() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d text; subject_id uuid;
BEGIN
    FOREACH d IN ARRAY ARRAY['contributor','tenant'] LOOP
        subject_id := CASE d WHEN 'contributor' THEN NEW.owner_id ELSE NEW.tenant_id END;
        INSERT INTO public.lab_artifact_reservations(dimension,subject,reserved_bytes,reserved_versions)
        VALUES(d,subject_id,NEW.byte_count,1)
        ON CONFLICT(dimension,subject) DO UPDATE SET
            reserved_bytes=lab_artifact_reservations.reserved_bytes+excluded.reserved_bytes,
            reserved_versions=lab_artifact_reservations.reserved_versions+1;
    END LOOP;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION neumae_lab_artifact_reserve() FROM PUBLIC,neumae_runtime;
CREATE TRIGGER lab_artifact_reserve AFTER INSERT ON lab_private_artifacts
FOR EACH ROW EXECUTE FUNCTION neumae_lab_artifact_reserve();

ALTER TABLE lab_private_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_private_artifacts FORCE ROW LEVEL SECURITY;
ALTER TABLE lab_private_artifact_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_private_artifact_chunks FORCE ROW LEVEL SECURITY;
CREATE FUNCTION neumae_lab_artifact_access(t uuid,w uuid,o uuid,k text,writing boolean)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT o=public.neumae_actor() AND public.neumae_lab_record_access(t,w,
    CASE WHEN k='dataset' THEN 'dataset' ELSE 'research-note' END,writing)
$$;
REVOKE ALL ON FUNCTION neumae_lab_artifact_access(uuid,uuid,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_lab_artifact_access(uuid,uuid,uuid,text,boolean) TO neumae_runtime;
CREATE POLICY private_artifact_read ON lab_private_artifacts FOR SELECT
USING(neumae_lab_artifact_access(tenant_id,workspace_id,owner_id,kind,false));
CREATE POLICY private_artifact_create ON lab_private_artifacts FOR INSERT
WITH CHECK(neumae_lab_artifact_access(tenant_id,workspace_id,owner_id,kind,true)
    AND state='uploading' AND uploaded_bytes=0 AND next_chunk=0);
CREATE POLICY private_artifact_update ON lab_private_artifacts FOR UPDATE
USING(neumae_lab_artifact_access(tenant_id,workspace_id,owner_id,kind,true))
WITH CHECK(neumae_lab_artifact_access(tenant_id,workspace_id,owner_id,kind,true));
CREATE POLICY private_chunk_read ON lab_private_artifact_chunks FOR SELECT
USING(EXISTS(SELECT 1 FROM lab_private_artifacts a WHERE a.id=artifact_id));
CREATE POLICY private_chunk_create ON lab_private_artifact_chunks FOR INSERT
WITH CHECK(EXISTS(SELECT 1 FROM lab_private_artifacts a WHERE a.id=artifact_id
    AND a.state='uploading' AND neumae_lab_artifact_access(a.tenant_id,a.workspace_id,a.owner_id,a.kind,true)));
GRANT SELECT,INSERT ON lab_private_artifacts,lab_private_artifact_chunks TO neumae_runtime;
GRANT UPDATE(state,uploaded_bytes,next_chunk,attempt,lease_until) ON lab_private_artifacts TO neumae_runtime;
