import { createRequire } from 'node:module';
import { VehicleStatusColors } from '@routly/shared/telemetry';
import { describe, expect, it } from 'vitest';

/**
 * The same fault, twice.
 *
 * A vehicle's status is drawn two ways: as a hex passed to a native prop, read
 * from `@routly/shared`, and as a Tailwind class, read from
 * `tailwind.config.js`. Nothing connected the two, so parked and offline were
 * swapped in the config long after they were fixed in the shared map — the
 * fleet list painted a parked vehicle red and a silent one grey, while the
 * filter chip a few pixels above painted them the other way round.
 *
 * Neither the compiler nor the linter has an opinion about a hex code. This
 * does.
 */

const config = createRequire(import.meta.url)('../../tailwind.config.js') as {
  theme: { extend: { colors: { vehicle: Record<string, string> } } };
};

const fromTailwind = config.theme.extend.colors.vehicle;

describe('vehicle status colours', () => {
  it.each(Object.keys(VehicleStatusColors))('%s is the same colour as on the web', (status) => {
    expect(fromTailwind[status]).toBe(
      VehicleStatusColors[status as keyof typeof VehicleStatusColors]
    );
  });

  it('describes every status, so a new one cannot be added to only one of them', () => {
    expect(Object.keys(fromTailwind).sort()).toEqual(Object.keys(VehicleStatusColors).sort());
  });
});

/**
 * A Tailwind class naming a shade the config does not define resolves to
 * nothing at all — silently. `dark:bg-danger-900/30` was written in three
 * components against a palette that stopped at 600, so in dark mode the badge
 * kept the light background underneath it and an Offline pill glowed pink
 * against a black sheet. Nothing warns: not the compiler, not the linter, not
 * the bundler.
 */
describe('every colour a class names exists in the palette', () => {
  const palette: Record<string, Set<string>> = {};
  for (const [, family, body] of (
    require('node:fs').readFileSync(
      require('node:path').resolve(__dirname, '../../tailwind.config.js'),
      'utf8'
    ) as string
  ).matchAll(/(\w+):\s*\{((?:\s*\d+:\s*'#[0-9a-fA-F]+',?)+)\s*\}/g)) {
    palette[family] = new Set([...body.matchAll(/(\d+):/g)].map((m) => m[1]));
  }

  const sources = (dir: string): string[] => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    return fs.readdirSync(dir).flatMap((entry: string) => {
      const full = path.join(dir, entry);
      if (entry === 'node_modules' || entry.startsWith('.')) return [];
      if (fs.statSync(full).isDirectory()) return sources(full);
      return entry.endsWith('.tsx') ? [full] : [];
    });
  };

  const root = require('node:path').resolve(__dirname, '../..');
  const files = [...sources(`${root}/src`), ...sources(`${root}/app`)];

  it('has files and a palette to check, so a broken glob cannot pass this', () => {
    expect(files.length).toBeGreaterThan(20);
    expect(Object.keys(palette).length).toBeGreaterThan(3);
  });

  it('names no shade the config is missing', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const missing: string[] = [];
    for (const file of files) {
      for (const [, family, shade] of fs
        .readFileSync(file, 'utf8')
        .matchAll(/(?:bg|text|border)-(\w+)-(\d+)/g)) {
        if (palette[family] && !palette[family].has(shade)) {
          missing.push(`${family}-${shade} in ${file.slice(root.length + 1)}`);
        }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
