/**
 * The long-lived vendor chunks. Only libraries that load on the critical path
 * are named; route-only heavy ones (recharts, maplibre-gl, @turf/turf) are
 * left out so they stay inside the lazy route chunks that dynamic-import them
 * instead of joining the eager first-paint graph. The libraries that rarely
 * change get their own chunks so a normal deploy does not invalidate them.
 */
const VENDOR_CHUNKS: Record<string, string[]> = {
  'vendor-react': ['/react/', '/react-dom/'],
  'vendor-core': [
    '@tanstack/react-router',
    '@tanstack/react-query',
    'tailwind-merge',
    '/clsx/',
    'class-variance-authority',
    '/openapi-fetch/',
    '/date-fns/',
    '/sonner/',
  ],
  'vendor-ui': ['@radix-ui/'],
  // The i18n stack initialises before the first render (`main.tsx` imports it
  // for its side effect), so it is always in the eager path — but it is
  // third-party code that changes on its own schedule, and left ungrouped it
  // landed in the entry chunk and was re-downloaded on every deploy.
  'vendor-i18n': ['/i18next/', 'react-i18next', 'i18next-browser-languagedetector'],
  // Every icon is its own module, and each one shared between the eager graph
  // and a lazy route became its own chunk: 28 files of about a kilobyte, all
  // fetched before first paint.
  'vendor-icons': ['lucide-react'],
};

/**
 * App modules used by more than one chunk are grouped by the directory they
 * live in, so a route reaches its shared UI in one request per directory and
 * not one per file. Without this every module shared by two lazy routes
 * became a chunk of its own: 59 files under 1 KB on the trips page.
 * `shell` holds what the entry already needs; `shared-*` is only fetched by
 * the routes that use it. Coarser groups were tried and were worse: one
 * chunk for all shared app code or all packages loaded 1.1 MB on a page that
 * needs half of it, and merging the two kinds into one made chunks import
 * each other in a cycle that reloaded the page.
 */
export function appChunk(id: string, kind: 'shell' | 'shared'): string | null {
  if (kind === 'shell') return 'shell';
  const pkg = id.match(/[\\/]packages[\\/]([^\\/]+)[\\/](?:src|dist)[\\/]/)?.[1];
  if (pkg) return `${kind}-pkg-${pkg}`;
  const rel = id.split(/[\\/]src[\\/]/).pop() ?? '';
  const parts = rel.split(/[\\/]/);
  const depth = parts[0] === 'app' ? 3 : parts[0] === 'components' ? 2 : 1;
  const dir = parts.slice(0, Math.min(depth, parts.length - 1));
  return `${kind}-${dir.join('-') || 'root'}`;
}

export const APP_SRC =
  /[\\/](?:apps[\\/]frontend|packages[\\/](?:ui|shared|tokens|sdk))[\\/](?:src|dist)[\\/]/;

export function vendorChunk(id: string): string | null {
  for (const [chunk, patterns] of Object.entries(VENDOR_CHUNKS)) {
    if (patterns.some((pattern) => id.includes(pattern))) return chunk;
  }
  return null;
}
