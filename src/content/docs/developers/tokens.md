---
title: Refreshing, validating, and revoking
description: Renew access tokens, handle public-client rotation, inspect active grants, and revoke tokens.
---

Access tokens expire after **4 hours** (`expires_in: 14400`). Use the refresh token returned by
`/api/oauth/token` to obtain a new access token without sending the user through the consent screen
again.

The [JavaScript SDK's `Session`](/developers/javascript-sdk/#sign-in) refreshes access tokens
when needed and saves the rotated refresh token for public apps.

## Refreshing an access token

Send a `POST` request to `https://noalbs.com/api/oauth/token` with `grant_type=refresh_token`
(either `application/x-www-form-urlencoded` or `application/json`).

### Confidential client

Authenticate with HTTP Basic (`client_id:client_secret`) or put `client_id` and `client_secret` in
the request body — never both.

```bash
curl -X POST https://noalbs.com/api/oauth/token \
  -u "noalbs_app_...:noalbs_cs_..." \
  -d "grant_type=refresh_token" \
  -d "refresh_token=noalbs_rt_..."
```

Response (`200 OK`):

```json
{
  "access_token": "noalbs_at_...",
  "token_type": "Bearer",
  "expires_in": 14400,
  "scope": "switchers:read"
}
```

Confidential clients **keep their existing refresh token**, so `refresh_token` is omitted from the
refresh response. Keep storing and reusing the refresh token you received from the initial
`authorization_code` exchange.

### Public client (rotation)

Public clients pass `client_id` in the body and must **not** send `client_secret`:

```bash
curl -X POST https://noalbs.com/api/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "refresh_token",
    "client_id": "noalbs_app_...",
    "refresh_token": "noalbs_rt_..."
  }'
```

Response (`200 OK`):

```json
{
  "access_token": "noalbs_at_...",
  "token_type": "Bearer",
  "expires_in": 14400,
  "refresh_token": "noalbs_rt_new...",
  "scope": "switchers:read"
}
```

:::caution[Refresh token rotation for public clients]
Every refresh for a public client issues a **new** `refresh_token` and invalidates the previous one.
Persist the new `refresh_token` immediately. If an old rotated refresh token is presented again,
NOALBS Cloud treats it as token theft, **revokes the entire grant**, and returns `invalid_grant`.
:::

### `scope` parameter on refresh

Omit `scope` on a refresh request to receive a new access token with the grant's scopes. If you do
send `scope`, it must match the grant's scopes exactly — per-token scope narrowing is not
supported, and requesting either a narrower or broader scope set fails with `400 Bad Request`
(`invalid_scope`).

### Refresh token expiry

Refresh tokens expire after **90 days without being used**. Each successful refresh resets the
90-day idle window. If a refresh token expires or is revoked, `/api/oauth/token` returns
`400 Bad Request` with `error: "invalid_grant"` and your app must send the user through
`/oauth/authorize` again.

## Validating a token

Call `GET https://noalbs.com/api/oauth/validate` with the access token in the `Authorization`
header to inspect the grant, discover the authorized `workspace_id` and `switcher_ids`, and see the
token's current effective scopes.

```bash
curl https://noalbs.com/api/oauth/validate \
  -H "Authorization: Bearer noalbs_at_..."
```

Response (`200 OK`):

```json
{
  "workspace_id": "0194b7d2-8e1a-7c30-9f4a-1b2c3d4e5f60",
  "all_switchers": false,
  "switcher_ids": [
    "0194b7d3-1122-7a00-8b11-223344556677"
  ],
  "scopes": [
    "switchers:read"
  ],
  "expires_at": "2026-12-29T09:00:00Z",
  "app": {
    "id": "0194b7d0-0000-7000-8000-000000000001",
    "client_id": "noalbs_app_...",
    "name": "Stream Status Monitor"
  },
  "user_id": "0194b7cf-0000-7000-8000-000000000002"
}
```

- `scopes` reflects the **effective** scopes — the grant's scopes filtered by the user's current
  workspace role. If the user lost permission for every granted scope (or the workspace enabled
  admin-only apps for an operator), `/api/oauth/validate` returns `401 Unauthorized`
  (`invalid_token`).
- Invalid, expired, or revoked tokens return `401 Unauthorized` with
  `WWW-Authenticate: Bearer error="invalid_token"`.

## Revoking a token

Call `POST https://noalbs.com/api/oauth/revoke` (RFC 7009) when a user disconnects your app or signs
out. Pass either an access token or a refresh token in `token`, along with client authentication
(HTTP Basic or `client_id` / `client_secret` in the body).

```bash
curl -X POST https://noalbs.com/api/oauth/revoke \
  -u "noalbs_app_...:noalbs_cs_..." \
  -d "token=noalbs_rt_..."
```

Both `application/x-www-form-urlencoded` and `application/json` are accepted. Per RFC 7009, the
endpoint returns `200 OK` with an empty body even if the token was already expired, revoked, or
unknown.

## When access ends

An access token stops working immediately — without waiting for its 4-hour expiry — if any of the
following happen:

- The user or a workspace admin revokes the grant (or the app calls `/api/oauth/revoke`).
- NOALBS staff disable the app.
- The authorizing user is removed from the workspace, or their NOALBS account is disabled or
  deleted.
- The workspace enables **Only admins can connect apps** and the authorizing user is an operator.
- For selected-switcher grants, a deleted switcher is dropped from the grant automatically.
- For a suspended workspace, read endpoints still work as they do for members, while control and
  management endpoints return `403 Forbidden` (`workspace_suspended`).

Revoked grants remain visible in the dashboard as history and are purged after 12 months (if you no
longer have access to the workspace, it appears as `Former workspace`).
