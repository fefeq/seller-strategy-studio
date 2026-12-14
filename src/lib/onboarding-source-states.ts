// The state of each source of a reading, for the progress screen and the review header (specs/onboarding-v2 CA1, E1,
// E6; pure, tested). Documents come from source_status; the web and the pasted text from the notes of the job.
import type { Finding } from "@/lib/onboarding";
import type { SourceStatus } from "@/lib/onboarding-source-refs";

export type SourceState = { name: string; state: "reading" | "read" | "failed" };

export const SOURCE_STATE_LABEL: Record<SourceState["state"], string> = {
  reading: "leyendo",
  read: "leída",
  failed: "no pude leerla",
};

/** The three core answers travel with the reading but are not one of the person's sources. */
const ANSWERS = "Tus respuestas";

export function sourceStates(
  sources: string[],
  findings: Pick<Finding, "text">[],
  statuses: SourceStatus[],
  done: boolean,
): SourceState[] {
  const noted = (start: string) => findings.some((f) => f.text.startsWith(start));
  return sources
    .filter((name) => name !== ANSWERS)
    .map((name) => {
      const doc = statuses.find((s) => s.name === name);
      const web = /^Web\s*·/i.test(name);
      if (doc?.state === "unread" || (web && noted("Sin acceso a la web")))
        return { name, state: "failed" as const };
      const read =
        done ||
        !!doc ||
        (web && noted("Leída tu web")) ||
        (name === "Texto pegado" && noted("Leído"));
      return { name, state: read ? ("read" as const) : ("reading" as const) };
    });
}

/** «Leí 3 de 4 fuentes. No pude leer precios.pdf.» */
export function sourcesLine(states: SourceState[]): string | null {
  if (!states.length) return null;
  const failed = states.filter((s) => s.state === "failed").map((s) => s.name);
  const head = `Leí ${states.length - failed.length} de ${states.length} ${states.length === 1 ? "fuente" : "fuentes"}.`;
  return failed.length ? `${head} No pude leer ${failed.join(", ")}.` : head;
}

/** The web of the company as a source row shows it: the domain (and path), without the protocol or a last slash. */
export function webLabel(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "");
}
