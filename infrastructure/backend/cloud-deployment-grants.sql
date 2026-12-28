-- Run separately with Cloud migration/operator credentials after creating distinct NOLOGIN group roles.
-- Grant to dedicated publisher and rehearsal-worker logins only; never grant either role to the API.
GRANT USAGE ON SCHEMA public TO neumae_deployment_dispatcher,neumae_deployment_worker;
GRANT SELECT ON public.neumae_platform_meta TO neumae_deployment_dispatcher,neumae_deployment_worker;
GRANT EXECUTE ON FUNCTION public.neumae_deployment_outbox_take(),public.neumae_deployment_outbox_ack(uuid,uuid)
    TO neumae_deployment_dispatcher;
GRANT EXECUTE ON FUNCTION public.neumae_deployment_claim(uuid,uuid),public.neumae_deployment_complete(uuid,uuid,text)
    TO neumae_deployment_worker;
