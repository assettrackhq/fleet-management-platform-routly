#!/usr/bin/env node
/**
 * Fail when a dependency arrives under a licence this project cannot ship.
 *
 * The application is AGPL-3.0 and two workspace packages are Apache-2.0 so they
 * can be used in closed products. Both promises are made about the whole tree,
 * not about the code we wrote: one GPL dependency reaching the Apache-2.0
 * packages breaks the promise on the tin, and nobody finds out until somebody
 * reads the licence file they were handed.
 *
 * The tree was surveyed by hand once — every licence in it was permissive — and
 * a survey is a photograph. This is the gate: it runs `pnpm licenses list`, so
 * it reads the same lockfile resolution the install produces, and it fails on
 * anything not named below.
 *
 * Dev dependencies are included. They are not distributed, so a copyleft build
 * tool would be no licence problem at all — but a licence that was never looked
 * at is worth a line in EXCEPTIONS rather than a silence, and the cost of
 * reading them is one entry each.
 */

import { execFileSync } from 'node:child_process';

/** Attribution and nothing else — safe under both of the licences we publish. */
const PERMISSIVE = new Set([
  '0BSD',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'CC-BY-4.0',
  'CC0-1.0',
  'ISC',
  'MIT',
  'MIT-0',
  'OFL-1.1',
  'Python-2.0',
  'Unlicense',
  'X11',
  'Zlib',
]);

/**
 * File-level copyleft: the condition attaches to their files, not to ours.
 * Using one of these unmodified costs nothing; editing a file inside one and
 * shipping it means publishing that file under its own licence. We vendor
 * nothing, so this set is allowed — tighten it here if that ever changes.
 */
const WEAK_COPYLEFT = new Set(['EPL-2.0', 'MPL-2.0']);

/**
 * Packages whose licence is not on either list and has been read anyway.
 * A name here is a decision with a reason attached, and it expires: an entry
 * that stops matching anything fails this check, so the list cannot rot into a
 * record of packages we no longer have.
 */
const EXCEPTIONS = new Map([
  [
    'require-like',
    'No licence field in package.json, but its `License` file is the MIT text word for word (Felix Geisendörfer, 2011). ' +
      'Reached only through @docusaurus/core → eval@0.1.8, the docs site build, which is never shipped with the app. ' +
      'note: the metadata is missing, not the grant; drop this entry if eval stops depending on it.',
  ],
]);

/**
 * pnpm hands back SPDX-ish strings rather than SPDX: lowercase `and`, `MIT/X11`
 * for the licence that has two names, parentheses around some expressions and
 * not others. OR binds loosest, so a choice of licences passes when any one
 * branch does, and every term of an AND has to hold.
 */
function isAllowed(expression) {
  const flattened = expression.replace(/[()]/g, ' ').replace(/\//g, ' OR ');
  return flattened
    .split(/\s+OR\s+/i)
    .some((branch) =>
      branch
        .split(/\s+AND\s+/i)
        .every((id) => PERMISSIVE.has(id.trim()) || WEAK_COPYLEFT.has(id.trim()))
    );
}

/**
 * The expression reader is the only part of this with a way to be subtly wrong,
 * and a gate that wrongly passes everything looks exactly like a clean tree. So
 * it states what it believes, and CI runs this before the check itself.
 */
const SELF_TEST = [
  ['MIT', true],
  ['MPL-2.0', true],
  ['MIT AND Apache-2.0', true],
  ['MIT and ISC', true], // pnpm writes the operator in lower case for some packages
  ['MIT/X11', true], // one licence, two names, joined by a slash
  ['(MIT OR GPL-3.0-or-later)', true], // a choice: we take the MIT branch
  ['(BSD-3-Clause OR GPL-2.0)', true],
  ['GPL-3.0-only', false],
  ['AGPL-3.0-or-later', false], // ours, and still not one we can take *from* a dependency
  ['LGPL-3.0', false],
  ['SSPL-1.0', false],
  ['MIT AND GPL-2.0', false], // every term of an AND has to hold
  ['Unknown', false],
];

if (process.argv.includes('--self-test')) {
  const wrong = SELF_TEST.filter(([expression, expected]) => isAllowed(expression) !== expected);
  for (const [expression, expected] of wrong) {
    console.error(`❌ "${expression}" should be ${expected ? 'allowed' : 'rejected'} and is not.`);
  }
  if (wrong.length > 0) process.exit(1);
  console.log(`✅ ${SELF_TEST.length} licence expressions read correctly.`);
  process.exit(0);
}

function readTree() {
  const raw = execFileSync('pnpm', ['licenses', 'list', '--json'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const tree = JSON.parse(raw);
  if (Object.keys(tree).length === 0) {
    throw new Error('pnpm reported no packages. Run `pnpm install` first.');
  }
  return tree;
}

const tree = readTree();
const offences = [];
const claimed = new Set();
let packages = 0;

for (const [licence, entries] of Object.entries(tree)) {
  for (const entry of entries) {
    packages += 1;
    if (isAllowed(licence)) continue;
    if (EXCEPTIONS.has(entry.name)) {
      claimed.add(entry.name);
      continue;
    }
    offences.push({ name: entry.name, versions: entry.versions.join(', '), licence });
  }
}

const stale = [...EXCEPTIONS.keys()].filter((name) => !claimed.has(name));

if (offences.length > 0) {
  console.error(
    `\n❌ ${offences.length} package(s) under a licence this project does not allow:\n`
  );
  for (const offence of offences.sort((a, b) => a.licence.localeCompare(b.licence))) {
    console.error(`   ${offence.licence.padEnd(28)} ${offence.name}@${offence.versions}`);
  }
  console.error(
    '\nEither drop the dependency, or — having read the licence and decided it is fine —\n' +
      'add it to EXCEPTIONS in scripts/check-licenses.mjs with the reason.\n'
  );
}

if (stale.length > 0) {
  console.error(
    `\n❌ ${stale.length} exception(s) in scripts/check-licenses.mjs no longer match anything:\n`
  );
  for (const name of stale) console.error(`   ${name}`);
  console.error('\nThe dependency is gone. Delete the entry.\n');
}

if (offences.length > 0 || stale.length > 0) process.exit(1);

console.log(
  `✅ ${packages} packages, ${Object.keys(tree).length} licence expressions, all permissive or reviewed.`
);
if (claimed.size > 0) {
  console.log(`   Reviewed by hand: ${[...claimed].join(', ')}.`);
}
