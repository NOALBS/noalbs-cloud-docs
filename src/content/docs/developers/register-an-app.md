---
title: Registering an app
description: Create a confidential or public OAuth2 application in NOALBS Cloud and configure redirect URIs.
---

Any signed-in NOALBS Cloud user can register OAuth2 apps from their account settings in the
dashboard.

## Client types

Choose the client type when creating the app — it cannot be changed later:

| Type | When to use | Client secret | Refresh tokens |
| --- | --- | --- | --- |
| **Confidential** | Backend web servers, bots, and hosted services that can keep a secret safe. | Issued (`noalbs_cs_...`). Required on `/api/oauth/token` and `/api/oauth/revoke`. | Reusable; stays the same across refreshes. |
| **Public** | Desktop apps, CLI tools, mobile apps, and browser single-page apps (SPAs). | None. Must *not* send `client_secret`. | Rotated on every refresh; reusing a rotated token revokes the grant. |

For confidential apps, the `client_secret` is shown **once** on creation and whenever you rotate it.
Rotating the secret immediately invalidates the old secret, while existing access and refresh tokens
continue to work until they expire or are refreshed with the new secret.

## App fields

| Field | Required | Rules |
| --- | --- | --- |
| **Name** | Yes | 1–100 characters, no control characters. Cannot imitate NOALBS (any name containing `noalbs` after stripping non-alphanumeric characters is rejected). |
| **Description** | No | Up to 500 characters. Shown to users on the consent screen. |
| **Website URL** | No | Valid `https://` URL, up to 500 characters, no credentials (`@`) or whitespace. |
| **Privacy policy URL** | No | Valid `https://` URL, up to 500 characters, no credentials (`@`) or whitespace. |
| **Contact email** | No | Valid email address up to 320 characters (no whitespace, control characters, leading/trailing or consecutive dots in the local part, or invalid domain labels). |
| **Redirect URIs** | Yes (at least one) | See rules below. |
| **Developer terms** | Yes | You must accept the [Developer Terms](https://noalbs.com/developer-terms) when registering an app. |

## Redirect URI rules

Every `redirect_uri` registered on an app must satisfy all of these rules:

- Maximum 500 characters; no control characters, spaces, or backslashes.
- No userinfo (`@`) in the authority and no `#fragment`.
- Scheme must be either:
  - **`https://`** with a host — matched **verbatim** during authorization and token exchange.
  - **`http://127.0.0.1`** or **`http://[::1]`** (with or without a port) — for desktop and CLI loopback callbacks.

### Loopback redirects for desktop and CLI apps

For `http://127.0.0.1` and `http://[::1]`, NOALBS Cloud ignores the port when matching against your
registered redirect URI, while requiring the host, path, and query string to match. Register
`http://127.0.0.1/callback` (or `http://[::1]/callback`) once, then bind an ephemeral local port at
runtime (for example `http://127.0.0.1:43821/callback`) and pass that exact URI to both
`/oauth/authorize` and `/api/oauth/token`.

:::caution
Only `http://127.0.0.1` and `http://[::1]` are accepted for HTTP loopback redirects.
`http://localhost` is rejected.
:::

## App status and moderation

If NOALBS staff disable an app (for example for abuse or violating the
[Developer Terms](https://noalbs.com/developer-terms)), all new authorizations, token exchanges, and active
bearer requests for that app fail immediately.
