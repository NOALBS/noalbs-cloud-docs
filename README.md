# NOALBS Cloud docs

The documentation site for [NOALBS Cloud](https://github.com/NOALBS/noalbs-cloud), at
[docs.noalbs.com](https://docs.noalbs.com). Built with [Starlight](https://starlight.astro.build).

The Nix flake (`direnv allow`, or `nix develop`) has Node 24 and pnpm; otherwise install those.

```sh
pnpm install
pnpm dev      # http://localhost:4321
pnpm build    # into dist/
```

Pages are Markdown in `src/content/docs/`; the sidebar is in `astro.config.mjs`. Pushing to
`main` deploys to GitHub Pages (`.github/workflows/deploy.yml`); pull requests are built but not
deployed.

## Keeping it true

The docs describe what the code does, so most pages follow a part of the
[main repository](https://github.com/NOALBS/noalbs-cloud). When that changes, update the page:

| Page | Follows |
| --- | --- |
| Quick start, Switching | `crates/db/migrations` (switcher defaults), `web/dashboard/src/routes/_app/$workspace/s/$switcher/{setup,triggers}.tsx`, `services/obs-link/src/decide.rs` |
| Stream servers, Stream server kinds | `web/dashboard/src/lib/stream-server-kinds.ts`, `services/obs-link/src/stream_servers/` |
| Chat commands, Chat bot | `noalbs_chat_commands` in the migrations (names, default roles), `services/chat/src/commands/` |
| BELABOX, Moblin | `web/dashboard/src/components/{belabox,moblin}-settings.tsx`, `components/live/` |
| Connect | `connect/` (core, `app/ui/src/main.tsx`), `web/dashboard/src/components/connect-settings.tsx`, `web/dashboard/src/lib/connect-download.ts`, `.github/workflows/connect-release.yml` |
| Add to NOALBS Cloud links | `web/dashboard/src/lib/add-server.ts` |
| Developers & API reference | `services/api/src/routes/oauth/`, `services/api/src/routes/v1.rs`, `services/api/src/permissions.rs`, `services/api/src/rate_limit.rs`, `crates/common/src/tokens.rs`, `crates/db/src/oauth.rs` |
| Self-hosting | `deploy/README.md` (which stays the full reference; link to it rather than copy settings) |
| Architecture | the services, `crates/live` (NATS subjects and stores), `services/obs-link/src/app.rs` (how the browser source connects) |

Use the dashboard's own words for buttons and settings, in **bold**.

The dashboard screenshots in `src/assets/screenshots/` are made by a script that runs a
throwaway NOALBS Cloud with made-up data: retake them when a page's look changes. See
[`scripts/screenshots/README.md`](scripts/screenshots/README.md).

## Refreshing the OpenAPI reference

The generated API reference under `/developers/api/` reads `src/schemas/openapi-v1.json`. Refresh
it from a live NOALBS Cloud instance, or offline from a `NOALBS/noalbs-cloud` checkout using
`cargo run -p api -- --openapi-v1`:

```sh
pnpm openapi:sync                                            # https://noalbs.com/api/v1/openapi.json
pnpm openapi:sync -- http://localhost:3000/v1/openapi.json   # local API service

# Offline from a NOALBS/noalbs-cloud checkout:
SQLX_OFFLINE=true cargo run -p api -- --openapi-v1 > /tmp/v1-openapi.json
pnpm openapi:sync -- /tmp/v1-openapi.json
```

## License

The docs are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), the code
samples in them under the [MIT license](https://opensource.org/licenses/MIT).
