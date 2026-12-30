---
title: Live events (SSE)
description: Stream real-time switcher status, stats, activity events, and OBS audio levels over Server-Sent Events.
---

NOALBS Cloud streams real-time updates over **Server-Sent Events (SSE)** instead of polling. Both
SSE endpoints require the `switchers:read` scope.

## Endpoints

| Endpoint | SSE event types | Description |
| --- | --- | --- |
| `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/live` | `status`, `belabox`, `moblin`, `stats`, `event` | Live switcher status, BELABOX/Moblin state, 1-second stream server stats samples, and switcher activity events. |
| `GET /api/v1/workspaces/{workspace_id}/switchers/{switcher_id}/obs/audio/live` | `audio` | Live OBS audio input levels and mute updates. |

Each SSE event's `data` field is JSON matching the component schemas in the
[API reference](/developers/api/) (`SwitcherStatus`, `BelaboxStatus`, `MoblinStatus`, `StatsSample`,
`SwitcherEvent`, and `AudioUpdate`). Note that `status`, `belabox`, and `moblin` payloads can be
`null` when no status is currently reported.

## Bearer header only (do not use `EventSource` in browsers)

SSE endpoints accept the access token **only** in the `Authorization: Bearer <access_token>` header
— never as a query parameter. Because the browser's built-in `EventSource` API cannot set custom
request headers, do not use it for these feeds.

In JavaScript or TypeScript, use the [JavaScript SDK](/developers/javascript-sdk/#follow-live-feeds).
Its `api.live` and `api.audio` use `fetch()` with the bearer header, reconnect when the stream drops,
and refresh the access token when needed.

If you're reading the stream yourself in JavaScript, use `fetch()` and read `response.body`:

```js
async function streamLiveEvents({ workspaceId, switcherId, getAccessToken, onEvent, signal }) {
  const url = `https://noalbs.com/api/v1/workspaces/${workspaceId}/switchers/${switcherId}/live`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${await getAccessToken()}`,
      Accept: "text/event-stream",
    },
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`SSE connection failed: HTTP ${response.status}`);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;

    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);

      let event = "message";
      const dataLines = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      if (dataLines.length > 0) {
        onEvent(event, JSON.parse(dataLines.join("\n")));
      }
    }
  }
}
```

From the command line, `curl -N` streams events directly:

```bash
curl -N https://noalbs.com/api/v1/workspaces/$WORKSPACE_ID/switchers/$SWITCHER_ID/live \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Accept: text/event-stream"
```

## Stream termination and reconnection

Opening a stream needs a valid access token. Once open, the stream **stays open after that access
token expires**, so there is no need to reconnect every 4 hours.

The server keeps checking OAuth2 access while the connection is open and **closes the stream**
within about 10 seconds when:

- The grant is revoked, or the app revokes the token or its refresh token.
- The app is disabled.
- The authorizing user loses access to the workspace or switcher.

Streams also close on network errors and server restarts. When the stream closes
(`done === true`), reconnect with exponential backoff, refreshing your access token via
`/api/oauth/token` first if it has expired. If the refresh fails with `invalid_grant`, stop
reconnecting and prompt the user to re-authorize.
