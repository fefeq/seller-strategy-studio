// O-004 (specs/tanda-hallazgos): fetch a URL the user typed without reaching internal hosts. Only http/https; the
// host is resolved and every address must be public (no private, loopback, link-local, metadata, multicast or their
// IPv6 forms); redirects are followed by hand, up to a cap, validating each hop. Decimal/hex/octal IPv4 spellings
// (2130706433, 0x7f000001, 0177.0.0.1, 127.1) arrive already normalised to dotted form by the WHATWG URL parser.
// Residual risk (documented for Oli): the runtime's fetch resolves the name again, so a DNS answer that changes between
// our check and the request (rebinding) is not pinned; pinning the IP would break TLS/SNI on the Workers runtime.

export type Resolver = (host: string) => Promise<string[]>;
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

const BLOCKED_NAME = /(^|\.)(localhost|local|internal|localdomain|home\.arpa)$|^metadata$/i;
const REDIRECT = new Set([301, 302, 303, 307, 308]);
/** Only for a URL that is badly written (it does not parse, or is not http/https, or carries credentials). */
export const SITE_INVALID = "La web no es válida";
/** Oli O3: one message for every rejection by destination, internal or not answering, so it says nothing of the network. */
export const SITE_UNREADABLE = "No he podido leer esa web. Prueba a pegar el texto.";
/** The DNS check itself could not run (DoH down, timed out or empty): still fails closed, without blaming the URL. */
export const SITE_UNCHECKED = "No he podido comprobar esa web ahora; prueba de nuevo en un rato.";
const ALLOWED_PORTS = new Set(["", "80", "443"]);

function parseV4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  return nums.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) ? nums : null;
}

function blockedV4([a, b, c]: number[]): boolean {
  return (
    a === 0 || // "this" network
    (a === 192 && b === 88 && c === 99) || // 6to4 relay anycast
    (a === 192 && b === 31 && c === 196) || // AS112
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224 // multicast, reserved, broadcast
  );
}

/** Eight 16-bit groups, or null when it is not an IPv6 address. Accepts an embedded dotted IPv4 tail. */
function parseV6(raw: string): number[] | null {
  let ip = raw.toLowerCase().split("%")[0] ?? "";
  if (!ip.includes(":")) return null;
  const tail = ip.match(/:(\d+\.\d+\.\d+\.\d+)$/);
  if (tail?.[1]) {
    const v4 = parseV4(tail[1]);
    if (!v4) return null;
    ip =
      ip.slice(0, -tail[1].length) +
      ((v4[0]! << 8) | v4[1]!).toString(16) +
      ":" +
      ((v4[2]! << 8) | v4[3]!).toString(16);
  }
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

function v4From(hi: number, lo: number): number[] {
  return [hi >> 8, hi & 0xff, lo >> 8, lo & 0xff];
}

function blockedV6(g: number[]): boolean {
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const zeroTo4 = g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0;
  if (zeroTo4 && g5 === 0) return g6 === 0 || blockedV4(v4From(g6, g7)); // ::, ::1, ::a.b.c.d
  if (zeroTo4 && g5 === 0xffff) return blockedV4(v4From(g6, g7)); // IPv4-mapped
  if (g0 === 0) return true; // the rest of ::/16, ::ffff:0:0/96 (SIIT) included: reserved
  if (g0 === 0x64 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0)
    return blockedV4(v4From(g6, g7)); // NAT64
  if (g0 === 0x64 && g1 === 0xff9b && g2 === 1) return true; // local-use NAT64 (64:ff9b:1::/48)
  if (g0 === 0x2002) return blockedV4(v4From(g1, g2)); // 6to4
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0xdb8)) return true; // Teredo, documentation
  return (
    (g0 & 0xfe00) === 0xfc00 || // unique local (fd00:ec2::254 is AWS metadata)
    (g0 & 0xffc0) === 0xfe80 || // link-local
    (g0 & 0xffc0) === 0xfec0 || // site-local (deprecated)
    (g0 & 0xff00) === 0xff00 // multicast
  );
}

/** True for any address a server-side read must never reach; anything that does not parse as an IP counts as blocked. */
export function isBlockedIp(raw: string): boolean {
  const ip = raw.replace(/^\[|\]$/g, "");
  const v4 = parseV4(ip);
  if (v4) return blockedV4(v4);
  const v6 = parseV6(ip);
  if (v6) return blockedV6(v6);
  return true;
}

function isIpLiteral(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "");
  return parseV4(h) !== null || parseV6(h) !== null;
}

/** A and AAAA records through DNS over HTTPS (works on the Workers runtime, no dependency). Fails closed. */
export const dohResolve: Resolver = async (host) => {
  const query = async (type: "A" | "AAAA") => {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
      { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(5_000) },
    );
    if (!res.ok) throw new Error("dns");
    const body = (await res.json()) as { Answer?: { type: number; data: string }[] };
    return (body.Answer ?? []).filter((a) => a.type === (type === "A" ? 1 : 28)).map((a) => a.data);
  };
  const [a, aaaa] = await Promise.all([query("A"), query("AAAA")]);
  return [...a, ...aaaa];
};

/** Validates one hop. `typed` is the URL the person wrote: its form errors are «no válida»; on a redirect they are not. */
async function assertPublic(url: URL, resolve: Resolver, typed: boolean): Promise<void> {
  const badForm = typed ? SITE_INVALID : SITE_UNREADABLE;
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(badForm);
  if (url.username || url.password) throw new Error(badForm);
  const host = url.hostname.replace(/\.$/, "");
  if (!host) throw new Error(badForm);
  if (!ALLOWED_PORTS.has(url.port)) throw new Error(SITE_UNREADABLE);
  if (BLOCKED_NAME.test(host)) throw new Error(SITE_UNREADABLE);
  if (isIpLiteral(host)) {
    if (isBlockedIp(host)) throw new Error(SITE_UNREADABLE);
    return;
  }
  if (!host.includes(".")) throw new Error(SITE_UNREADABLE);
  let ips: string[];
  try {
    ips = await resolve(host);
  } catch {
    throw new Error(SITE_UNCHECKED);
  }
  if (ips.length === 0) throw new Error(SITE_UNCHECKED);
  if (ips.some(isBlockedIp)) throw new Error(SITE_UNREADABLE);
}

/** Fetches a user-typed URL: validates the address and every redirect hop. */
export async function safeFetch(
  raw: string,
  init: RequestInit = {},
  opts: { resolve?: Resolver; fetcher?: Fetcher; maxRedirects?: number } = {},
): Promise<Response> {
  const resolve = opts.resolve ?? dohResolve;
  const fetcher: Fetcher =
    opts.fetcher ??
    ((u, i) => fetch(u, { ...i, signal: i?.signal ?? AbortSignal.timeout(20_000) }));
  const maxRedirects = opts.maxRedirects ?? 5;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(SITE_INVALID);
  }
  for (let hop = 0; ; hop++) {
    await assertPublic(url, resolve, hop === 0);
    const res = await fetcher(url.toString(), { ...init, redirect: "manual" });
    const location = res.headers.get("location");
    if (!REDIRECT.has(res.status) || !location) return res;
    await res.body?.cancel().catch(() => undefined);
    if (hop >= maxRedirects) throw new Error(SITE_UNREADABLE);
    try {
      url = new URL(location, url);
    } catch {
      throw new Error(SITE_UNREADABLE);
    }
  }
}
