/**
 * `Content-Disposition: attachment` for a name a user typed.
 *
 * A header value is Latin-1 at best, so a receipt called «Счёт №5.pdf» put
 * raw into `filename="…"` is either mangled or refused by Node outright
 * ("Invalid character in header content"). RFC 6266 gives both halves: a
 * plain ASCII `filename` every client understands, and `filename*` in UTF-8
 * (RFC 5987) that modern browsers prefer, so the download keeps its real name.
 */
export function attachmentDisposition(fileName: string): string {
  const fallback = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '') || 'download';
  // encodeURIComponent leaves ' ( ) * alone, which RFC 5987 does not allow in
  // an ext-value; they are escaped by hand.
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
