/**
 * A document that is not the API's — the basemap style, map tiles, anything
 * else fetched by absolute URL.
 *
 * `ApiClient` is the wrong tool for these: it prefixes the backend's base URL
 * and attaches the session, neither of which belongs on somebody else's
 * server. What was missing was any shared handling at all, so callers reached
 * for a bare `fetch` and each invented its own failure mode. This answers
 * `null` for anything that is not a readable document, and the callers draw
 * their fallbacks from there.
 */
export async function fetchExternalJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
