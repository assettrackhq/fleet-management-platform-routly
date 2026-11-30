/**
 * Recovers from a deploy that happened while the app was open.
 *
 * Route code is split into content-hashed chunks, and a deploy replaces them
 * with new filenames. A tab loaded before the deploy still holds the old list,
 * so the first navigation to a not-yet-loaded page requests a file that no
 * longer exists and dies with "Failed to fetch dynamically imported module" —
 * a dead end the user can only escape by knowing to hard-reload.
 *
 * Correct cache headers on index.html stop this for new page loads, but cannot
 * help a tab that is already running. Reloading picks up the current build.
 */

const RELOAD_MARKER = 'routly:chunk-reload-at';
/** Two reloads inside this window means reloading is not the fix — stop. */
const RELOAD_COOLDOWN_MS = 10_000;

function isStaleChunkError(reason: unknown): boolean {
  const message =
    reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : '';
  return (
    // Chrome/Safari, Firefox, and the preload variant respectively.
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('Importing a module script failed')
  );
}

function reloadOnce(): void {
  // A genuinely missing chunk — a broken build, an offline user — would
  // otherwise put the tab in a reload loop, which is worse than the error.
  const last = Number(sessionStorage.getItem(RELOAD_MARKER) ?? 0);
  if (last && Date.now() - last < RELOAD_COOLDOWN_MS) return;

  sessionStorage.setItem(RELOAD_MARKER, String(Date.now()));
  window.location.reload();
}

export function installStaleChunkRecovery(): void {
  // Vite's own signal for a failed chunk preload, which fires before the
  // import rejects and carries the URL it could not reach.
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadOnce();
  });

  // The import may also fail outside a preload — a lazy route entered directly.
  window.addEventListener('unhandledrejection', (event) => {
    if (!isStaleChunkError(event.reason)) return;
    event.preventDefault();
    reloadOnce();
  });
}
