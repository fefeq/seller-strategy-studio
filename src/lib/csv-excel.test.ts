// @vitest-environment node
// specs/arreglos-auditoria · P-015: a CSV saved by Excel in Spanish (`;` or tab, Windows-1252) is read.
import { describe, expect, it } from "vitest";
import { parseCsv, readCsvText } from "@/lib/dedupe";

const latin1 = (s: string) =>
  new Blob([Uint8Array.from([...s].map((c) => c.charCodeAt(0)))], { type: "text/csv" });

describe("P-015: Excel CSV", () => {
  it("reads `;` files, keeping the commas inside values", () => {
    expect(parseCsv('Empresa;Importe;Nota\nAcme;1.200,50;"a; b"')).toEqual([
      { empresa: "Acme", importe: "1.200,50", nota: "a; b" },
    ]);
  });
  it("reads tab files", () => {
    expect(parseCsv("empresa\temail\nAcme\tana@acme.test")).toEqual([
      { empresa: "Acme", email: "ana@acme.test" },
    ]);
  });
  it("still reads comma files with `;` inside a quoted header", () => {
    expect(parseCsv('empresa,"nota; extra; más"\nAcme,x')).toEqual([
      { empresa: "Acme", "nota; extra; más": "x" },
    ]);
  });
  it("falls back to Windows-1252 and keeps UTF-8 as it is", async () => {
    const text = "Compañía;País\nPeña;España";
    expect(parseCsv(await readCsvText(latin1(text)))).toEqual([
      { compañía: "Peña", país: "España" },
    ]);
    expect(await readCsvText(new Blob([`\uFEFF${text}`]))).toBe(text);
  });
});
