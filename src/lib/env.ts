import { createEnv } from "@t3-oss/env-nextjs"
import * as z from "zod"

export const Env = createEnv({
  /**
   * Shared variables for both client & server, injected by the build tools,
   * that do not require the NEXT_PUBLIC_ prefix
   */
  shared: {
    // Fail closed: if NODE_ENV is somehow unset, default to "production" so
    // security controls keyed off it (e.g. the strict CSP in proxy.ts) stay strict.
    NODE_ENV: z
      .enum(["test", "development", "production"])
      .default("production"),
  },

  /**
   * Server Environment variables - not available on the client (browser).
   * Throws if you access these variables on the client.
   */
  server: {
    // Injected by `portless` (the local dev proxy); absent everywhere else
    // (prod build, CI, Playwright's plain `next dev`). PORTLESS_URL is the
    // canonical *.localhost origin the proxy always serves in dev;
    // PORTLESS_TAILSCALE_URL is the public *.ts.net origin, present only while
    // sharing via --tailscale/--funnel. Resolved to one origin by appUrl().
    PORTLESS_URL: z.url().optional(),
    PORTLESS_TAILSCALE_URL: z.url().optional(),
  },

  /**
   * Client Environment variables - available on the client and server (browser and server).
   * Throws type errors if these are not prefixed with NEXT_PUBLIC_.
   */
  client: {
    NEXT_PUBLIC_APP_NAME: z.string().min(1),
    // Anchors metadataBase, OG-image origin, canonical/hreflang, robots &
    // sitemap. NEXT_PUBLIC_* values are INLINED AT BUILD TIME, not read per
    // request — so this must be set for each environment's build. Promoting one
    // build artifact across envs would emit this build's origin everywhere.
    NEXT_PUBLIC_APP_URL: z.url(),
    NEXT_PUBLIC_REST_URL: z.url(),
    NEXT_PUBLIC_GRAPHQL_URL: z.url(),
    NEXT_PUBLIC_GRAPHQL_WS_URL: z.url(),
    NEXT_PUBLIC_AUTH_URL: z.url(),
  },

  /**
   * Due to how Next.js bundles environment variables on Edge and Client,
   * we need to manually destructure them to make sure all are included in bundle.
   *
   * Throws type errors if not all variables from `server` & `client` are included here.
   */
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,

    PORTLESS_URL: process.env.PORTLESS_URL,
    PORTLESS_TAILSCALE_URL: process.env.PORTLESS_TAILSCALE_URL,

    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_REST_URL: process.env.NEXT_PUBLIC_REST_URL,
    NEXT_PUBLIC_GRAPHQL_URL: process.env.NEXT_PUBLIC_GRAPHQL_URL,
    NEXT_PUBLIC_GRAPHQL_WS_URL: process.env.NEXT_PUBLIC_GRAPHQL_WS_URL,
    NEXT_PUBLIC_AUTH_URL: process.env.NEXT_PUBLIC_AUTH_URL,
  },
})

/**
 * The public origin this app is actually reachable at, resolved in precedence:
 *
 *   1. PORTLESS_TAILSCALE_URL — sharing via `portless --tailscale/--funnel`.
 *      External unfurlers (Slack, iMessage) and cross-origin dev requests use
 *      the *.ts.net host, which is NOT a *.localhost host.
 *   2. PORTLESS_URL — plain `portless` dev: the canonical *.localhost origin the
 *      proxy serves. The dev server itself binds a random 127.0.0.1:PORT behind
 *      the proxy, so neither HOST nor PORT can reconstruct this public origin.
 *   3. NEXT_PUBLIC_APP_URL — prod build, CI, and Playwright's plain `next dev`
 *      (no portless in front). Inlined at build time.
 *
 * Use this for the *live* origin (layout `metadataBase`, next.config
 * `allowedDevOrigins`). NOT for the canonical SEO origin: sitemap.ts/robots.ts
 * intentionally stay on NEXT_PUBLIC_APP_URL so they emit the production URL (and
 * stay statically generated), never a transient dev/share host.
 *
 * Server-only — reads non-public env vars. Call only from server contexts
 * (Server Components, route handlers, config files); never from client code.
 */
export function appUrl(): string {
  return (
    Env.PORTLESS_TAILSCALE_URL ?? Env.PORTLESS_URL ?? Env.NEXT_PUBLIC_APP_URL
  )
}
