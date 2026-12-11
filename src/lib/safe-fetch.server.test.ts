// O-004 (specs/tanda-hallazgos): the fallback web reader must not reach internal hosts, directly or by redirect.
import { describe, expect, it, vi } from "vitest";
import { isBlockedIp, safeFetch } from "@/lib/safe-fetch.server";

const PUBLIC_IP = "93.184.215.14";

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
    await expect(safeFetch(url, {}, { fetcher, resolve })).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a host that resolves to an internal address", async () => {
    const fetcher = vi.fn(async () => okResponse());
    const resolve = resolverFor({ "evil.example.com": [PUBLIC_IP, "10.0.0.7"] });
    await expect(
      safeFetch("https://evil.example.com/", {}, { fetcher, resolve }),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a host that does not resolve", async () => {
    const fetcher = vi.fn(async () => okResponse());
    await expect(
      safeFetch("https://nowhere.example.com/", {}, { fetcher, resolve: resolverFor({}) }),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["file:///etc/passwd", "ftp://example.com/", "gopher://example.com/"])(
    "rejects the scheme of %s",
    async (url) => {
      const fetcher = vi.fn(async () => okResponse());
      await expect(
        safeFetch(url, {}, { fetcher, resolve: resolverFor({ "example.com": [PUBLIC_IP] }) }),
      ).rejects.toThrow();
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
    ).rejects.toThrow();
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
    ).rejects.toThrow();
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
    ).rejects.toThrow();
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
