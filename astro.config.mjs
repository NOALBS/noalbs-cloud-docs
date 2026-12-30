// @ts-check
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightImageZoom from "starlight-image-zoom";
import starlightOpenAPI, { createOpenAPISidebarGroup } from "starlight-openapi";

const apiSidebarGroup = createOpenAPISidebarGroup();

// https://astro.build/config
export default defineConfig({
  site: "https://docs.noalbs.com",
  integrations: [
    starlight({
      plugins: [
        starlightImageZoom(),
        starlightOpenAPI([
          {
            base: "developers/api",
            schema: "./src/schemas/openapi-v1.json",
            sidebar: {
              label: "API reference",
              collapsed: true,
              group: apiSidebarGroup,
              operations: {
                badges: true,
              },
            },
          },
        ]),
      ],
      routeMiddleware: "./src/routeData.ts",
      title: "NOALBS Cloud",
      description:
        "Documentation for NOALBS Cloud, the hosted automatic OBS scene switcher for IRL streams.",
      logo: { src: "./src/assets/logo.svg" },
      favicon: "/favicon.svg",
      customCss: ["./src/styles/custom.css"],
      social: [
        { icon: "discord", label: "Discord", href: "https://discord.gg/efWu5HWM2u" },
        { icon: "x.com", label: "X", href: "https://x.com/noalbs" },
        { icon: "github", label: "GitHub", href: "https://github.com/NOALBS/noalbs-cloud" },
      ],
      editLink: { baseUrl: "https://github.com/NOALBS/noalbs-cloud-docs/edit/main/" },
      lastUpdated: true,
      sidebar: [
        {
          label: "Getting started",
          items: ["getting-started/introduction", "getting-started/quick-start"],
        },
        {
          label: "Guides",
          items: [
            "guides/stream-servers",
            "guides/feeds",
            "guides/scenes",
            "guides/switching",
            "guides/dashboard",
            "guides/connect",
            "guides/chat-bot",
            "guides/aitum-multistream",
            "guides/belabox",
            "guides/moblin",
            "guides/workspaces",
            "guides/troubleshooting",
          ],
        },
        {
          label: "Reference",
          items: [
            "reference/chat-commands",
            "reference/stream-server-kinds",
            "reference/add-server-links",
          ],
        },
        {
          label: "Developers",
          items: [
            "developers/overview",
            "developers/javascript-sdk",
            "developers/register-an-app",
            "developers/getting-tokens",
            "developers/tokens",
            "developers/scopes",
            "developers/live-events",
            "developers/rate-limits-and-errors",
            "developers/status-page-quickstart",
            apiSidebarGroup,
          ],
        },
        {
          label: "Self-hosting",
          items: ["self-hosting/overview", "self-hosting/sign-in-and-chat", "self-hosting/operating"],
        },
        {
          label: "Contributing",
          items: ["contributing", "contributing/architecture"],
        },
      ],
    }),
  ],
});
