-- Operator-only. First create three independent NOLOGIN group roles and distinct
-- LOGIN service identities, then grant only the intended group to each identity.
-- Do NOT grant any of these roles to neumae_app, neumae_runtime or sandbox code.
-- Run against only the corresponding Foundation or Cloud database.
BEGIN;
GRANT USAGE ON SCHEMA public TO neumae_execution_dispatcher,neumae_execution_worker,neumae_execution_recovery;
GRANT SELECT ON public.neumae_platform_meta TO neumae_execution_dispatcher;
GRANT EXECUTE ON FUNCTION public.neumae_execution_outbox_take(),public.neumae_execution_outbox_ack(uuid,uuid)
    TO neumae_execution_dispatcher;
GRANT EXECUTE ON FUNCTION public.neumae_execution_claim(uuid),public.neumae_execution_heartbeat(uuid,uuid,boolean),
    public.neumae_execution_finish(uuid,uuid,text,boolean) TO neumae_execution_worker;
GRANT EXECUTE ON FUNCTION public.neumae_execution_reap(),public.neumae_execution_recover(uuid,boolean,text)
    TO neumae_execution_recovery;
COMMIT;
