/**
 * Turning the URLs an authorization request carries into what a person can
 * check at a glance: the host, and nothing a client could dress up.
 */

/** The host of an HTTPS URL; null for anything else, so a link is never shown for it. */
export function httpsHost(uri: string | null): string | null {
  if (!uri) return null;
  try {
    const url = new URL(uri);
    return url.protocol === 'https:' ? url.host : null;
  } catch {
    return null;
  }
}

/**
 * Where the browser goes after the decision. An HTTPS or loopback redirect
 * shows its host; a native app's scheme (`vscode://…`) shows the scheme and
 * host, because the scheme is what names the app.
 */
export function redirectTarget(uri: string | null): string | null {
  if (!uri) return null;
  try {
    const url = new URL(uri);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.host;
    return url.host ? `${url.protocol}//${url.host}` : url.protocol;
  } catch {
    return null;
  }
}
