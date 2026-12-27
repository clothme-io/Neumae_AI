-- Foundation-only governance. Reviewer authority is provisioned out of band.
CREATE TABLE proposal_review_grants (
 identity_id uuid PRIMARY KEY REFERENCES account_identities(id)
);
ALTER TABLE proposal_review_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY grant_self ON proposal_review_grants FOR SELECT USING(identity_id=neumae_actor());
GRANT SELECT ON proposal_review_grants TO neumae_runtime;
CREATE FUNCTION neumae_proposal_reviewer() RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT coalesce(current_setting('neumae.proposal_strong',true)='true',false)
 AND EXISTS(SELECT 1 FROM public.proposal_review_grants WHERE identity_id=public.neumae_actor())
$$;
CREATE FUNCTION neumae_proposal_admitted() RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.contributor_profiles WHERE identity_id=public.neumae_actor())
$$;
CREATE FUNCTION neumae_proposal_owner(author uuid, tenant uuid, workspace uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT author=public.neumae_actor() AND public.neumae_proposal_admitted()
 AND EXISTS(SELECT 1 FROM public.account_tenants t JOIN public.account_memberships m ON m.tenant_id=t.id
 JOIN public.account_workspaces w ON w.tenant_id=t.id JOIN public.account_workspace_memberships wm ON wm.workspace_id=w.id AND wm.tenant_id=t.id
 WHERE t.id=tenant AND t.kind='community' AND t.created_by=author AND m.identity_id=author AND m.role='owner'
 AND w.id=workspace AND w.product='labs' AND wm.identity_id=author)
$$;
REVOKE ALL ON FUNCTION neumae_proposal_reviewer(),neumae_proposal_admitted(),neumae_proposal_owner(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_proposal_reviewer(),neumae_proposal_admitted(),neumae_proposal_owner(uuid,uuid,uuid) TO neumae_runtime;

CREATE TABLE improvement_proposals (
 id uuid PRIMARY KEY,
 author_id uuid NOT NULL REFERENCES account_identities(id),
 tenant_id uuid NOT NULL REFERENCES account_tenants(id),
 workspace_id uuid NOT NULL REFERENCES account_workspaces(id),
 category text NOT NULL CHECK(category IN ('standards','research','implementation','security','governance','informational')),
 visibility text NOT NULL CHECK(visibility IN ('community','confidential')),
 stage text NOT NULL DEFAULT 'draft' CHECK(stage IN ('draft','technical-triage','community-discussion','accepted-for-exploration','implementation-or-experimentation','independent-validation','technical-recommendation','changes-requested','deferred','rejected','withdrawn')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision BETWEEN 1 AND 50),
 reviewer_id uuid REFERENCES account_identities(id) CHECK(reviewer_id<>author_id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE improvement_proposal_revisions (
 proposal_id uuid NOT NULL REFERENCES improvement_proposals(id),
 revision integer NOT NULL CHECK(revision BETWEEN 1 AND 50),
 document jsonb NOT NULL CHECK(octet_length(document::text)<=15000),
 baseline_version_id uuid REFERENCES model_versions(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(proposal_id,revision)
);
CREATE TABLE improvement_proposal_events (
 id uuid PRIMARY KEY, proposal_id uuid NOT NULL REFERENCES improvement_proposals(id),
 revision integer NOT NULL, actor_id uuid NOT NULL REFERENCES account_identities(id),
 action text NOT NULL, stage text NOT NULL, reason text NOT NULL,
 checks text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(proposal_id,revision) REFERENCES improvement_proposal_revisions(proposal_id,revision)
);
CREATE TABLE improvement_proposal_comments (
 id uuid PRIMARY KEY, proposal_id uuid NOT NULL REFERENCES improvement_proposals(id),
 revision integer NOT NULL, actor_id uuid NOT NULL REFERENCES account_identities(id),
 body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(proposal_id,revision) REFERENCES improvement_proposal_revisions(proposal_id,revision)
);
CREATE TABLE improvement_proposal_exclusions (
 proposal_id uuid NOT NULL REFERENCES improvement_proposals(id), identity_id uuid NOT NULL REFERENCES account_identities(id),
 PRIMARY KEY(proposal_id,identity_id)
);
CREATE INDEX proposal_queue ON improvement_proposals(stage,created_at);
CREATE INDEX proposal_owner ON improvement_proposals(author_id,created_at);
CREATE INDEX proposal_comments ON improvement_proposal_comments(proposal_id,created_at);
CREATE INDEX proposal_events ON improvement_proposal_events(proposal_id,created_at);
ALTER TABLE improvement_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE improvement_proposals FORCE ROW LEVEL SECURITY;
-- Reviewers see queue metadata after submission; document and comments require assignment.
CREATE POLICY proposal_read ON improvement_proposals FOR SELECT USING(
 neumae_proposal_owner(author_id,tenant_id,workspace_id) OR
 (stage NOT IN ('draft','withdrawn') AND (neumae_proposal_reviewer() OR (visibility='community' AND neumae_proposal_admitted())))
);
CREATE POLICY proposal_create ON improvement_proposals FOR INSERT WITH CHECK(
 neumae_proposal_owner(author_id,tenant_id,workspace_id) AND stage='draft' AND revision=1 AND reviewer_id IS NULL
);
CREATE POLICY proposal_update ON improvement_proposals FOR UPDATE USING(
 neumae_proposal_owner(author_id,tenant_id,workspace_id) OR (stage NOT IN ('draft','withdrawn','rejected','technical-recommendation') AND neumae_proposal_reviewer() AND author_id<>neumae_actor() AND (reviewer_id IS NULL OR reviewer_id=neumae_actor()))
) WITH CHECK(neumae_proposal_owner(author_id,tenant_id,workspace_id) OR neumae_proposal_reviewer());
CREATE FUNCTION neumae_proposal_private(p uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.improvement_proposals x WHERE x.id=p AND
 (public.neumae_proposal_owner(x.author_id,x.tenant_id,x.workspace_id) OR (x.reviewer_id=public.neumae_actor() AND public.neumae_proposal_reviewer())))
$$;
CREATE FUNCTION neumae_proposal_document(p uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT public.neumae_proposal_private(p) OR EXISTS(SELECT 1 FROM public.improvement_proposals x WHERE x.id=p AND x.visibility='community' AND x.stage NOT IN ('draft','withdrawn') AND public.neumae_proposal_admitted())
$$;
REVOKE ALL ON FUNCTION neumae_proposal_private(uuid),neumae_proposal_document(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_proposal_private(uuid),neumae_proposal_document(uuid) TO neumae_runtime;
ALTER TABLE improvement_proposal_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE improvement_proposal_revisions FORCE ROW LEVEL SECURITY;
CREATE POLICY revision_read ON improvement_proposal_revisions FOR SELECT USING(neumae_proposal_private(proposal_id) OR (neumae_proposal_document(proposal_id) AND EXISTS(SELECT 1 FROM improvement_proposals p WHERE p.id=proposal_id AND p.revision=improvement_proposal_revisions.revision)));
CREATE POLICY revision_create ON improvement_proposal_revisions FOR INSERT WITH CHECK(
 EXISTS(SELECT 1 FROM improvement_proposals p WHERE p.id=proposal_id AND neumae_proposal_owner(p.author_id,p.tenant_id,p.workspace_id) AND p.stage IN ('draft','changes-requested','deferred') AND improvement_proposal_revisions.revision IN (p.revision,p.revision+1))
);
ALTER TABLE improvement_proposal_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE improvement_proposal_comments FORCE ROW LEVEL SECURITY;
CREATE POLICY comment_read ON improvement_proposal_comments FOR SELECT USING(neumae_proposal_document(proposal_id));
CREATE POLICY comment_create ON improvement_proposal_comments FOR INSERT WITH CHECK(actor_id=neumae_actor() AND neumae_proposal_document(proposal_id) AND EXISTS(SELECT 1 FROM improvement_proposals p WHERE p.id=proposal_id AND p.stage='community-discussion' AND p.revision=improvement_proposal_comments.revision));
ALTER TABLE improvement_proposal_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE improvement_proposal_events FORCE ROW LEVEL SECURITY;
CREATE POLICY event_read ON improvement_proposal_events FOR SELECT USING(neumae_proposal_private(proposal_id));
CREATE POLICY event_create ON improvement_proposal_events FOR INSERT WITH CHECK(actor_id=neumae_actor() AND EXISTS(SELECT 1 FROM improvement_proposals p WHERE p.id=proposal_id AND (neumae_proposal_owner(p.author_id,p.tenant_id,p.workspace_id) OR neumae_proposal_reviewer())));
ALTER TABLE improvement_proposal_exclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE improvement_proposal_exclusions FORCE ROW LEVEL SECURITY;
CREATE POLICY exclusions_read ON improvement_proposal_exclusions FOR SELECT USING(identity_id=neumae_actor() OR neumae_proposal_private(proposal_id));
CREATE POLICY exclusions_create ON improvement_proposal_exclusions FOR INSERT WITH CHECK(identity_id=neumae_actor() AND neumae_proposal_reviewer() AND EXISTS(SELECT 1 FROM improvement_proposals p WHERE p.id=proposal_id AND p.reviewer_id=neumae_actor()));
GRANT SELECT,INSERT ON improvement_proposals,improvement_proposal_revisions,improvement_proposal_comments,improvement_proposal_events,improvement_proposal_exclusions TO neumae_runtime;
GRANT UPDATE(stage,revision,reviewer_id) ON improvement_proposals TO neumae_runtime;
