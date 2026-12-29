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

In NOALBS Cloud, register a **Confidential** app (for a backend status service) or a **Public** app
(for a local monitoring script using `http://127.0.0.1/callback`):

- Name: e.g. `Stream Status Monitor`
- Redirect URI: `https://status.example.com/oauth/callback` (or `http://127.0.0.1/callback` for a CLI)
- Accept the [Developer Terms](https://noalbs.com/developer-terms).

Note your `client_id` (`noalbs_app_...`) and, for a confidential app, `client_secret`
(`noalbs_cs_...`).

## 2. Authorize with `switchers:read`

Send the workspace owner, admin, or operator to `/oauth/authorize` with PKCE (`S256`) and
`scope=switchers:read`:

```text
https://noalbs.com/oauth/authorize
  ?response_type=code
  &client_id=noalbs_app_...
  &redirect_uri=https%3A%2F%2Fstatus.example.com%2Foauth%2Fcallback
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

Connect to the switcher's SSE feed to receive instant `status` and 1-second `stats` updates without
burning your rate limit on polling:

```js
// Minimal Node 22+ status monitor using a confidential client.
// Set CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN, WORKSPACE_ID, SWITCHER_ID in env.

let accessToken = null;

async function refreshAccessToken() {
  const res = await fetch("https://noalbs.com/api/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.CLIENT_ID}:${process.env.CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: process.env.REFRESH_TOKEN,
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: HTTP ${res.status}`);
  const body = await res.json();
  accessToken = body.access_token;
  return accessToken;
}

async function watchSwitcher() {
  while (true) {
    if (!accessToken) await refreshAccessToken();

    const url =
      `https://noalbs.com/api/v1/workspaces/${process.env.WORKSPACE_ID}` +
      `/switchers/${process.env.SWITCHER_ID}/live`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "text/event-stream",
      },
    });

    if (res.status === 401) {
      accessToken = null;
      continue;
    }
    if (!res.ok || !res.body) {
      throw new Error(`SSE error: HTTP ${res.status}`);
    }

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;

      let idx;
      while ((idx = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);

        let event = "message";
        const data = [];
        for (const line of frame.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).trim());
        }
        if (data.length === 0) continue;

        const payload = JSON.parse(data.join("\n"));
        if (event === "status") {
          if (payload === null) {
            console.log("[status] no status reported (disconnected)");
          } else {
            console.log(
              `[status] state=${payload.state} obs=${payload.obs_connected} ` +
                `streaming=${payload.streaming} scene=${payload.current_scene?.name ?? "none"}`
            );
          }
        } else if (event === "stats") {
          const summary = payload.servers
            .map((s) => `${s.server_id.slice(0, 8)}:${s.bitrate}kbps(${s.state})`)
            .join(" ");
          console.log(`[stats] ${payload.at} ${summary}`);
        }
      }
    }

    // Stream closed (e.g. server restart or revoked access): refresh and reconnect.
    accessToken = null;
  }
}

watchSwitcher().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

If you use a **public** client instead of a confidential client, remember to store the new
`refresh_token` returned on every refresh (see
[Refreshing, validating, and revoking](/developers/tokens/#public-client-rotation)).

## 5. Optional historical data

With the same `switchers:read` token, your status page can also display:

- Past streams: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/streams`
- Stream details & normal stats: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/streams/{stream_id}`
- Recent activity events: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/events`
- OBS stats: `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/obs/stats`
