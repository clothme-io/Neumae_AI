#!/usr/bin/env python3
"""Read-only release gate. No login, user data, writes or infrastructure changes."""
import argparse
import json
import urllib.error
import urllib.parse
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = urllib.request.build_opener(NoRedirect)
PREFIX = "/labs/api/v1/account"
SCOPE = (
    "/tenants/00000000-0000-4000-8000-000000000001"
    "/workspaces/00000000-0000-4000-8000-000000000002"
)
PRIVATE = [
    "/me",
    "/runtime/profiles",
    "/proposals",
    SCOPE + "/records/dataset",
    SCOPE + "/executions",
    SCOPE + "/private-artifacts",
]


def origin(value):
    try:
        url = urllib.parse.urlsplit(value)
        loopback = url.hostname in ("127.0.0.1", "localhost", "::1")
        if (
            (url.scheme != "https" and not (url.scheme == "http" and loopback))
            or not url.hostname
            or url.username is not None
            or url.password is not None
            or url.path not in ("", "/")
            or url.query
            or url.fragment
        ):
            raise ValueError()
    except ValueError:
        raise argparse.ArgumentTypeError("expected a bare HTTPS origin or HTTP loopback")
    return value.rstrip("/")


def get(base, path, expected, parse=False):
    try:
        response = OPENER.open(base + path, timeout=12)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        if response.status != expected:
            raise RuntimeError(f"Unexpected {response.status} for {path}; expected {expected}")
        if not parse:
            return None
        body = response.read(2_000_001)
        if len(body) > 2_000_000:
            raise RuntimeError("Response exceeded release probe limit")
        return json.loads(body)


def health(base, surface):
    live = get(base, "/health/live", 200, True)
    ready = get(base, "/health/ready", 200, True)
    if live != {"service": surface, "status": "alive"} or (
        ready.get("service") != surface
        or ready.get("mode") != "connected"
        or ready.get("status") != "ready"
        or ready.get("checks") != dict(database="ready", broker="ready", cache="ready")
    ):
        raise RuntimeError(f"{surface} connected readiness failed")


def verify(foundation, cloud=None, labs=None):
    health(foundation, "foundation")
    contract = get(foundation, "/api/v1/openapi.json", 200, True)
    paths = contract.get("paths", {})
    required = PREFIX + "/tenants/{tenant}/workspaces/{workspace}/private-artifacts"
    if "get" not in paths.get(required, {}) or "post" not in paths.get(required, {}):
        raise RuntimeError("Private artifact contract missing")
    for path in PRIVATE:
        get(foundation, PREFIX + path, 401)
    get(foundation, "/api/v1/account" + SCOPE + "/private-artifacts", 404)
    profiles = get(foundation, "/api/v1/runtime/profiles", 200, True)
    if not profiles or any(p.get("execution_enabled") is not False for p in profiles):
        raise RuntimeError("Unvalidated runtime advertised as enabled")
    print("Foundation readiness, artifact contract and anonymous isolation: PASS")
    if cloud:
        health(cloud, "cloud")
        for path in PRIVATE:
            get(cloud, PREFIX + path, 404)
        print("Cloud readiness and absence of Labs routes: PASS")
    if labs:
        get(labs, "/api/account/me", 401)
        get(labs, "/api/account/auth/register", 403)
        print("Labs frontend anonymous boundary and closed registration: PASS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--foundation", required=True, type=origin)
    parser.add_argument("--cloud", type=origin)
    parser.add_argument("--labs", type=origin)
    args = parser.parse_args()
    try:
        verify(args.foundation, args.cloud, args.labs)
    except Exception as error:
        # Network exceptions may contain deployment URLs; never print them.
        print("Release smoke failed:", type(error).__name__)
        raise SystemExit(1) from None
