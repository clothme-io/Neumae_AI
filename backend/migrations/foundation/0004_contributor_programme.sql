-- Foundation-only admission and programme authority; no Cloud migration.
-- Programme grants are provisioned by an authorized governance operator, not API users.
CREATE TABLE contributor_programme_grants (
 identity_id uuid NOT NULL REFERENCES account_identities(id),
 role text NOT NULL CHECK(role IN ('reviewer','decider','programme-admin')),
 PRIMARY KEY(identity_id,role)
);
ALTER TABLE contributor_programme_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY contributor_grant_self ON contributor_programme_grants FOR SELECT USING (identity_id=neumae_actor());
GRANT SELECT ON contributor_programme_grants TO neumae_runtime;
-- The migration owner manages the grant table outside the runtime. Runtime role cannot modify grants.
CREATE FUNCTION neumae_contributor_role(wanted text) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT current_setting('neumae.contributor_strong',true)='true' AND EXISTS (
 SELECT 1 FROM public.contributor_programme_grants WHERE identity_id=public.neumae_actor() AND role=wanted)
$$;
REVOKE ALL ON FUNCTION neumae_contributor_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_contributor_role(text) TO neumae_runtime;

CREATE TABLE contributor_applications (
 id uuid PRIMARY KEY,
 identity_id uuid NOT NULL UNIQUE REFERENCES account_identities(id),
 display_name text NOT NULL,
 disciplines text[] NOT NULL CHECK(cardinality(disciplines) BETWEEN 1 AND 3),
 primary_discipline text NOT NULL CHECK(primary_discipline=ANY(disciplines)),
 expertise text NOT NULL, background text NOT NULL, evidence text NOT NULL,
 interests text NOT NULL, availability text NOT NULL, collaboration text NOT NULL,
 public_profile boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','under-review','information-requested','recommended','accepted','rejected','withdrawn','appeal-requested')),
 reviewer_id uuid REFERENCES account_identities(id),
 recommendation text CHECK(recommendation IN ('accepted','rejected')),
 decision_by uuid REFERENCES account_identities(id),
 prior_decider uuid REFERENCES account_identities(id),
 appeal_used boolean NOT NULL DEFAULT false,
 submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE contributor_exclusions (
 application_id uuid NOT NULL REFERENCES contributor_applications(id),
 identity_id uuid NOT NULL REFERENCES account_identities(id),
 PRIMARY KEY(application_id,identity_id)
);
CREATE TABLE contributor_events (
 id uuid PRIMARY KEY, application_id uuid NOT NULL REFERENCES contributor_applications(id),
 actor_id uuid NOT NULL REFERENCES account_identities(id),
 action text NOT NULL, message text NOT NULL,
 applicant_visible boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE contributor_profiles (
 id uuid PRIMARY KEY,
 identity_id uuid NOT NULL UNIQUE REFERENCES account_identities(id),
 display_name text NOT NULL,
 disciplines text[] NOT NULL,
 primary_discipline text NOT NULL,
 biography text NOT NULL DEFAULT '',
 expertise text NOT NULL DEFAULT '',
 level text NOT NULL DEFAULT '1' CHECK(level IN ('1','2','3','4','5')),
 founding boolean NOT NULL DEFAULT true,
 maintainer boolean NOT NULL DEFAULT false,
 public_profile boolean NOT NULL DEFAULT false,
 research_authorized boolean NOT NULL DEFAULT false,
 working_groups text[] NOT NULL DEFAULT '{}'
);
-- Public directory is a separate projection; never grant anonymous row access to the
-- private profile's identity_id, research authorization or group affiliations.
CREATE TABLE contributor_public_profiles (
 id uuid PRIMARY KEY REFERENCES contributor_profiles(id),
 display_name text NOT NULL, disciplines text[] NOT NULL, primary_discipline text NOT NULL,
 biography text NOT NULL, expertise text NOT NULL,
 level text NOT NULL, founding boolean NOT NULL, maintainer boolean NOT NULL
);
CREATE TABLE contributor_designation_audit (
 id uuid PRIMARY KEY, profile_id uuid NOT NULL REFERENCES contributor_profiles(id),
 actor_id uuid NOT NULL REFERENCES account_identities(id),
 level text NOT NULL, maintainer boolean NOT NULL, research_authorized boolean NOT NULL,
 reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE contributor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributor_applications FORCE ROW LEVEL SECURITY;
CREATE POLICY application_read ON contributor_applications FOR SELECT USING (
 identity_id=neumae_actor() OR neumae_contributor_role('reviewer') OR neumae_contributor_role('decider'));
CREATE POLICY application_insert ON contributor_applications FOR INSERT WITH CHECK (identity_id=neumae_actor() AND status='submitted');
CREATE POLICY application_update ON contributor_applications FOR UPDATE USING (
 identity_id=neumae_actor() OR neumae_contributor_role('reviewer') OR neumae_contributor_role('decider')
) WITH CHECK (identity_id=neumae_actor() OR neumae_contributor_role('reviewer') OR neumae_contributor_role('decider'));

ALTER TABLE contributor_exclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributor_exclusions FORCE ROW LEVEL SECURITY;
CREATE POLICY exclusion_read ON contributor_exclusions FOR SELECT USING (
 EXISTS(SELECT 1 FROM contributor_applications a WHERE a.id=application_id));
CREATE POLICY exclusion_insert ON contributor_exclusions FOR INSERT WITH CHECK (
 EXISTS(SELECT 1 FROM contributor_applications a WHERE a.id=application_id));
ALTER TABLE contributor_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributor_events FORCE ROW LEVEL SECURITY;
CREATE POLICY events_read ON contributor_events FOR SELECT USING (
 (applicant_visible AND EXISTS(SELECT 1 FROM contributor_applications a WHERE a.id=application_id AND a.identity_id=neumae_actor()))
 OR neumae_contributor_role('reviewer') OR neumae_contributor_role('decider'));
CREATE POLICY events_insert ON contributor_events FOR INSERT WITH CHECK (
 actor_id=neumae_actor() AND EXISTS(SELECT 1 FROM contributor_applications a WHERE a.id=application_id));
ALTER TABLE contributor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributor_profiles FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_read ON contributor_profiles FOR SELECT USING (
 identity_id=neumae_actor() OR neumae_contributor_role('programme-admin') OR neumae_contributor_role('decider'));
CREATE POLICY profile_insert ON contributor_profiles FOR INSERT WITH CHECK (neumae_contributor_role('decider'));
CREATE POLICY profile_update ON contributor_profiles FOR UPDATE USING (identity_id=neumae_actor() OR neumae_contributor_role('programme-admin'))
 WITH CHECK (identity_id=neumae_actor() OR neumae_contributor_role('programme-admin'));
ALTER TABLE contributor_public_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributor_public_profiles FORCE ROW LEVEL SECURITY;
CREATE POLICY public_profile_read ON contributor_public_profiles FOR SELECT USING (true);
CREATE POLICY public_profile_insert ON contributor_public_profiles FOR INSERT WITH CHECK (
 EXISTS(SELECT 1 FROM contributor_profiles p WHERE p.id=contributor_public_profiles.id AND p.public_profile));
CREATE POLICY public_profile_update ON contributor_public_profiles FOR UPDATE USING (
 EXISTS(SELECT 1 FROM contributor_profiles p WHERE p.id=contributor_public_profiles.id))
 WITH CHECK (EXISTS(SELECT 1 FROM contributor_profiles p WHERE p.id=contributor_public_profiles.id AND p.public_profile));
CREATE POLICY public_profile_delete ON contributor_public_profiles FOR DELETE USING (
 EXISTS(SELECT 1 FROM contributor_profiles p WHERE p.id=contributor_public_profiles.id));
ALTER TABLE contributor_designation_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE contributor_designation_audit FORCE ROW LEVEL SECURITY;
CREATE POLICY designation_insert ON contributor_designation_audit FOR INSERT WITH CHECK (
 actor_id=neumae_actor() AND neumae_contributor_role('programme-admin'));
GRANT SELECT,INSERT,UPDATE ON contributor_applications,contributor_profiles TO neumae_runtime;
GRANT SELECT,INSERT ON contributor_exclusions,contributor_events TO neumae_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON contributor_public_profiles TO neumae_runtime;
GRANT INSERT ON contributor_designation_audit TO neumae_runtime;
