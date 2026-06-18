import { test } from "node:test"
import assert from "node:assert/strict"
import {
  isOwnedPath,
  mergePackageJson,
  sharedPackageJsonAdvisory,
} from "./lib.mjs"

test("isOwnedPath: infra/scaffolding paths are owned", () => {
  for (const p of [
    ".github/workflows/ci.yml",
    "src/lib/auth/client.ts",
    "src/lib/env.ts",
    "src/components/ui/button.tsx",
    "src/i18n/i18n.ts", // i18n config (only src/i18n/locales/ is excluded)
    "src/app/[locale]/layout.tsx", // route scaffolding still syncs (only page.tsx + _components/ are excluded)
    "next.config.ts",
    "eslint.config.mjs",
    "src/proxy.ts",
    ".env.example",
    ".claude/skills/sync-from-boilerplate/sync.mjs",
  ]) {
    assert.equal(isOwnedPath(p), true, `${p} should be owned`)
  }
})

test("isOwnedPath: fork-owned paths are not owned", () => {
  for (const p of [
    "src/app/[locale]/_components/home-page.tsx",
    "src/app/[locale]/_components/landing-hero.tsx",
    "src/app/[locale]/page.tsx",
    "src/app/[locale]/(auth)/login/page.tsx",
    "src/i18n/locales/en.json",
    ".env",
    ".env.test",
    ".boilerplate-sync.json",
    "pnpm-lock.yaml",
    ".claude/settings.local.json",
  ]) {
    assert.equal(isOwnedPath(p), false, `${p} should be excluded`)
  }
})

test("mergePackageJson: keeps fork identity, takes boilerplate dep bumps, preserves fork-only deps", () => {
  const fork = {
    name: "my-product-web",
    version: "2.3.0",
    description: "My product web app",
    scripts: { build: "next build", "my:task": "tsx tool.ts" },
    dependencies: { next: "16.0.0", "my-lib": "1.0.0" },
    devDependencies: { vitest: "3.0.0" },
  }
  const boilerplate = {
    name: "nextjs_boilerplate",
    version: "0.1.0",
    description: "Next.js boilerplate",
    scripts: {
      build: "next build",
      "graphql:generate": "graphql-codegen",
    },
    dependencies: {
      next: "16.2.6",
      "better-auth": "1.6.11",
    },
    devDependencies: { vitest: "4.1.6" },
  }

  const merged = mergePackageJson(fork, boilerplate)

  assert.equal(merged.name, "my-product-web")
  assert.equal(merged.version, "2.3.0")
  assert.equal(merged.description, "My product web app")
  assert.equal(merged.dependencies.next, "16.2.6")
  assert.equal(merged.dependencies["better-auth"], "1.6.11")
  assert.equal(merged.dependencies["my-lib"], "1.0.0")
  assert.equal(merged.devDependencies.vitest, "4.1.6")
  assert.equal(merged.scripts["graphql:generate"], "graphql-codegen")
  assert.equal(merged.scripts["my:task"], "tsx tool.ts")
})

test("mergePackageJson: tolerates missing dependency blocks", () => {
  const merged = mergePackageJson(
    { name: "fork", version: "1.0.0" },
    {
      name: "boilerplate",
      version: "0.1.0",
      dependencies: { x: "1.0.0" },
    }
  )
  assert.equal(merged.name, "fork")
  assert.equal(merged.dependencies.x, "1.0.0")
})

test("sharedPackageJsonAdvisory: reports only differing keys present in BOTH sides", () => {
  const fork = {
    name: "my-product-web",
    version: "2.0.0",
    scripts: {
      build: "next build", // shared, changed
      "my:deploy": "vercel deploy", // fork-only -> must NOT appear
      lint: "eslint", // shared, identical -> must NOT appear
    },
    devDependencies: {
      eslint: "10.0.0", // shared, changed
      "fork-only-tool": "1.0.0", // fork-only -> must NOT appear
      prettier: "3.0.0", // shared, identical -> must NOT appear
    },
  }
  const boilerplate = {
    name: "nextjs_boilerplate",
    version: "0.1.0",
    scripts: {
      build: "next build --turbopack", // shared, changed
      lint: "eslint",
      "graphql:generate": "graphql-codegen", // boilerplate-only -> must NOT appear
    },
    devDependencies: {
      eslint: "9.0.0",
      prettier: "3.0.0",
    },
  }

  const adv = sharedPackageJsonAdvisory(fork, boilerplate)

  assert.deepEqual(adv.scripts, {
    build: {
      fork: "next build",
      boilerplate: "next build --turbopack",
    },
  })
  assert.deepEqual(adv.devDependencies, {
    eslint: { fork: "10.0.0", boilerplate: "9.0.0" },
  })
  assert.equal("name" in adv.scripts, false)
  assert.equal("name" in adv.devDependencies, false)
})

test("sharedPackageJsonAdvisory: tolerates missing blocks and returns empty maps", () => {
  const adv = sharedPackageJsonAdvisory({ name: "a" }, { name: "b" })
  assert.deepEqual(adv, { scripts: {}, devDependencies: {} })
})
