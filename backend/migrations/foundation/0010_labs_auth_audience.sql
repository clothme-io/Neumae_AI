-- Existing Foundation credentials remain valid across the additive rollout.
-- The setting is server-owned, transaction-local, and defaults to Foundation
-- for compatibility with the previous Foundation binary during deployment.
ALTER TABLE account_login_flows
  ADD COLUMN audience text NOT NULL DEFAULT 'foundation'
    CHECK (audience IN ('foundation', 'labs'));
ALTER TABLE account_sessions
  ADD COLUMN audience text NOT NULL DEFAULT 'foundation'
    CHECK (audience IN ('foundation', 'labs'));

CREATE FUNCTION neumae_auth_audience() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('neumae.auth_audience', true), ''), 'foundation')
$$;
ALTER TABLE account_login_flows ALTER COLUMN audience SET DEFAULT neumae_auth_audience();
ALTER TABLE account_sessions ALTER COLUMN audience SET DEFAULT neumae_auth_audience();

-- Restrictive policies AND with all existing digest, actor, expiry and
-- ownership checks, including session lists and revocation by identity.
CREATE POLICY login_flow_audience ON account_login_flows AS RESTRICTIVE
  FOR ALL USING (audience = neumae_auth_audience())
  WITH CHECK (audience = neumae_auth_audience());
CREATE POLICY session_audience ON account_sessions AS RESTRICTIVE
  FOR ALL USING (audience = neumae_auth_audience())
  WITH CHECK (audience = neumae_auth_audience());
