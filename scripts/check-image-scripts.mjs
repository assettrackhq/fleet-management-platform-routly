/**
 * Image script check.
 *
 * The backend image ships `scripts/` and `prisma/` beside the compiled `dist/`,
 * and no `src/` (the runner stage of `apps/backend/Dockerfile`). A script the
 * docs tell an operator to run inside the container therefore dies on
 * `Cannot find module '/app/src/...'` the moment it, or anything it imports,
 * reaches into `src/` — and nothing notices until someone follows the docs on a
 * fresh install.
 *
 * This reads every `backend npx tsx <script>` command out of the docs and
 * READMEs, follows the relative imports of each script, and fails when one
 * leaves the directories the image ships. Run it with
 * `node scripts/check-image-scripts.mjs`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = path.join(REPO, 'apps/backend');
// The TypeScript the runner stage copies out of the builder.
const SHIPPED = /^(scripts|prisma)\//;

const tracked = execFileSync('git', ['ls-files'], { cwd: REPO, encoding: 'utf8' }).split('\n');
const docs = tracked.filter(
  (file) =>
    /\.mdx?$/.test(file) &&
    (file.startsWith('apps/docs/docs/') ||
      file.startsWith('docs/') ||
      /(^|\/)README\.md$/.test(file))
);

// `exec backend npx tsx scripts/x.ts`, with or without a line continuation
// between the service name and the command.
const COMMAND = /\bbackend\s+(?:\\\s*)?npx\s+tsx\s+([\w./-]+\.ts)\b/g;

/** Script path → the first doc that runs it in the container. */
const documented = new Map();
for (const file of docs) {
  for (const match of readFileSync(path.join(REPO, file), 'utf8').matchAll(COMMAND)) {
    if (!documented.has(match[1])) documented.set(match[1], file);
  }
}

// A rule that sees nothing should say so rather than report "ok".
if (documented.size === 0) {
  console.error('Image script check found no `backend npx tsx …` command in the docs.');
  process.exit(1);
}

// Type-only imports are erased at run time, but they are refused all the same:
// the rule stays one sentence, and `import { type A, b }` is one edit away.
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"\n]+)['"]/gm;

const problems = [];

/** Follows relative imports from `rel` (a path under apps/backend). */
function walk(rel, chain, seen) {
  if (seen.has(rel)) return;
  seen.add(rel);
  const source = readFileSync(path.join(BACKEND, rel), 'utf8');
  for (const [, specifier] of source.matchAll(SPECIFIER)) {
    const target = path.posix.join(path.posix.dirname(rel), specifier).replace(/\.js$/, '.ts');
    if (!SHIPPED.test(target)) {
      problems.push(
        `${[...chain, rel].join(' → ')} imports ${target}, which the image does not ship`
      );
    } else if (existsSync(path.join(BACKEND, target))) {
      walk(target, [...chain, rel], seen);
    }
  }
}

for (const [script, doc] of documented) {
  if (!existsSync(path.join(BACKEND, script))) {
    problems.push(
      `${doc} runs ${script} in the container, and apps/backend/${script} does not exist`
    );
    continue;
  }
  walk(script, [], new Set());
}

if (problems.length > 0) {
  console.error(
    `Scripts the docs run inside the backend container cannot run there: ${problems.length}\n${problems.join('\n')}`
  );
  process.exit(1);
}
console.log(
  `Image scripts ok (${documented.size} documented: ${[...documented.keys()].sort().join(', ')}).`
);
