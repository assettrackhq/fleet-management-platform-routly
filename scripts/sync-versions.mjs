#!/usr/bin/env node

/**
 * Set one version across every package.json in the workspace.
 *
 * A release is one number, one tag, one changelog entry — but the number
 * lives in fourteen files, and the release workflow fails the tag when one
 * is left behind. This writes all fourteen; the tag and the changelog entry
 * stay manual (see .github/CONTRIBUTING.md "Releasing").
 *
 *   pnpm version:set 0.2.0
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version ?? '')) {
  console.error('usage: pnpm version:set <x.y.z>');
  process.exit(1);
}

const files = execFileSync(
  'git',
  ['ls-files', 'package.json', '*/package.json', 'packages/*/package.json'],
  {
    encoding: 'utf8',
  }
)
  .trim()
  .split('\n')
  .filter(Boolean);

for (const file of files) {
  const raw = readFileSync(file, 'utf8');
  const json = JSON.parse(raw);
  if (json.version === version) {
    console.log(`= ${file} (already ${version})`);
    continue;
  }
  json.version = version;
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
  console.log(`* ${file} -> ${version}`);
}

console.log('\nNext: pnpm install --lockfile-only (workspace links carry versions),');
console.log('then move CHANGELOG.md [Unreleased] into a new section and commit.');
