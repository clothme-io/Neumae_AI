-- Foundation-owned model projects. These grants are unrelated to tenant, workspace,
-- contributor and Cloud roles, and are managed only by the verified governance operator.
CREATE TABLE model_registry_grants (
 identity_id uuid NOT NULL REFERENCES account_identities(id),
 role text NOT NULL CHECK(role IN ('model-author','model-reviewer','model-releaser')),
 PRIMARY KEY(identity_id,role)
);
ALTER TABLE model_registry_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY registry_grants_self ON model_registry_grants FOR SELECT USING(identity_id=neumae_actor());
GRANT SELECT ON model_registry_grants TO neumae_runtime;
CREATE FUNCTION neumae_model_role(wanted text) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT current_setting('neumae.model_strong',true)='true' AND EXISTS(
 SELECT 1 FROM public.model_registry_grants WHERE identity_id=public.neumae_actor() AND role=wanted)
$$;
REVOKE ALL ON FUNCTION neumae_model_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_model_role(text) TO neumae_runtime;

CREATE TABLE model_projects (
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES account_identities(id),
 name text NOT NULL UNIQUE CHECK(char_length(name) BETWEEN 2 AND 80),
 summary text NOT NULL CHECK(char_length(summary) BETWEEN 3 AND 600),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE model_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_projects FORCE ROW LEVEL SECURITY;
CREATE POLICY model_project_read ON model_projects FOR SELECT USING(
 (owner_id=neumae_actor() AND neumae_model_role('model-author')) OR
 neumae_model_role('model-reviewer') OR neumae_model_role('model-releaser'));
CREATE POLICY model_project_create ON model_projects FOR INSERT WITH CHECK(
 owner_id=neumae_actor() AND neumae_model_role('model-author'));
GRANT SELECT,INSERT ON model_projects TO neumae_runtime;

CREATE TABLE model_versions (
 id uuid PRIMARY KEY,
 model_id uuid NOT NULL REFERENCES model_projects(id),
 version text NOT NULL CHECK(char_length(version) BETWEEN 1 AND 48),
 card text NOT NULL, license text NOT NULL, intended_use text NOT NULL,
 limitations text NOT NULL, evaluation text NOT NULL,
 artifact_name text NOT NULL, artifact_format text NOT NULL CHECK(artifact_format IN ('safetensors','gguf','manifest')),
 artifact_sha256 text NOT NULL CHECK(artifact_sha256 ~ '^[a-f0-9]{64}$'),
 artifact_bytes text NOT NULL CHECK(artifact_bytes ~ '^[1-9][0-9]{0,17}$'),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','recommended','approved','rejected','published','withdrawn')),
 reviewer_id uuid REFERENCES account_identities(id),
 approver_id uuid REFERENCES account_identities(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 published_at timestamptz,
 UNIQUE(model_id,version)
);
ALTER TABLE model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY model_version_read ON model_versions FOR SELECT USING(
 EXISTS(SELECT 1 FROM model_projects p WHERE p.id=model_id AND p.owner_id=neumae_actor() AND neumae_model_role('model-author'))
 OR (status <> 'draft' AND (neumae_model_role('model-reviewer') OR neumae_model_role('model-releaser'))));
CREATE POLICY model_version_create ON model_versions FOR INSERT WITH CHECK(
 status='draft' AND reviewer_id IS NULL AND approver_id IS NULL AND published_at IS NULL AND
 EXISTS(SELECT 1 FROM model_projects p WHERE p.id=model_id AND p.owner_id=neumae_actor() AND neumae_model_role('model-author')));
CREATE POLICY model_version_transition ON model_versions FOR UPDATE USING(
 EXISTS(SELECT 1 FROM model_projects p WHERE p.id=model_id AND p.owner_id=neumae_actor() AND neumae_model_role('model-author'))
 OR (status <> 'draft' AND (neumae_model_role('model-reviewer') OR neumae_model_role('model-releaser'))))
 WITH CHECK(status IN ('submitted','recommended','approved','rejected','published','withdrawn'));
GRANT SELECT,INSERT ON model_versions TO neumae_runtime;
-- Even the runtime role cannot edit a version's immutable model card and artifact manifest.
GRANT UPDATE(status,reviewer_id,approver_id,published_at) ON model_versions TO neumae_runtime;

CREATE TABLE model_release_events (
 id uuid PRIMARY KEY, version_id uuid NOT NULL REFERENCES model_versions(id),
 actor_id uuid NOT NULL REFERENCES account_identities(id), action text NOT NULL,
 reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE model_release_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_release_events FORCE ROW LEVEL SECURITY;
CREATE POLICY model_event_read ON model_release_events FOR SELECT USING(
 EXISTS(SELECT 1 FROM model_versions v WHERE v.id=version_id));
CREATE POLICY model_event_create ON model_release_events FOR INSERT WITH CHECK(
 actor_id=neumae_actor() AND EXISTS(SELECT 1 FROM model_versions v WHERE v.id=version_id));
GRANT SELECT,INSERT ON model_release_events TO neumae_runtime;

-- Public output has no owner ID, internal reviewers, internal reasons, private storage
-- references or model weights. Publishing and withdrawal change this projection atomically.
CREATE TABLE model_public_releases (
 id uuid PRIMARY KEY REFERENCES model_versions(id), model_id uuid NOT NULL,
 name text NOT NULL, summary text NOT NULL, version text NOT NULL,
 card text NOT NULL, license text NOT NULL, intended_use text NOT NULL,
 limitations text NOT NULL, evaluation text NOT NULL,
 artifact_name text NOT NULL, artifact_format text NOT NULL,
 artifact_sha256 text NOT NULL, artifact_bytes text NOT NULL,
 published_at timestamptz NOT NULL
);
ALTER TABLE model_public_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_public_releases FORCE ROW LEVEL SECURITY;
CREATE POLICY model_public_read ON model_public_releases FOR SELECT USING(true);
CREATE POLICY model_public_publish ON model_public_releases FOR INSERT WITH CHECK(
 neumae_model_role('model-releaser') AND EXISTS(SELECT 1 FROM model_versions v WHERE v.id=model_public_releases.id AND v.status='published'));
CREATE POLICY model_public_withdraw ON model_public_releases FOR DELETE USING(
 neumae_model_role('model-releaser') AND EXISTS(SELECT 1 FROM model_versions v WHERE v.id=model_public_releases.id AND v.status='withdrawn'));
GRANT SELECT,INSERT,DELETE ON model_public_releases TO neumae_runtime;
