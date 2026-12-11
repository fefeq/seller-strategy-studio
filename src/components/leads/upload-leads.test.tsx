// P-016 (specs/tanda-hallazgos): uploading leads is one click from the Leads header and from its empty state, and it
// lands on the CSV upload of the existing Entrada de leads screen.
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, children }: { to: string; hash?: string; children: ReactNode }) => (
    <a href={`${to}${hash ? `#${hash}` : ""}`}>{children}</a>
  ),
}));

import { UPLOAD_LEADS_ANCHOR, UploadLeadsButton } from "@/components/leads/upload-leads";

describe("Subir leads (P-016)", () => {
  it("links to the CSV upload of Entrada de leads", () => {
    render(<UploadLeadsButton />);
    const link = screen.getByRole("link", { name: /subir csv/i });
    expect(link.getAttribute("href")).toBe(`/leads/entrada#${UPLOAD_LEADS_ANCHOR}`);
  });

  it("the CSV section of Entrada de leads carries the anchor", () => {
    const entrada = readFileSync("src/routes/_authenticated/leads.entrada.tsx", "utf8");
    expect(entrada).toContain("id={UPLOAD_LEADS_ANCHOR}");
  });

  it("Leads shows it in the header and in the empty state", () => {
    const leads = readFileSync("src/routes/_authenticated/leads.index.tsx", "utf8");
    expect(leads.match(/<UploadLeadsButton\b/g)?.length).toBe(2);
    const empty = leads.slice(leads.indexOf("data.leads.length === 0"));
    expect(empty.slice(0, empty.indexOf("</Empty>"))).toContain("<UploadLeadsButton");
  });
});
