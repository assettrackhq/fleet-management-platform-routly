---
title: "Releasing"
description: "Cut a release: version bump, changelog, tag and what the workflow publishes."
sidebar_position: 8
---

# Releasing

Every package carries one version and they go out together: a release is one number, one tag and one `CHANGELOG.md` entry. The full procedure is in `.github/CONTRIBUTING.md` under Releasing; this page is the checklist.

## Steps

1. Move the entries under `## [Unreleased]` into a new `## [x.y.z] — YYYY-MM-DD` section, and add the link definitions at the bottom of the file.
2. Set the version everywhere in one go, then refresh the workspace links:
   ```bash
   pnpm version:set x.y.z
   pnpm install --lockfile-only
   ```
3. Commit both and let CI go green. The image job is the one that matters: it builds what a self-hosted deployment actually runs.
4. Tag the commit CI passed on, not the branch tip:
   ```bash
   git tag -a vx.y.z -m "vx.y.z" <sha>
   git push origin vx.y.z
   ```
5. The tag does the rest. Watch the workflow: a failed image push leaves a tag with no images behind it.

## What the workflow does

`release.yml` fires on tags matching `v*.*.*` or by manual dispatch with a `tag` input. The verify job checks every `package.json` version against the tag and requires a matching changelog section. The images job builds `backend`, `frontend` and `nginx` for `linux/amd64` and `linux/arm64`, pushes them to GHCR with SBOM and build-provenance attestation plus a separate attestation step. The publish job takes the release notes from the changelog section and creates or updates the GitHub release.

## Failure handling

Re-run the workflow; never move the tag. A tag that disagrees with the tree ships a build that lies about which release it is, and the only fix afterwards is another tag.

## Changelog policy

Below 1.0.0 a minor version may change an interface. Anything an operator must act on (a migration that cannot be skipped, a renamed variable, a changed response) goes under Changed with the action spelled out, because the tag is the only warning an operator gets.

## Source files

- `.github/CONTRIBUTING.md`
- `CHANGELOG.md`
- `scripts/sync-versions.mjs`
- `.github/workflows/release.yml`
- `apps/backend/Dockerfile`
- `apps/frontend/Dockerfile`

## Related

- [Upgrades and releases](../self-hosting/upgrades-and-releases.md)
- [CI and workflows](./ci-and-workflows.md)
