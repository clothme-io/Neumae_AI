"""Exercise real Keycloak redirects, code exchange and revocation; disposable CI only."""
import http.cookiejar
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

issuer = "http://127.0.0.1:18090/realms/neumae"
for _ in range(120):
    try:
        with urllib.request.urlopen(issuer + "/.well-known/openid-configuration", timeout=3) as r:
            if r.status == 200:
                break
    except OSError:
        time.sleep(2)
else:
    raise AssertionError("Local identity provider unavailable")

class CallbackRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        url = urllib.parse.urlsplit(newurl)
        if url.path == "/api/account/auth/callback":
            assert url.hostname == "127.0.0.1" and url.port in (18083, 18084)
            newurl = urllib.parse.urlunsplit(url._replace(path="/api/v1/account/auth/callback"))
        if url.path == "/workspaces":
            return None
        return super().redirect_request(req, fp, code, msg, headers, newurl)

class LoginForm(HTMLParser):
    action = None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "form" and attrs.get("id") == "kc-form-login":
            self.action = attrs["action"]

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), CallbackRedirect())
def call(origin, path, method="GET", data=None, expected=200, origin_header=None):
    headers = {"Origin": origin_header or origin}
    raw = None
    if data is not None:
        raw = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(origin + "/api/v1/account/" + path, data=raw, headers=headers, method=method)
    try:
        with opener.open(req, timeout=20) as r:
            assert r.status == expected, (path, r.status)
            return json.load(r) if r.status == 200 else None
    except urllib.error.HTTPError as e:
        assert e.code == expected, (path, e.code)

def login(origin):
    uri = origin + "/api/v1/account/auth/login"
    try:
        with opener.open(uri, timeout=20) as page:
            assert page.url.startswith(issuer + "/")
            form = LoginForm()
            form.feed(page.read().decode())
            assert form.action and form.action.startswith(issuer + "/")
            submit = urllib.request.Request(form.action, data=urllib.parse.urlencode({
                "username": "local-test", "password": os.environ["IDENTITY_TEST_PASSWORD"],
            }).encode(), method="POST")
            with opener.open(submit, timeout=20) as final:
                raise AssertionError("Unexpected login response")
    except urllib.error.HTTPError as e:
        assert e.code == 303 and e.headers["Location"] == "/workspaces", f"login failed: {e.code}"
    return call(origin, "me")

foundation, cloud = "http://127.0.0.1:18083", "http://127.0.0.1:18084"
for origin in (foundation, cloud):
    for _ in range(30):
        try:
            call(origin, "me", expected=401)
            break
        except OSError:
            time.sleep(1)
    else:
        raise AssertionError("Account API did not start")
a = login(foundation)
assert a["identity"]["email"] == "local-test@example.test"
call(cloud, "me", expected=401)
call(foundation, "onboarding/complete", "POST", {"path": "researcher", "workspace_name": "Local research"}, expected=403, origin_header=cloud)
ctx = call(foundation, "onboarding/complete", "POST", {"path": "researcher", "workspace_name": "Local research"})
assert ctx["product"] == "labs"
b = login(cloud)
assert b["identity"]["id"] != a["identity"]["id"] and not b["workspaces"]
call(cloud, "auth/logout", "POST", expected=204)
call(cloud, "me", expected=401)
assert call(foundation, "me")["identity"]["id"] == a["identity"]["id"]
call(foundation, "auth/logout", "POST", expected=204)
call(foundation, "me", expected=401)
print("OIDC login, origin enforcement, surface isolation and product session revocation passed.")
