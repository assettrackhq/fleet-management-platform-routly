/**
 * Stop the application stylesheet from holding up the first paint.
 *
 * `index.html` carries an inert shell with its styles inlined, so it can paint
 * on the first frame — except a stylesheet in `<head>` blocks rendering no
 * matter what is inline, and this one arrives over the same throttled link as
 * the entry graph's sixteen module preloads. Measured on a mid-range phone,
 * that pushed the shell's paint out to two seconds.
 *
 * Loading it as `media="print"` takes it off the critical path; the onload
 * handler promotes it the moment it lands. Nothing renders unstyled in
 * practice: React cannot mount before roughly 250 KB of compressed JavaScript
 * has arrived and run, and the stylesheet is a sixth of that.
 */
export function deferStylesheet() {
  return {
    name: 'routly:defer-stylesheet',
    apply: 'build' as const,
    enforce: 'post' as const,
    transformIndexHtml(html: string) {
      return html.replace(
        /<link rel="stylesheet"([^>]*?)href="([^"]+)"([^>]*)>/g,
        (_m, before: string, href: string, after: string) =>
          `<link rel="stylesheet"${before}href="${href}"${after} media="print" ` +
          `onload="this.media='all';this.onload=null">` +
          `<noscript><link rel="stylesheet" href="${href}"></noscript>`
      );
    },
  };
}
