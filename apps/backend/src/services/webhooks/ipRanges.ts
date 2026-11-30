import { isIP } from 'node:net';

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    octets.push(n);
  }
  return octets;
}

/** Is an IPv4 address (as 4 octets) in a blocked/private/reserved range? */
function isBlockedIpv4(octets: number[]): boolean {
  const [a, b] = octets;
  // 0.0.0.0/8 — "this host" / unspecified
  if (a === 0) return true;
  // 127.0.0.0/8 — loopback
  if (a === 127) return true;
  // 10.0.0.0/8 — private
  if (a === 10) return true;
  // 172.16.0.0/12 — private
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 — private
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 — link-local (incl. 169.254.169.254 cloud metadata)
  if (a === 169 && b === 254) return true;
  // 100.64.0.0/10 — CGNAT (RFC 6598)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 255.255.255.255 — limited broadcast
  if (octets.every((o) => o === 255)) return true;
  return false;
}

/** Expand a normalized IPv6 string to its 8 16-bit groups, or null if invalid. */
function expandIpv6Groups(ip: string): number[] | null {
  let head = ip;
  // Strip a zone id (fe80::1%eth0) if present.
  const pct = head.indexOf('%');
  if (pct !== -1) head = head.slice(0, pct);

  const halves = head.split('::');
  if (halves.length > 2) return null;

  const toGroups = (segment: string): number[] => {
    if (segment === '') return [];
    return segment.split(':').map((g) => parseInt(g, 16));
  };

  const left = halves[0] === undefined ? [] : toGroups(halves[0]);
  const right = halves.length === 2 ? toGroups(halves[1]) : [];

  if (left.some(Number.isNaN) || right.some(Number.isNaN)) return null;

  if (halves.length === 2) {
    const fill = 8 - left.length - right.length;
    if (fill < 0) return null;
    return [...left, ...Array(fill).fill(0), ...right];
  }
  return left.length === 8 ? left : null;
}

/**
 * Is an IPv6 address blocked? Handles loopback (::1), unspecified (::),
 * link-local (fe80::/10), unique-local (fc00::/7) and IPv4-mapped
 * (::ffff:a.b.c.d → delegates to the embedded IPv4 check).
 */
function isBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();

  // IPv4-mapped (::ffff:127.0.0.1) — validate the embedded v4 address.
  const mappedV4 = lower.match(/::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (mappedV4) {
    const octets = parseIpv4(mappedV4[1]);
    return octets ? isBlockedIpv4(octets) : true;
  }

  const groups = expandIpv6Groups(lower);
  if (!groups) return true; // unparseable → fail closed

  // IPv4-compatible / mapped expressed numerically (::a.b.c.d already handled above
  // as text; numeric ::ffff:xxxx:xxxx covers the same embedded v4).
  if (
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0xffff
  ) {
    const a = (groups[6] >> 8) & 0xff;
    const b = groups[6] & 0xff;
    const c = (groups[7] >> 8) & 0xff;
    const d = groups[7] & 0xff;
    return isBlockedIpv4([a, b, c, d]);
  }

  // :: (unspecified) and ::1 (loopback)
  if (groups.every((g) => g === 0)) return true; // ::
  if (groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1) return true; // ::1

  const first = groups[0];
  // fe80::/10 — link-local (first 10 bits = 1111111010)
  if ((first & 0xffc0) === 0xfe80) return true;
  // fc00::/7 — unique-local (first 7 bits = 1111110)
  if ((first & 0xfe00) === 0xfc00) return true;

  return false;
}

/**
 * Returns true if `ip` (an IPv4 or IPv6 literal) falls in a range we refuse to
 * deliver to. Unparseable input is treated as blocked (fail closed).
 */
export function isBlockedAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) {
    const octets = parseIpv4(ip);
    return octets ? isBlockedIpv4(octets) : true;
  }
  if (family === 6) {
    return isBlockedIpv6(ip);
  }
  // Not an IP literal at all → caller should resolve first; block here.
  return true;
}
