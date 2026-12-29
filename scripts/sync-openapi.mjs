#!/usr/bin/env node
// Refreshes src/schemas/openapi-v1.json from a running NOALBS Cloud API instance
// (default: https://noalbs.com/api/v1/openapi.json) or a local file path.
//
// Usage:
//   pnpm openapi:sync
//   pnpm openapi:sync -- https://noalbs.com/api/v1/openapi.json
//   pnpm openapi:sync -- /path/to/v1-openapi.json
//
// To generate a local file offline from a NOALBS/noalbs-cloud checkout:
//   SQLX_OFFLINE=true cargo run -p api -- --openapi-v1 > /tmp/v1-openapi.json
//   pnpm openapi:sync -- /tmp/v1-openapi.json

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const PUBLIC_ORIGIN = "https://noalbs.com";
const DEFAULT_SOURCE = `${PUBLIC_ORIGIN}/api/v1/openapi.json`;
const TARGET = resolve(import.meta.dirname, "../src/schemas/openapi-v1.json");

function normalizePublicUrl(value) {
  if (typeof value !== "string" || value.length === 0) return value;
  const parsedUrl = new URL(value, PUBLIC_ORIGIN);
  return `${PUBLIC_ORIGIN}${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
}

const source = process.argv[2] && process.argv[2] !== "--" ? process.argv[2] : (process.argv[3] ?? DEFAULT_SOURCE);

let raw;
if (/^https?:\/\//.test(source)) {
  const response = await fetch(source, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    console.error(`Failed to fetch ${source}: ${response.status} ${response.statusText}`);
    process.exit(1);
  }
  raw = await response.text();
} else {
  raw = await readFile(resolve(source), "utf8");
}

const parsed = JSON.parse(raw);
if (!parsed.openapi || !parsed.paths) {
  console.error(`Source ${source} does not look like an OpenAPI document`);
  process.exit(1);
}

if (Array.isArray(parsed.servers)) {
  for (const server of parsed.servers) {
    if (server?.url) server.url = normalizePublicUrl(server.url);
  }
}

for (const scheme of Object.values(parsed.components?.securitySchemes ?? {})) {
  for (const flow of Object.values(scheme?.flows ?? {})) {
    for (const key of ["authorizationUrl", "tokenUrl", "refreshUrl"]) {
      if (flow?.[key]) flow[key] = normalizePublicUrl(flow[key]);
    }
  }
}

await writeFile(TARGET, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
console.log(`Updated ${TARGET} (${Object.keys(parsed.paths).length} paths)`);
