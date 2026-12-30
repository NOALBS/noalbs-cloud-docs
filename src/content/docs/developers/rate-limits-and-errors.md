---
title: Rate limits and errors
description: Token-bucket rate limits, response headers, OAuth2 error codes, and WWW-Authenticate challenges.
---

The [JavaScript SDK](/developers/javascript-sdk/#call-the-api) retries rate-limited JSON API calls
after `Retry-After` (up to twice by default) and surfaces API errors as `NoalbsApiError`.

## Rate limits

NOALBS Cloud enforces token-bucket rate limits on both the public API and the OAuth2 token
endpoint:

| Surface | Bucket | Limit |
| --- | --- | --- |
| `/api/v1/*` (valid bearer requests) | Per OAuth2 grant | **120 requests / minute** (burst 120, refills 1 token every 500 ms) |
| `/api/v1/*` (unknown or malformed bearer token) | Per client IP | Checked against a per-IP request budget before any grant budget applies; returns `429` with `Retry-After` (no `X-RateLimit-*` grant headers) |
| `POST /api/oauth/token` | Per `client_id` + client IP | **60 requests / minute** (burst 60, refills 1 token every 1 s) |

### Rate limit headers

Every bearer response for a valid grant under `/api/v1/*` includes:

| Header | Meaning |
| --- | --- |
| `X-RateLimit-Limit` | Maximum burst capacity for the grant (`120`). |
| `X-RateLimit-Remaining` | Remaining requests available right now. |
| `X-RateLimit-Reset` | Unix timestamp (seconds) when the bucket will be full again. |
| `Retry-After` | Included on `429 Too Many Requests`: whole seconds to wait before retrying. |

All of these headers (plus `WWW-Authenticate`) are listed in `Access-Control-Expose-Headers`, so
browser apps can read them directly from `fetch()` responses.

:::tip
Use [Live events (SSE)](/developers/live-events/) for real-time status and bitrate updates instead of
polling `/api/v1` every second.
:::

## Error formats

OAuth2 protocol endpoints and `/api/v1` endpoints use two distinct JSON shapes:

### OAuth2 endpoints (`/api/oauth/token`, `/api/oauth/revoke`, `/api/oauth/validate`)

Follows RFC 6749:

```json
{
  "error": "invalid_grant",
  "error_description": "Invalid, expired or revoked grant credentials"
}
```

| HTTP status | `error` | Meaning |
| --- | --- | --- |
| `400` | `invalid_request` | Missing required parameter, malformed form/JSON body, or both Basic and body client credentials sent at once. |
| `400` / `401` | `invalid_client` | Unknown `client_id`, wrong `client_secret`, `client_secret` sent for a public client, or disabled app. Returns `401` with `WWW-Authenticate: Basic realm="OAuth"` when HTTP Basic auth was used; `400` otherwise. |
| `400` | `invalid_grant` | Authorization code expired (> 60 s), already used (reusing a code also revokes the tokens issued from its first use), or mismatched `redirect_uri` or PKCE `code_verifier`; or refresh token expired/revoked/reused after rotation; or authorizing user lost access. |
| `400` | `invalid_scope` | Unknown scope name, or `scope` on a refresh request did not match the grant's exact scopes (narrower or broader). |
| `400` | `unsupported_grant_type` | `grant_type` is not `authorization_code` or `refresh_token`. |
| `401` | `invalid_token` | On `/api/oauth/validate`: missing, malformed, expired, or revoked bearer token, disabled app, or no effective scopes left. Includes `WWW-Authenticate: Bearer error="invalid_token"`. |
| `429` | `slow_down` | Token endpoint rate limit exceeded. Wait `Retry-After` seconds before retrying. |
| `500` | `server_error` | Unexpected server error. |

### Authorization callback errors (`/oauth/authorize`)

When `client_id` and `redirect_uri` are valid, authorization errors redirect back to your app's
`redirect_uri` with `?error=...&error_description=...&state=...` (or `?error=access_denied&state=...`
when the user denies consent). If `client_id` or `redirect_uri` is invalid, NOALBS Cloud shows an
error page without redirecting.

| `error` | Meaning |
| --- | --- |
| `access_denied` | The user denied the authorization request on the consent screen. |
| `invalid_request` | Missing `response_type` or `scope`, or missing/invalid `S256` PKCE `code_challenge` / `code_challenge_method`. |
| `unsupported_response_type` | `response_type` is not `code`. |
| `invalid_scope` | Unknown scope name or empty scope list. |

### Public API endpoints (`/api/v1/*`)

Returns `ErrorBody`:

```json
{
  "code": "insufficient_scope",
  "message": "This token is missing the switchers:control scope"
}
```

| HTTP status | `code` | Meaning |
| --- | --- | --- |
| `401` | `unauthorized` | Missing, malformed, expired, or revoked access token, or user disabled. |
| `403` | `insufficient_scope` | Token lacks the route's required scope (or lacks `secrets:read` on a secret route). |
| `403` | `workspace_not_in_grant` | The requested `workspace_id` does not match the grant's workspace. |
| `403` | `switcher_not_in_grant` | The requested `switcher_id` is not in a selected-switcher grant. |
| `403` | `admins_only_apps` | Workspace has "Only admins can connect apps" enabled and the authorizing user is an operator. |
| `403` | `workspace_suspended` | Workspace is suspended; control and management actions are blocked. |
| `403` | `forbidden` | The authorizing user's current workspace role no longer permits this action. |
| `429` | `rate_limited` | Per-grant rate limit (or per-IP limit for unknown/malformed bearer tokens) exceeded. Check `Retry-After` and, for valid grants, `X-RateLimit-Reset`. |

## `WWW-Authenticate` values on `/api/v1/*`

Responses follow RFC 6750:

| Condition | Status | `WWW-Authenticate` header |
| --- | --- | --- |
| No `Authorization: Bearer` header sent | `401` | `Bearer` |
| `Authorization: Bearer` header sent, but malformed, expired, or revoked | `401` | `Bearer error="invalid_token"` |
| Valid token, but missing required scope (`code: "insufficient_scope"`) | `403` | `Bearer error="insufficient_scope"` |
| Other `403` errors (wrong workspace/switcher, role downgrade, admins-only, suspended) | `403` | *(omitted)* |
