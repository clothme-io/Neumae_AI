-- Cloud database only, after migration 0007. Run with the deployment administrator.
-- Create a dedicated LOGIN inheriting this NOLOGIN group separately; no API or worker memberships.
GRANT USAGE ON SCHEMA public TO neumae_catalog_importer;
GRANT SELECT ON public.neumae_platform_meta TO neumae_catalog_importer;
GRANT EXECUTE ON FUNCTION public.neumae_cloud_catalog_replace(text,jsonb) TO neumae_catalog_importer;
