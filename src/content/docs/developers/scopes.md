---
title: Scopes and permissions
description: The seven v1 OAuth2 scopes, secrets:read redaction, switcher boundaries, and how workspace roles affect tokens.
---

Every `/api/v1` endpoint declares one required OAuth2 scope. Request only the scopes your app
actually needs — users can also uncheck optional scopes on the consent screen, so always inspect
the `scope` string returned by `/api/oauth/token` or `/api/oauth/validate`.

## v1 scopes

| Scope | Allows | Minimum role |
| --- | --- | --- |
| `workspace:read` | Workspace identity, settings, and plan limits (no member names, emails, or billing). | Operator |
| `switchers:read` | List and inspect switchers, live status, OBS scenes/audio/stats, activity events, past streams, markers, and Aitum destinations. | Operator |
| `switchers:control` | Switch scenes, start/stop streaming and recording, toggle auto-switch, fix feed, mute OBS audio inputs, and toggle Aitum outputs. | Operator |
| `stream-info:write` | Read and update stream title, category, YouTube broadcasts, and stream-info presets. | Operator |
| `devices:control` | Remote control BELABOX (streaming, bitrate, interfaces, modems, Wi-Fi, hotspot) and Moblin (streaming, recording, mute, torch, stealth, zoom, scenes, connection priorities). | Operator |
| `switchers:manage` | Manage triggers, behaviour, scenes config, scene rules, stream servers, and chat settings, commands, aliases, channels, and ignored chatters. | Admin |
| `secrets:read` | Read stream server stats URLs and stored credentials, raw stream stats (`/streams/{stream_id}/raw`), Moblin connection details (`/moblin/connection`), and BELABOX network details. | Admin |

### `secrets:read` redaction

:::caution[Treat `secrets:read` as sensitive]
Only request `secrets:read` if your integration genuinely needs stats URLs, raw stats, or device
connection credentials. Users are warned explicitly on the consent screen when an app requests it.
:::

Without `secrets:read`:

- Endpoints that exist solely to return secrets (`GET .../streams/{stream_id}/raw` and
  `GET .../moblin/connection`) return `403 Forbidden` with `code: "insufficient_scope"`.
- Endpoints that include sensitive fields still succeed if you hold their primary scope, with
  protected fields stripped: stream server stats URLs and stored credentials are returned as `null`,
  and BELABOX network detail fields (`wifi`, `modems`, `relay_servers`, `relay_accounts`) are
  omitted from the response.

### What no scope can ever reach

Some workspace and account actions are **cookie-only** and cannot be granted to any OAuth2 app:

- NOALBS Connect and OBS connection credentials (including desktop program launch details).
- Workspace members, roles, and invite links.
- Billing, subscriptions, and Stripe portals.
- Deleting or transferring a workspace.
- Creating or deleting switchers.
- Registering apps or managing connected apps.

NOALBS staff support access never applies to OAuth2 tokens.

## Workspace vs selected-switcher grants

During consent, the user binds the grant to **one workspace** and chooses one of two switcher
boundaries:

- **All switchers (`all_switchers: true`)**: covers every switcher currently in the workspace *and*
  any switcher created later.
- **Selected switchers (`all_switchers: false`)**: covers only the fixed list of `switcher_ids`
  chosen at consent time. New switchers are not added automatically; if a selected switcher is
  deleted, it drops off the grant.

Calling a workspace outside the grant returns `403 Forbidden` (`workspace_not_in_grant`). Calling a
switcher outside a selected-switcher grant returns `403 Forbidden` (`switcher_not_in_grant`).
Listing switchers (`GET /api/v1/workspaces/{workspace_id}/switchers`) returns only the switchers
covered by the grant.

## How workspace roles affect tokens

A token's effective access is evaluated on **every request** (never cached):

```text
effective access = user's current role permission
                 ∩ grant scopes
                 ∩ grant workspace & switcher boundary
                 ∩ route's declared scope
```

- **A user can never grant more than they have.** On the consent screen, operators cannot grant
  `switchers:manage` or `secrets:read`.
- **Role downgrades take effect immediately.** If an admin who granted `switchers:manage` is later
  demoted to operator, requests needing admin permission immediately fail with `403 Forbidden`.
- **Organization team members** who manage a client workspace can authorize apps for that
  workspace with their organization access.
- **Only admins can connect apps.** Workspace owners and admins can turn on this setting in
  workspace settings. When enabled, existing and new grants created by operators are blocked
  immediately with `403 Forbidden` (`admins_only_apps`), while owner, admin, and organization
  grants continue working.

## Activity log attribution

Actions taken with an OAuth2 token appear in the switcher's activity feed as
`Name (App name)` (instead of `Name (Web)` for browser sessions), so streamers and moderators can
always see which external app triggered a scene switch or setting change.
