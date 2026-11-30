# Security Policy

## Supported Versions

Routly is pre-1.0 (`0.1.0`). There are no maintained release branches yet: fixes
land on `main`, and that is the only version receiving security patches. Run the
latest tag or `main`.

| Version | Supported          |
| ------- | ------------------ |
| `main` / latest release | :white_check_mark: |
| Anything older | :x: |

## Reporting a Vulnerability

If you discover a security vulnerability, please send an email to security@routly.app

Please include the following information:
- Type of vulnerability
- Full paths of source file(s) related to the vulnerability
- Location of the affected source code (tag/branch/commit or direct URL)
- Any special configuration required to reproduce the issue
- Step-by-step instructions to reproduce the issue
- Proof-of-concept or exploit code (if possible)
- Impact of the issue

We will respond to your report within 48 hours and provide a timeline for remediation.

## Dependency advisories

`pnpm audit` on this tree reports nothing it has not been told about: two advisories
with no fixed release anywhere are ignored by ID (below), and nothing else is.

Getting there took more than a lockfile refresh, and the entries worth knowing about are
recorded here because they shape how the tree is installed.

- **`decode-uri-component` — quadratic-time percent-decoding (moderate,
  [GHSA-vcc3-ghjq-m6fr](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr)).** Everything
  up to 0.4.2 is affected and the fix, 0.5.0, is a rewrite published as an ES module with
  only a default export — while the package is reached through `expo-router` →
  `query-string@7.1.3`, which is CommonJS and calls the import as a function. Pinning
  0.5.0 turns every URL parse into `decodeComponent is not a function`; `query-string@8`
  still depends on a vulnerable range; `query-string@9` exports only a default while
  `expo-router` reads `queryString.parse` off a namespace import; and `expo-router` is at
  its latest release and still pins `query-string@^7.1.3`. All four measured, not assumed.

  So the name is aliased instead: `pnpm.overrides` points `decode-uri-component` at
  `safe-decode-uri-component@1.2.1`, which is CommonJS, dependency-free, MIT, and written
  by the maintainer of the `@jridgewell` source-map packages. It matches the fixed
  upstream on all thirteen decoding cases that were compared — valid UTF-8, emoji, lone
  surrogates, overlong and truncated sequences, a bare `%`, and double encoding — and it
  is flat where the old one is not: 600 characters of invalid percent-encoding took 2.29s
  through `decode-uri-component@0.2.2` and 0.069ms through this one, and 1,500 characters
  did not finish. The version is pinned exactly because the `latest` tag is a `-native`
  build that wants `node-gyp`.

- **`maplibre-gl` — XSS sanitizer bypass in `DOM.sanitize()` (critical).** The fix landed
  in 6.4.1 and there is no patched 5.x, so this was a 5.24 → 6.10 major upgrade of the map
  layer rather than a version bump. MapLibre 6 drops the default export; this code already
  used `import * as maplibregl`, so nothing needed rewriting. No automated test draws a
  map, so the upgrade was checked by hand: raster basemap, `addImage` icons with
  `icon-rotate`, glyph-backed labels, clustering and cluster counts all render with no
  style errors.
- **`image-size` — DoS in the ICNS, JXL and HEIF parsers (high).** No patched release
  exists; the latest published version is itself affected. It was reachable only because
  pnpm installs optional peer dependencies by default, and `@better-auth/expo` declares
  every `expo-*` package as an optional peer — which, at the time, dragged Expo,
  expo-router, Metro and React Native into a repository with no mobile app. `.npmrc` sets
  `auto-install-peers=false`. The Expo tree is back now that there is a mobile app to need
  it, and `image-size` is not: Expo 57 no longer reaches it.

- **`node-forge` — RSA PKCS#1 v1.5 signature verification
  ([GHSA-86w9-cpqp-85rv](https://github.com/advisories/GHSA-86w9-cpqp-85rv)) and `braces` —
  stack exhaustion on a crafted pattern
  ([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)), both high.**
  Every published version of either is affected; 1.4.0 and 3.0.3 are the latest, and
  there is no fork worth trusting more. Both are build tooling for the mobile app:
  `node-forge` is how `@expo/cli` signs update manifests and mints a dev-server
  certificate, and `braces` is `micromatch` expanding the globs Metro's file map is
  configured with. Neither is in the API's runtime, and neither reads input from a user
  of the product — the patterns and the keys are the developer's own. They are listed in
  `pnpm.auditConfig.ignoreGhsas` by advisory ID rather than by package, so a new
  advisory against either still fails the build. Delete the entry when a fix ships.

`@better-auth/expo` is a backend dependency on purpose: it is the server half of the Expo
client plugin, so a mobile app can authenticate against this API. The backend imports that
server half only; what runs in a deployment is the API, not the packages the mobile app
installs beside it.

The remaining advisories were closed by upgrading (`nodemailer` to 9.1.1) or by a
`pnpm.overrides` pin on a transitive dependency (`js-yaml`, `mysql2`). Re-run `pnpm audit`
yourself — this section is accurate as of v0.1.0 and will drift.

### What watches this going forward

Updates are by hand: nothing opens version-update pull requests. Detection is the
Security workflow's: it runs `pnpm audit --audit-level low` on every push
to `main` and weekly on Mondays at 05:00 UTC (`0 5 * * 1`), and fails on any advisory
at any severity. Starting from zero is
what makes that threshold usable, and the ignore list holds only the two IDs above, so any
other advisory turns the build red the day it is published.

Secret scanning (gitleaks, pinned to one version) runs in the same workflow.

If you find something not listed here, please report it as above rather than assuming it
is known.

## Security Best Practices

When contributing to Routly:

- Never commit secrets, API keys, or credentials — `gitleaks` runs in CI
- Use environment variables for configuration
- Follow the principle of least privilege
- Sanitize user inputs (Zod at every route boundary)
- Use parameterized queries to prevent SQL injection
- Scope every query by `organizationId`, and respect RBAC grants for `USER` accounts

For how a deployment is secured — authentication, roles and grants, webhook
verification, rate limits, retention — see [docs/deployment.md](../docs/deployment.md).
