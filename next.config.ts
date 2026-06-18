import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"
import { Env } from "@/lib/env"

const isProd = Env.NODE_ENV === "production"

// Next blocks cross-origin requests to dev-only resources (/_next/*, HMR) by
// default; an origin that isn't allow-listed loads the HTML but fails to
// hydrate — dead buttons. Next's built-in allow-list includes `*.localhost`,
// but its `*` matches a SINGLE label only. A portless host has several labels
// (`<name>.localhost`), and worktrees prepend a branch label
// (`<branch>.<name>.localhost`), so the built-in pattern misses
// them. `**.localhost` matches any depth. portless routes tailnet (--tailscale)
// traffic through this same .localhost host, so this covers phone/teammate
// access too. `.localhost` always resolves to loopback, so allow-listing it in
// dev is safe; the whole option is ignored in production.
const devOrigins = ["**.localhost"]

// Belt-and-suspenders for the one Origin the wildcard above can't cover: when
// portless shares the dev server (--tailscale/--funnel) it injects the public
// *.ts.net host as PORTLESS_TAILSCALE_URL. That host isn't under .localhost, so
// a phone/teammate hitting it loads the HTML but fails to hydrate — dead
// buttons. Allow-list exactly that host (PORTLESS_URL is already covered above;
// this is the only extra origin needed). Read from the injected env so no
// personal hostname is committed and it's added only while sharing is active.
if (Env.PORTLESS_TAILSCALE_URL) {
  devOrigins.push(new URL(Env.PORTLESS_TAILSCALE_URL).hostname)
}

// The Content-Security-Policy is set per-request in `src/proxy.ts` because it
// needs a fresh nonce on every response (`script-src 'nonce-…' 'strict-dynamic'`).
// Static headers that don't depend on the request stay here.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
]

const baseConfig: NextConfig = {
  logging: {
    browserToTerminal: "warn",
  },
  devIndicators: {
    position: "bottom-right",
  },
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: devOrigins,
  // Enable in dev too so the compiler's transforms are exercised locally and in
  // CI, not first encountered in the production build.
  reactCompiler: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ]
  },
}

const nextConfig = createNextIntlPlugin("./src/i18n/i18n.ts")(baseConfig)

export default nextConfig
