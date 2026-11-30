import { describe, expect, it } from 'vitest';
// `?raw` rather than node:fs — this package's tsconfig is a browser one and has
// no node types, which is correct for an app that never runs on a server.
import html from '../../index.html?raw';

/**
 * The first paint depends on three facts about `index.html` that are easy to
 * delete by accident and impossible to notice on a fast laptop.
 *
 * Measured on a mid-range phone profile — 4x CPU, 1.6 Mbps, 150 ms RTT — the
 * dashboard's first paint was 4552 ms of white screen. It is now ~440 ms, and
 * all of that came from these three, so each is asserted rather than trusted.
 *
 * This checks the source, not a build: the timings themselves belong to a
 * profiling run, since a threshold on wall-clock in CI measures the runner.
 */
describe('index.html boot shell', () => {
  it('renders something inside #root before any script runs', () => {
    // An empty #root is the 4.5 second white screen: nothing appears until the
    // whole entry graph has downloaded, parsed and executed.
    const root = html.match(/<div id="root">([\s\S]*?)<\/div>\s*\n\s*<script/);
    expect(root, '#root must contain the boot shell markup').not.toBeNull();
    expect(root?.[1]).toContain('id="boot"');
  });

  it('styles the shell inline, so it needs no stylesheet to paint', () => {
    const style = html.match(/<style>([\s\S]*?)<\/style>/);
    expect(style?.[1]).toContain('#boot');
    // A url() here would be a request, and a request is a round trip before
    // the first frame.
    expect(style?.[1]).not.toMatch(/url\(/);
  });

  it('hides the shell from assistive technology', () => {
    // It carries no information — announcing a skeleton is noise.
    expect(html).toMatch(/<div id="boot"[^>]*aria-hidden="true"/);
  });

  it('respects a reduced-motion preference', () => {
    expect(html).toContain('prefers-reduced-motion');
  });

  it('keeps the viewport covering the notch', () => {
    // Without this the safe-area insets resolve to zero and the layout stops
    // reaching the edges it was built to reach.
    expect(html).toContain('viewport-fit=cover');
  });
});
