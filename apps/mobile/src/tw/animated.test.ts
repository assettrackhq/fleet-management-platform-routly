import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The one rule that cost this app four invisible components.
 *
 * NativeWind maps `className` onto the `style` prop. Reanimated drives that
 * same prop. A component given both keeps only one of them, and which one it
 * keeps is not something the compiler, the linter or the type system has an
 * opinion about — nothing warns, nothing throws, the view is simply not on the
 * screen. Every skeleton in the app was invisible for weeks; so was the
 * offline banner's background, and a segmented control's selected pill.
 *
 * A render test would not catch this: it is an interaction between two
 * libraries that a test renderer stands in for. Reading the source does.
 *
 * The rule: the animation goes on `AnimatedView`, the classes go on a plain
 * `View` inside or around it.
 */

const ROOT = path.resolve(__dirname, '..', '..');
const SOURCE = /\.tsx$/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (entry === 'node_modules' || entry.startsWith('.')) return [];
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return SOURCE.test(entry) ? [full] : [];
  });
}

/** Every `<AnimatedView …>` opening tag, up to its closing bracket. */
function animatedViewTags(source: string): string[] {
  return [...source.matchAll(/<AnimatedView\b[^>]*>/g)].map((match) => match[0]);
}

describe('animated views are never given a className', () => {
  const files = [...sourceFiles(path.join(ROOT, 'src')), ...sourceFiles(path.join(ROOT, 'app'))];

  it('has files to check, so a broken glob cannot pass this silently', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(files.map((file) => path.relative(ROOT, file)))('%s', (relative) => {
    const offenders = animatedViewTags(readFileSync(path.join(ROOT, relative), 'utf8')).filter(
      (tag) => tag.includes('className')
    );

    expect(offenders).toEqual([]);
  });
});
