---
title: JavaScript SDK
description: Sign in, call the NOALBS Cloud API, and follow live feeds in JavaScript or TypeScript.
---

Use [`@noalbs/cloud-sdk`](https://www.npmjs.com/package/@noalbs/cloud-sdk) to call NOALBS Cloud
from JavaScript or TypeScript. It's an ES module for browsers and Node 20+, with no runtime
dependencies. The SDK is on version 0.x, so its API may change.

```sh
npm install @noalbs/cloud-sdk
```

## Sign in

[Register a public app](/developers/register-an-app/) for a browser, desktop, or CLI app. Use a
confidential app only when the client secret and tokens stay on your server. Never ship a client
secret in a browser, desktop, or CLI app.

`OAuthClient` starts the Authorization Code flow with PKCE and checks `state` on the callback.
`Session` exchanges the code for tokens and refreshes the access token when needed. In this browser
example, register the exact `/callback` URL, call `startSignIn()` from your sign-in button, and call
`finishSignIn()` on that callback page before making API calls.

```ts
import { OAuthClient, Session, webStorageStore, type AuthorizationRequest } from "@noalbs/cloud-sdk";

const oauth = new OAuthClient({
  clientId: "noalbs_app_...",
  redirectUri: `${location.origin}/callback`,
});
const session = new Session(oauth, { store: webStorageStore(sessionStorage) });

async function startSignIn() {
  const request = await oauth.createAuthorizationUrl({ scopes: ["switchers:read"] });
  sessionStorage.setItem("noalbs.pending", JSON.stringify(request));
  location.assign(request.url);
}

async function finishSignIn() {
  const params = new URLSearchParams(location.search);
  const stored = sessionStorage.getItem("noalbs.pending");
  sessionStorage.removeItem("noalbs.pending");
  history.replaceState(null, "", location.pathname);
  if (!stored) throw new Error("Sign-in was not started in this tab. Try again.");

  const pending = JSON.parse(stored) as AuthorizationRequest;
  const code = oauth.parseCallback(params, pending.state);
  await session.signIn({ code, codeVerifier: pending.codeVerifier });
}
```

`Session` stores each new refresh token for public apps, which rotate refresh tokens on every use.
Confidential apps keep the same refresh token. See [Refreshing, validating, and revoking tokens](/developers/tokens/)
for how rotation works.

## Call the API

Pass the signed-in `session` to `NoalbsClient`. Use path templates from the
[API reference](/developers/api/) without the `/api/v1` prefix. The SDK types the parameters,
request bodies, and responses from OpenAPI, and exports the component types as `Schemas`.

```ts
import { NoalbsApiError, NoalbsClient, type Schemas } from "@noalbs/cloud-sdk";

const api = new NoalbsClient({ session });

async function listSwitchers(workspace_id: string): Promise<Schemas["SwitcherSummaryDto"][]> {
  try {
    return await api.get("/workspaces/{workspace_id}/switchers", { path: { workspace_id } });
  } catch (error) {
    if (error instanceof NoalbsApiError) {
      console.error(error.status, error.code, error.message);
    }
    throw error;
  }
}
```

Use `await session.grant()` to look up the authorized `workspace_id`, switchers, and scopes.
`NoalbsClient` sends the access token in the `Authorization` header and retries a `401` once with
a refreshed token. Never put an access token in a URL or query string.

## Follow live feeds

Use `api.live` for switcher status, stream stats, and activity, or `api.audio` for OBS audio levels,
mute, and volume. Both require `switchers:read`. Given a workspace and a switcher from the grant:

```ts
import { NoalbsSignedOutError } from "@noalbs/cloud-sdk";

function watchSwitcher(workspace_id: string, switcher_id: string) {
  return api.live({ workspace_id, switcher_id }, {
    onEvent(event) {
      if (event.type === "status") console.log(event.data?.streaming ?? "No status");
      if (event.type === "stats") console.log(event.data.servers);
    },
    onClose(error) {
      if (error instanceof NoalbsSignedOutError) {
        console.error("Sign in again to follow this switcher.");
      } else if (error) {
        console.error("Live feed stopped", error);
      }
    },
  });
}
```

Call `close()` on the returned feed when you no longer need it. The SDK reads SSE with `fetch`,
not the browser's `EventSource`, which cannot send the bearer header. It reconnects with backoff
if the connection drops and refreshes the token when needed. An open feed does not need to
reconnect just because the access token expired. See [Live events](/developers/live-events/).

## Runnable examples

See the [example setup instructions](https://github.com/NOALBS/noalbs-cloud-js-sdk/blob/main/examples/README.md)
for the app type and redirect URI to register for each example.

- [Browser status page](https://github.com/NOALBS/noalbs-cloud-js-sdk/tree/main/examples/browser) —
  public sign-in, a list of switchers, and live feeds.
- [CLI](https://github.com/NOALBS/noalbs-cloud-js-sdk/tree/main/examples/cli) — public loopback
  sign-in, a token file, and scene switching.
- [Server-side app](https://github.com/NOALBS/noalbs-cloud-js-sdk/tree/main/examples/server) —
  confidential sign-in with the client secret and tokens kept on the server.
