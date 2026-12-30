---
title: Overview
description: Build external apps, status pages, and integrations with the NOALBS Cloud OAuth2 API.
---

NOALBS Cloud exposes an OAuth2-authenticated public API under `/api/v1` so external apps, stream
decks, CLI tools, and status pages can read and control switchers without sharing browser session
cookies.

## Base URLs

All examples in this section use `https://noalbs.com`. Self-hosted instances serve the same paths
on their own `dashboard_url`.

| Purpose | URL |
| --- | --- |
| Authorization (browser consent) | `https://noalbs.com/oauth/authorize` |
| Token exchange & refresh | `https://noalbs.com/api/oauth/token` |
| Token revocation | `https://noalbs.com/api/oauth/revoke` |
| Token validation | `https://noalbs.com/api/oauth/validate` |
| OAuth2 server metadata (RFC 8414) | `https://noalbs.com/.well-known/oauth-authorization-server` |
| Public API base | `https://noalbs.com/api/v1` |
| Public OpenAPI 3.1 schema | `https://noalbs.com/api/v1/openapi.json` |

## How authentication works

NOALBS Cloud uses **OAuth2 Authorization Code with PKCE (`S256`)** and refresh tokens. There are no
static personal API keys and no other OAuth2 grant types.

- **One grant = one user + one app + one workspace.** During consent, the user picks a single
  workspace and grants access to either **all switchers** (including ones created later) or a
  **fixed list of switchers**.
- **Tokens are bearer-only on `/api/v1`.** Send `Authorization: Bearer <access_token>` on requests
  under `/api/v1` and `/api/oauth/validate`. Every route outside `/api/v1` rejects bearer tokens.
- **CORS is enabled** (`Access-Control-Allow-Origin: *`) on `/api/v1/*`, `/api/oauth/token`,
  `/api/oauth/revoke`, `/api/oauth/validate`, and `/.well-known/oauth-authorization-server`, so
  browser apps can call the API directly.
- **Effective access is checked on every request.** A token can only do what the user's *current*
  workspace role allows, intersected with the grant's scopes and switcher boundary.

## Token prefixes

Identifiers and opaque tokens use fixed prefixes so secret scanners and logs can tell them apart.
NOALBS Cloud only stores SHA-256 hashes of secrets, codes, and tokens.

| Prefix | Meaning |
| --- | --- |
| `noalbs_app_` | OAuth2 `client_id` (public) |
| `noalbs_cs_` | Confidential client secret (secret) |
| `noalbs_ac_` | Authorization code (single-use, 60 s) |
| `noalbs_at_` | Access token (4 hours) |
| `noalbs_rt_` | Refresh token (expires after 90 days unused) |

## Where to go next

- [JavaScript SDK](/developers/javascript-sdk/) — sign in, call the typed API, and follow live feeds
  from JavaScript or TypeScript.
- [Registering an app](/developers/register-an-app/) — create a confidential or public OAuth2 app.
- [Getting tokens](/developers/getting-tokens/) — Authorization Code + PKCE for server, desktop/CLI,
  and browser apps.
- [Scopes and permissions](/developers/scopes/) — the seven v1 scopes, `secrets:read`, and how roles
  interact with grants.
- [Quickstart: Status page](/developers/status-page-quickstart/) — build a read-only status monitor
  without browser cookies.
- [API reference](/developers/api/) — every `/api/v1` endpoint, generated from
  `/api/v1/openapi.json`.

## Developer terms

Registering an app requires accepting the [NOALBS Cloud Developer Terms](https://noalbs.com/developer-terms).
Staff may disable an app that violates the terms or abuses the API, which immediately invalidates
all tokens issued to that app.
