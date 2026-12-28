-- Apply only in the Cloud database after 0008. Create an independent NOLOGIN role
-- neumae_pricing_operator and attach it only to an authorized commercial operator login.
-- Never grant this function to the API login, catalog importer or workers.
GRANT USAGE ON SCHEMA public TO neumae_pricing_operator;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_pricing_policy_update(text,bigint,integer,integer,integer)
    TO neumae_pricing_operator;
