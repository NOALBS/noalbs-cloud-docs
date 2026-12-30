---
title: Getting tokens
description: Authorization Code with PKCE (S256) step by step for server-side, desktop/CLI, and browser apps.
---

NOALBS Cloud supports one OAuth2 authorization flow: **Authorization Code with PKCE (`S256`)**.
Every client — confidential or public — must send a `code_challenge` with
`code_challenge_method=S256` on `/oauth/authorize` and the matching `code_verifier` on
`/api/oauth/token`.

In JavaScript or TypeScript, the [JavaScript SDK](/developers/javascript-sdk/#sign-in) generates
the PKCE challenge, checks the callback state, and exchanges the code. The steps below show the
flow over HTTP.

## Discovery metadata

OAuth2 clients and libraries can discover endpoints and supported parameters from the RFC 8414
metadata document:

```bash
curl https://noalbs.com/.well-known/oauth-authorization-server
```

```json
{
  "issuer": "https://noalbs.com",
  "authorization_endpoint": "https://noalbs.com/oauth/authorize",
  "token_endpoint": "https://noalbs.com/api/oauth/token",
  "revocation_endpoint": "https://noalbs.com/api/oauth/revoke",
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post", "none"],
  "revocation_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post", "none"],
  "scopes_supported": [
    "workspace:read",
    "switchers:read",
    "switchers:control",
    "stream-info:write",
    "devices:control",
    "switchers:manage",
    "secrets:read"
  ]
}
```

## Step 1: Generate PKCE verifier and challenge

Generate a random `code_verifier` of **43–128 characters** from `[A-Za-z0-9._~-]`, then compute
`code_challenge = BASE64URL-NO-PAD(SHA256(ASCII(code_verifier)))` (always 43 characters):

```js
// Works in Node 22+ and modern browsers (Web Crypto API).
function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createPkce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = base64Url(bytes);
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))
  );
  return { verifier, challenge: base64Url(digest) };
}
```

Also generate a random `state` string to protect against CSRF and bind the callback to the pending
authorization attempt.

## Step 2: Send the user to `/oauth/authorize`

Redirect the user's browser to `https://noalbs.com/oauth/authorize` with these query parameters:

| Parameter | Required | Value |
| --- | --- | --- |
| `response_type` | Yes | `code` |
| `client_id` | Yes | Your app's `noalbs_app_...` identifier. |
| `redirect_uri` | Yes | A registered `https://` URI (exact match) or an `http://127.0.0.1:<port>...` / `http://[::1]:<port>...` URI matching a registered loopback URI. |
| `scope` | Yes | Space-separated list of [v1 scopes](/developers/scopes/). |
| `code_challenge` | Yes | 43-character `S256` PKCE challenge. |
| `code_challenge_method` | Yes | `S256` (`plain` is not supported). |
| `state` | Recommended | Opaque value returned verbatim on the callback. |

Example URL:

```text
https://noalbs.com/oauth/authorize
  ?response_type=code
  &client_id=noalbs_app_...
  &redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback
  &scope=workspace%3Aread%20switchers%3Aread
  &state=0d8b2f...
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256
```

On the consent screen, the user chooses a workspace, chooses either **All switchers** or specific
switchers, and approves or denies the request:

- **Approved**: redirected to `<redirect_uri>?code=noalbs_ac_...&state=...`
- **Denied**: redirected to `<redirect_uri>?error=access_denied&state=...`
- **Other authorization errors** (when `client_id` and `redirect_uri` are valid): redirected to
  `<redirect_uri>?error=...&error_description=...&state=...`. Your callback handler should handle
  `access_denied`, `invalid_request` (missing `response_type`/`scope` or missing/invalid `S256` PKCE
  challenge), `unsupported_response_type`, and `invalid_scope`. If `client_id` or `redirect_uri` is
  invalid, NOALBS Cloud shows an error page directly and does **not** redirect.

Always verify that the returned `state` matches the one you generated. Authorization codes are
**single-use** and expire after **60 seconds**. Reusing an authorization code fails with
`400 invalid_grant` and **revokes the tokens issued from its first use** (RFC 6749 §4.1.2).

## Step 3: Exchange the code for tokens

Send a `POST` request to `https://noalbs.com/api/oauth/token` with either
`application/x-www-form-urlencoded` or `application/json`.

### Server-side web app (confidential client)

Confidential clients authenticate with HTTP Basic (`client_id:client_secret`) **or** by passing
`client_id` and `client_secret` in the request body — never both.

```bash
curl -X POST https://noalbs.com/api/oauth/token \
  -u "noalbs_app_...:noalbs_cs_..." \
  -d "grant_type=authorization_code" \
  -d "code=noalbs_ac_..." \
  -d "redirect_uri=https://app.example.com/callback" \
  -d "code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
```

Response (`200 OK`):

```json
{
  "access_token": "noalbs_at_...",
  "token_type": "Bearer",
  "expires_in": 14400,
  "refresh_token": "noalbs_rt_...",
  "scope": "workspace:read switchers:read"
}
```

### Desktop or CLI app (public client, loopback redirect)

Register `http://127.0.0.1/callback` (or `http://[::1]/callback` for IPv6) on a **Public** app. At
runtime, bind an ephemeral port on `127.0.0.1` (or `[::1]`), open the browser to `/oauth/authorize`
with `redirect_uri=http://127.0.0.1:<port>/callback`, and exchange the code using that exact same
`redirect_uri` (with no `client_secret`):

```js
import http from "node:http";
import crypto from "node:crypto";

const CLIENT_ID = "noalbs_app_...";
const verifier = crypto.randomBytes(32).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const state = crypto.randomBytes(16).toString("hex");

const server = http.createServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const redirectUri = `http://127.0.0.1:${port}/callback`;

const authUrl = new URL("https://noalbs.com/oauth/authorize");
authUrl.search = new URLSearchParams({
  response_type: "code",
  client_id: CLIENT_ID,
  redirect_uri: redirectUri,
  scope: "switchers:read",
  state,
  code_challenge: challenge,
  code_challenge_method: "S256",
}).toString();

console.log("Open this URL in your browser:\n", authUrl.href);

const code = await new Promise((resolve, reject) => {
  server.on("request", (req, res) => {
    const url = new URL(req.url, redirectUri);
    if (url.pathname !== "/callback") return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": "text/plain" }).end("Authorized. You can close this tab.");
    server.close();
    if (url.searchParams.get("state") !== state) return reject(new Error("State mismatch"));
    if (url.searchParams.get("error")) return reject(new Error(url.searchParams.get("error")));
    resolve(url.searchParams.get("code"));
  });
});

const tokenRes = await fetch("https://noalbs.com/api/oauth/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    grant_type: "authorization_code",
    client_id: CLIENT_ID,
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  }),
});
const tokens = await tokenRes.json();
```

### Browser / single-page app (public client, CORS)

Register your SPA's exact `https://` callback URL on a **Public** app. Store `verifier` and `state`
in `sessionStorage` before redirecting to `/oauth/authorize`, then exchange the code directly from
the browser — `/api/oauth/token` and `/api/v1/*` both send `Access-Control-Allow-Origin: *`:

```js
const res = await fetch("https://noalbs.com/api/oauth/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    grant_type: "authorization_code",
    client_id: CLIENT_ID,
    code,
    redirect_uri: `${location.origin}/callback`,
    code_verifier: sessionStorage.getItem("pkce_verifier"),
  }),
});
const tokens = await res.json();
```

## Step 4: Call `/api/v1`

Send the access token in the `Authorization` header:

```bash
curl https://noalbs.com/api/oauth/validate \
  -H "Authorization: Bearer noalbs_at_..."

curl "https://noalbs.com/api/v1/workspaces/$WORKSPACE_ID/switchers" \
  -H "Authorization: Bearer noalbs_at_..."
```
