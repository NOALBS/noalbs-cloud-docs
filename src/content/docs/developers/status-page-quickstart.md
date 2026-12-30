---
title: "Quickstart: Status page"
description: Build a read-only switcher status monitor without sharing browser cookies or stream secrets.
---

A common integration is showing whether a switcher is live, which scene is on air, and the current
ingest bitrate on a status page or monitoring dashboard — without exposing browser session cookies
or stream server credentials.

This walkthrough uses only the `switchers:read` scope (never `secrets:read`), so stats URLs,
stream keys, and control actions remain completely unreachable.

## 1. Register an app

In NOALBS Cloud, [register an app](/developers/register-an-app/). Choose **Public** for a browser,
desktop, or CLI app, or **Confidential** for a backend status service that keeps its client secret
and tokens on the server.

- Name: e.g. `Stream Status Monitor`
- Redirect URI: your exact callback URL, e.g. `https://status.example.com/callback`
  (or `http://127.0.0.1/callback` for a CLI).
- Accept the [Developer Terms](https://noalbs.com/developer-terms).

Note your `client_id` (`noalbs_app_...`) and, for a confidential app, `client_secret`
(`noalbs_cs_...`). Never put a client secret in a browser, desktop, or CLI app.

## 2. Authorize with `switchers:read`

In JavaScript or TypeScript, install the SDK:

```sh
npm install @noalbs/cloud-sdk
```

Follow [Sign in with the SDK](/developers/javascript-sdk/#sign-in) to create a signed-in `Session`
with `switchers:read`. For a complete app, start with the
[runnable browser example](https://github.com/NOALBS/noalbs-cloud-js-sdk/tree/main/examples/browser).

### Using HTTP directly

Send the workspace owner, admin, or operator to `/oauth/authorize` with PKCE (`S256`) and
`scope=switchers:read`:

```text
https://noalbs.com/oauth/authorize
  ?response_type=code
  &client_id=noalbs_app_...
  &redirect_uri=https%3A%2F%2Fstatus.example.com%2Fcallback
  &scope=switchers%3Aread
  &state=<random-state>
  &code_challenge=<s256-challenge>
  &code_challenge_method=S256
```

On the consent screen, the user picks their workspace and chooses either **All switchers** or just
the single switcher they want to monitor. Exchange the returned `code` at
`POST https://noalbs.com/api/oauth/token` to get `access_token` and `refresh_token` (see
[Getting tokens](/developers/getting-tokens/)).

## 3. Discover the authorized workspace and switchers

With the SDK, get the `workspace_id` from `session.grant()` and list the switchers with `api.get`,
as shown in step 4. Choose the switcher you want to monitor from that list.

### Using HTTP directly

Call `GET /api/oauth/validate` to get the `workspace_id` tied to the token, then list the switchers
covered by the grant:

```bash
curl https://noalbs.com/api/oauth/validate \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

```bash
curl "https://noalbs.com/api/v1/workspaces/$WORKSPACE_ID/switchers" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

`GET /api/v1/workspaces/{workspace_id}/switchers` returns only the switchers in the grant. Pick the
`id` of the switcher you want to monitor.

## 4. Stream live status and bitrate

Use the signed-in `session` from step 2 and call `api.live` to get status changes and 1-second
stats without polling. This example watches the first switcher in the grant:

```ts
import { NoalbsClient } from "@noalbs/cloud-sdk";

const api = new NoalbsClient({ session });
const { workspace_id } = await session.grant();
const [switcher] = await api.get("/workspaces/{workspace_id}/switchers", { path: { workspace_id } });

if (!switcher) {
  console.log("This grant covers no switchers.");
} else {
  const feed = api.live({ workspace_id, switcher_id: switcher.id }, {
    onEvent(event) {
      if (event.type === "status") console.log(event.data?.streaming ?? "No status");
      if (event.type === "stats") {
        for (const server of event.data.servers) {
          console.log(`${server.server_id}: ${server.bitrate} kbps`);
        }
      }
    },
    onClose(error) {
      if (error) console.error("Live feed stopped", error);
    },
  });
  // Keep the feed so you can call feed.close() when you stop monitoring.
}
```

The SDK reconnects and refreshes the access token when needed. See
[Follow live feeds](/developers/javascript-sdk/#follow-live-feeds) for handling sign-out.

### Using HTTP directly

Open the switcher's Server-Sent Events (SSE) endpoint with a bearer header. Never put the access
token in the URL or query string.

```bash
curl -N "https://noalbs.com/api/v1/workspaces/$WORKSPACE_ID/switchers/$SWITCHER_ID/live" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Accept: text/event-stream"
```

Read the `status` and `stats` events with an SSE reader that supports custom headers. See
[Live events](/developers/live-events/) for payloads and reconnection, and
[Refreshing an access token](/developers/tokens/#refreshing-an-access-token) for the HTTP refresh
request. Public clients must save the new refresh token after each refresh; confidential clients
keep the same one.

## 5. Optional historical data

With the same `switchers:read` token, your status page can also display:

- Past streams: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/streams`
- Stream details & normal stats: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/streams/{stream_id}`
- Recent activity events: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/events`
- OBS stats: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/obs/stats`
