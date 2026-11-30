import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A control whose height is fixed cannot hold the reader's text.
 *
 * Every chip, segment and field in this app was written at text size L and
 * given the height it happened to need there — `h-9` for a filter chip, `h-11`
 * for the search field, `h-12` for the login form. Turned up two sizes on an
 * iPhone, those boxes stayed exactly where they were and the labels inside
 * them grew through the top and bottom edges: the fleet sheet's segmented
 * control read "Vehicles" and "Drivers" sliced through the middle, and the
 * chips beside it the same. Nothing warns about it, nothing throws, and it is
 * invisible to anybody testing at the default size — which is everybody, until
 * a reader who is not everybody opens the app.
 *
 * `min-h-` is the fix, with padding to match: the box keeps the proportions it
 * was drawn with and grows when the text does.
 *
 * The rule below is the part of that a machine can check. A square — the same
 * `h-` and any `w-` — is an icon tile or a dot, whose contents are a fixed
 * glyph and do not scale, so it is left alone. What is left is a tall box with
 * no width of its own, which is a row, a field or a control, and those hold
 * text. The few that genuinely do not are named here, with what they hold.
 */

/** `h-8` and up — 32 points, about where a box stops being a dot or a rule. */
const MIN_CONTROL_HEIGHT = 8;

/**
 * Boxes that are sized rather than filled: a map's viewport, a chart's plot.
 * Nothing inside them is text, so their height is a frame, not a ceiling.
 */
const SIZED_VIEWPORTS = new Set([
  'app/(app)/(timeline)/[id].tsx',
  'app/(app)/live/vehicle/[id].tsx',
  'app/(app)/live/zone/[id].tsx',
  'src/components/ui/Skeleton.tsx',
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      return entry === 'node_modules' || entry === '__tests__' ? [] : sourceFiles(full);
    }
    return full.endsWith('.tsx') ? [full] : [];
  });
}

/** `h-11`, `h-2.5`, `h-[44px]` — but never `min-h-`, `max-h-` or `leading-`. */
const HEIGHT = /(?<![\w-])h-(?:\[(\d+)px\]|(\d+(?:\.\d+)?))\b/g;
const WIDTH = /(?<![\w-])w-(?:\[\d+px\]|\d+(?:\.\d+)?|full|screen|auto)\b/;

/** Every class list in the file, however it is spelt. */
function classLists(source: string): string[] {
  return [...source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|'([^']*)')/g)].map(
    (match) => match[1] ?? match[2] ?? match[3] ?? ''
  );
}

function fixedHeightControls(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  return classLists(source).flatMap((classes) => {
    if (WIDTH.test(classes)) return [];
    return [...classes.matchAll(HEIGHT)]
      .map((match) => Number(match[1] ?? 0) / 4 || Number(match[2]))
      .filter((height) => height >= MIN_CONTROL_HEIGHT)
      .map((height) => `${file}: h-${height}`);
  });
}

describe('fixed heights', () => {
  const files = [...sourceFiles('app'), ...sourceFiles('src')];

  it('finds the app to check', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('gives no control a height its text can outgrow', () => {
    const offenders = files
      .filter((file) => !SIZED_VIEWPORTS.has(file))
      .flatMap(fixedHeightControls);

    expect(offenders).toEqual([]);
  });
});
