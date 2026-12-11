// O-004 (specs/tanda-hallazgos): when Firecrawl fails, the plain-fetch fallback of readSite must refuse internal hosts.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/web-research-core", () => ({
  readCompanySite: vi.fn(async () => {
    throw new Error("firecrawl down");
  }),
}));

import { readSite } from "@/lib/setup-extract.server";

afterEach(() => vi.restoreAllMocks());

describe("readSite fallback (O-004)", () => {
  it.each([
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1/",
    "http://[::1]/",
    "http://2130706433/",
  ])("refuses %s and never fetches it", async (url) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(readSite(url)).rejects.toThrow("La web no es válida");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  function dnsAnswer(ip: string) {
    return new Response(JSON.stringify({ Answer: [{ type: 1, data: ip }] }), {
      headers: { "content-type": "application/dns-json" },
    });
  }

  it("refuses a public name that resolves to an internal address", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.startsWith("https://cloudflare-dns.com/")) return dnsAnswer("10.0.0.7");
      return new Response("<p>secret</p>");
    });
    await expect(readSite("https://rebind.example.com/")).rejects.toThrow("La web no es válida");
    const siteCalls = fetchSpy.mock.calls.filter(
      ([u]) => !String(u).startsWith("https://cloudflare-dns.com/"),
    );
    expect(siteCalls).toHaveLength(0);
  });

  it("does not follow a public site's redirect to the metadata address", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.startsWith("https://cloudflare-dns.com/")) return dnsAnswer("93.184.215.14");
      if (u.startsWith("http://169.254.169.254")) return new Response("<p>credentials</p>");
      return new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data/" },
      });
    });
    await expect(readSite("https://public.example.com/")).rejects.toThrow();
    const urls = fetchSpy.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.startsWith("http://169.254.169.254"))).toBe(false);
    for (const [u, init] of fetchSpy.mock.calls)
      if (!String(u).startsWith("https://cloudflare-dns.com/"))
        expect(init).toMatchObject({ redirect: "manual" });
  });

  it("still reads a public site", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.startsWith("https://cloudflare-dns.com/")) return dnsAnswer("93.184.215.14");
      return new Response("<html><body><h1>Hola empresa</h1></body></html>");
    });
    await expect(readSite("public.example.com")).resolves.toContain("Hola empresa");
  });
});
