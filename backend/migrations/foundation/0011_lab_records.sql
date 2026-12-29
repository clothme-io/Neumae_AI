-- Labs-only private pilot documents. Not a model-artifact store or executable input.
CREATE FUNCTION neumae_lab_record_access(t uuid,w uuid,k text,writing boolean)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT public.neumae_auth_audience()='labs'
 AND t=public.neumae_tenant()
 AND k IN ('dataset','research-note')
 AND EXISTS (
   SELECT 1 FROM public.contributor_profiles p
   JOIN public.account_memberships m ON m.identity_id=p.identity_id
   JOIN public.account_workspace_memberships wm ON wm.identity_id=m.identity_id AND wm.tenant_id=m.tenant_id
   JOIN public.account_workspaces ws ON ws.id=wm.workspace_id AND ws.tenant_id=wm.tenant_id
   WHERE p.identity_id=public.neumae_actor() AND m.tenant_id=t AND ws.id=w AND ws.product='labs'
   AND (k='dataset' OR p.research_authorized)
   AND m.role<>'billing-administrator'
   AND (NOT writing OR
     (k='dataset' AND m.role IN ('owner','administrator','researcher','data-steward','developer','member')) OR
     (k='research-note' AND m.role IN ('owner','administrator','researcher','developer','member')))
 )
$$;
REVOKE ALL ON FUNCTION neumae_lab_record_access(uuid,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION neumae_lab_record_access(uuid,uuid,text,boolean) TO neumae_runtime;

CREATE TABLE lab_records (
 tenant_id uuid NOT NULL,
 workspace_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('dataset','research-note')),
 id uuid NOT NULL,
 title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 80),
 created_by uuid NOT NULL REFERENCES account_identities(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,workspace_id,kind,id),
 FOREIGN KEY(tenant_id,workspace_id) REFERENCES account_workspaces(tenant_id,id)
);
CREATE TABLE lab_record_versions (
 tenant_id uuid NOT NULL,
 workspace_id uuid NOT NULL,
 kind text NOT NULL,
 record_id uuid NOT NULL,
 id uuid NOT NULL,
 version_number integer NOT NULL CHECK(version_number BETWEEN 1 AND 20),
 source text NOT NULL CHECK(char_length(source) BETWEEN 3 AND 400),
 content text NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 8192),
 sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 created_by uuid NOT NULL REFERENCES account_identities(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,workspace_id,kind,record_id,id),
 UNIQUE(tenant_id,workspace_id,kind,record_id,version_number),
 FOREIGN KEY(tenant_id,workspace_id,kind,record_id) REFERENCES lab_records(tenant_id,workspace_id,kind,id)
);
ALTER TABLE lab_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_records FORCE ROW LEVEL SECURITY;
CREATE POLICY lab_records_read ON lab_records FOR SELECT USING(neumae_lab_record_access(tenant_id,workspace_id,kind,false));
CREATE POLICY lab_records_insert ON lab_records FOR INSERT WITH CHECK(created_by=neumae_actor() AND neumae_lab_record_access(tenant_id,workspace_id,kind,true));
ALTER TABLE lab_record_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_record_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY lab_record_versions_read ON lab_record_versions FOR SELECT USING(neumae_lab_record_access(tenant_id,workspace_id,kind,false));
CREATE POLICY lab_record_versions_insert ON lab_record_versions FOR INSERT WITH CHECK(created_by=neumae_actor() AND neumae_lab_record_access(tenant_id,workspace_id,kind,true));
GRANT SELECT,INSERT ON lab_records,lab_record_versions TO neumae_runtime;
