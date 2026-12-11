// O-004 (specs/tanda-hallazgos): the fallback web reader must not reach internal hosts, directly or by redirect.
import { describe, expect, it, vi } from "vitest";
import { isBlockedIp, safeFetch } from "@/lib/safe-fetch.server";

const PUBLIC_IP = "93.184.215.14";
// Oli O3: one message for every rejection by destination (internal or not answering), another when the check itself
// could not run, and «no válida» only for a URL that is badly written.
const UNREADABLE = /^No he podido leer esa web/;
const UNCHECKED = "No he podido comprobar esa web ahora; prueba de nuevo en un rato.";
const INVALID = "La web no es válida";

function resolverFor(map: Record<string, string[]>) {
  return vi.fn(async (host: string) => map[host] ?? []);
}

function okResponse(body = "<html><body>hola</body></html>") {
  return new Response(body, { status: 200, headers: { "content-type": "text/html" } });
}

describe("isBlockedIp", () => {
  it.each([
    "127.0.0.1",
    "127.1.2.3",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd00:ec2::254",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:a9fe:a9fe",
    "64:ff9b::a9fe:a9fe",
    "2002:7f00:1::",
    "::ffff:0:7f00:1",
    "::ffff:0:808:808",
    "fec0::1",
    "64:ff9b:1::a9fe:a9fe",
    "64:ff9b:1::808:808",
    "192.88.99.1",
    "192.31.196.1",
  ])("blocks %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  it.each([PUBLIC_IP, "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111"])("allows %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(false);
  });

  it("blocks what is not an IP at all", () => {
    expect(isBlockedIp("not-an-ip")).toBe(true);
  });
});

describe("safeFetch", () => {
  it.each([
    "http://localhost/",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.1.2.3/",
    "http://[::1]/",
    "http://2130706433/",
    "http://0x7f000001/",
    "http://0177.0.0.1/",
    "http://127.1/",
    "http://[::ffff:127.0.0.1]/",
    "http://metadata.google.internal/",
  ])("rejects %s without fetching it", async (url) => {
    const fetcher = vi.fn(async () => okResponse());
    const resolve = resolverFor({
      localhost: ["127.0.0.1"],
      "metadata.google.internal": [PUBLIC_IP],
    });
    await expect(safeFetch(url, {}, { fetcher, resolve })).rejects.toThrow(UNREADABLE);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a host that resolves to an internal address", async () => {
    const fetcher = vi.fn(async () => okResponse());
    const resolve = resolverFor({ "evil.example.com": [PUBLIC_IP, "10.0.0.7"] });
    await expect(safeFetch("https://evil.example.com/", {}, { fetcher, resolve })).rejects.toThrow(
      UNREADABLE,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fails closed with a neutral message when DNS answers nothing", async () => {
    const fetcher = vi.fn(async () => okResponse());
    await expect(
      safeFetch("https://nowhere.example.com/", {}, { fetcher, resolve: resolverFor({}) }),
    ).rejects.toThrow(UNCHECKED);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fails closed with a neutral message when DNS fails or times out", async () => {
    const fetcher = vi.fn(async () => okResponse());
    const resolve = vi.fn(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    await expect(safeFetch("https://slow.example.com/", {}, { fetcher, resolve })).rejects.toThrow(
      UNCHECKED,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("the default DNS check fails closed with the neutral message when DoH is down", async () => {
    const realFetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 503 }));
    const fetcher = vi.fn(async () => okResponse());
    await expect(safeFetch("https://down.example.com/", {}, { fetcher })).rejects.toThrow(
      UNCHECKED,
    );
    expect(fetcher).not.toHaveBeenCalled();
    realFetch.mockRestore();
  });

  it.each([
    "http://public.example.com:8080/",
    "https://public.example.com:22/",
    "http://public.example.com:6379/",
  ])("rejects the port of %s", async (url) => {
    const fetcher = vi.fn(async () => okResponse());
    const resolve = resolverFor({ "public.example.com": [PUBLIC_IP] });
    await expect(safeFetch(url, {}, { fetcher, resolve })).rejects.toThrow(UNREADABLE);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    "http://public.example.com:80/",
    "https://public.example.com:443/",
    "http://public.example.com:443/",
  ])("accepts the port of %s", async (url) => {
    const fetcher = vi.fn(async () => okResponse());
    const resolve = resolverFor({ "public.example.com": [PUBLIC_IP] });
    await expect(safeFetch(url, {}, { fetcher, resolve })).resolves.toBeInstanceOf(Response);
  });

  it("a badly written URL is «no válida»", async () => {
    const fetcher = vi.fn(async () => okResponse());
    await expect(safeFetch("http://", {}, { fetcher, resolve: resolverFor({}) })).rejects.toThrow(
      INVALID,
    );
  });

  it.each(["file:///etc/passwd", "ftp://example.com/", "gopher://example.com/"])(
    "rejects the scheme of %s",
    async (url) => {
      const fetcher = vi.fn(async () => okResponse());
      await expect(
        safeFetch(url, {}, { fetcher, resolve: resolverFor({ "example.com": [PUBLIC_IP] }) }),
      ).rejects.toThrow(INVALID);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it("does not follow a public site that redirects to an internal one", async () => {
    const fetcher = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(null, {
          status: 302,
          headers: { location: "http://169.254.169.254/latest/meta-data/" },
        }),
    );
    const resolve = resolverFor({ "public.example.com": [PUBLIC_IP] });
    await expect(
      safeFetch("https://public.example.com/", {}, { fetcher, resolve }),
    ).rejects.toThrow(UNREADABLE);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ redirect: "manual" });
  });

  it("does not follow a redirect to a public name that resolves internal", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(null, { status: 301, headers: { location: "https://rebind.example.com/x" } }),
    );
    const resolve = resolverFor({
      "public.example.com": [PUBLIC_IP],
      "rebind.example.com": ["192.168.0.10"],
    });
    await expect(
      safeFetch("https://public.example.com/", {}, { fetcher, resolve }),
    ).rejects.toThrow(UNREADABLE);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("stops after too many redirects", async () => {
    let n = 0;
    const fetcher = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: `https://public.example.com/${++n}` },
        }),
    );
    const resolve = resolverFor({ "public.example.com": [PUBLIC_IP] });
    await expect(
      safeFetch("https://public.example.com/", {}, { fetcher, resolve, maxRedirects: 3 }),
    ).rejects.toThrow(UNREADABLE);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("reads a public site, following a public redirect", async () => {
    const fetcher = vi
      .fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: "/home" } }))
      .mockResolvedValueOnce(okResponse());
    const resolve = resolverFor({ "public.example.com": [PUBLIC_IP] });
    const res = await safeFetch("https://public.example.com/", {}, { fetcher, resolve });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("hola");
    expect(fetcher.mock.calls[1]?.[0]).toBe("https://public.example.com/home");
  });
});
