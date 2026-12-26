#!/usr/bin/env python3
"""Generate disposable, local-only identity config. Refuse to overwrite a realm."""
import json
import os
import pathlib
import secrets
import sys

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 scripts/local-auth-env.py PRIVATE_DIRECTORY")
directory = pathlib.Path(sys.argv[1]).resolve()
directory.mkdir(mode=0o700, parents=True, exist_ok=True)
directory.chmod(0o700)
realm_file = directory / "neumae-realm.json"
env_file = directory / "identity.env"
if realm_file.exists() or env_file.exists():
    raise SystemExit("Reuse the existing private configuration or create a new directory after teardown.")
clients = []
settings = {
    "IDENTITY_DB_PASSWORD": secrets.token_hex(32),
    "IDENTITY_ADMIN_PASSWORD": secrets.token_hex(32),
    "IDENTITY_REALM_FILE": str(realm_file),
    "NEUMAE_AUTH_MODE": "development",
}
for surface, port in (("foundation", 3000), ("cloud", 3001)):
    origin = f"http://127.0.0.1:{port}"
    ci_origin = f"http://127.0.0.1:{18083 if surface == 'foundation' else 18084}"
    secret = secrets.token_hex(32)
    client = f"neumae-{surface}"
    clients.append({
        "clientId": client, "enabled": True, "protocol": "openid-connect",
        "publicClient": False, "secret": secret, "standardFlowEnabled": True,
        "directAccessGrantsEnabled": False, "serviceAccountsEnabled": False,
        "redirectUris": [f"{origin}/api/account/auth/callback", f"{ci_origin}/api/account/auth/callback"],
        "webOrigins": [origin, ci_origin],
        "attributes": {"pkce.code.challenge.method": "S256"}
    })
    prefix = f"NEUMAE_{surface.upper()}_"
    settings.update({
        prefix+"OIDC_ISSUER": "http://127.0.0.1:18090/realms/neumae",
        prefix+"OIDC_CLIENT_ID": client,
        prefix+"OIDC_CLIENT_SECRET": secret,
        prefix+"OIDC_STRONG_ACR": "2",
        prefix+"PUBLIC_ORIGIN": origin,
        prefix+"REGISTRATION_ENABLED": "true",
    })
realm = {
    "realm": "neumae", "enabled": True, "sslRequired": "none",
    "registrationAllowed": True, "verifyEmail": True, "resetPasswordAllowed": True,
    "loginWithEmailAllowed": True, "duplicateEmailsAllowed": False,
    "bruteForceProtected": True, "permanentLockout": False,
    "passwordPolicy": "length(12)", "clients": clients,
    "smtpServer": {"host": "mail", "port": "1025", "from": "local@example.test"},
}
if os.getenv("NEUMAE_BE02_SEED_TEST_USER") == "true":
    password = secrets.token_hex(24)
    settings["IDENTITY_TEST_PASSWORD"] = password
    realm["users"] = [{
        "username": "local-test", "email": "local-test@example.test",
        "firstName": "Local", "lastName": "Test", "enabled": True,
        "emailVerified": True,
        "credentials": [{"type": "password", "value": password, "temporary": False}],
    }]
# Bind-mounted realm must be readable by the container's non-root user;
# parent directory remains private on the host.
with realm_file.open("x") as f:
    json.dump(realm, f)
realm_file.chmod(0o644)
import shlex
with env_file.open("x") as f:
    os.chmod(env_file, 0o600)
    for key, value in settings.items():
        f.write(f"{key}={shlex.quote(value)}\n")
print(f"Generated local configuration: {env_file}")
