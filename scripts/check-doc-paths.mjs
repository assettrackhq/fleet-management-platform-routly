/**
 * Doc path check.
 *
 * A docs page that names `apps/frontend/src/main.ts` after the file became
 * `main.tsx` sends a reader to nothing. This reads every Markdown file under
 * `apps/docs`, `docs` and the READMEs and checks that each backticked path that
 * starts at the repository root (`apps/`, `packages/`, `scripts/`, `deploy/`,
 * `docs/`, `.github/`) exists, tracked or generated. Globs, placeholders and
 * `…` ellipses are skipped. Run it with `node scripts/check-doc-paths.mjs`.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) =>
  execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 });

const tracked = new Set(git('ls-files').split('\n').filter(Boolean));
const directories = new Set();
for (const file of tracked) {
  for (let dir = path.posix.dirname(file); dir !== '.'; dir = path.posix.dirname(dir)) {
    directories.add(dir);
  }
}

const ROOTS = /^(apps|packages|scripts|deploy|docs|\.github|\.githooks)\//;
const SKIP = /[*<>{}$…]|\.\.\.|\bYOUR_|\bNAME\b|\bxxx\b/i;
// Written by a build or a generator, so absent from a fresh checkout by design.
const generated = (rel) => git('check-ignore', '--no-index', '-q', rel) === '';

function exists(rel) {
  if (tracked.has(rel) || directories.has(rel)) return true;
  try {
    return generated(rel);
  } catch {
    return false;
  }
}

const docs = [...tracked].filter(
  (file) =>
    /\.mdx?$/.test(file) &&
    (file.startsWith('apps/docs/docs/') ||
      file.startsWith('docs/') ||
      /(^|\/)README\.md$/.test(file) ||
      file.startsWith('.github/'))
);

const problems = [];
for (const file of docs) {
  const lines = readFileSync(path.join(REPO, file), 'utf8').split('\n');
  let fenced = false;
  lines.forEach((line, index) => {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced) return;
    for (const match of line.matchAll(/`([^`\n]+)`/g)) {
      let token = match[1].trim().split(/\s+/)[0];
      token = token
        .replace(/#.*$/, '')
        .replace(/:\d+(-\d+)?$/, '')
        .replace(/[),.;]+$/, '')
        .replace(/\/$/, '');
      if (!ROOTS.test(token) || SKIP.test(token)) continue;
      if (!exists(token)) problems.push(`${file}:${index + 1}: \`${token}\` does not exist`);
    }
  });
}

if (problems.length > 0) {
  console.error(`Dead paths in docs: ${problems.length}\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`Doc paths ok (${docs.length} files).`);
