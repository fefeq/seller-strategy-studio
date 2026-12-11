// specs/uat-fede-1 F-011 (pure, tested): what «Completar con IA» starts from when the company already gave its web and
// sources in the Puesta en marcha. The web goes to its field; the text of each source read well (kept in Conocimiento
// by the reading, onboarding-knowledge.ts) goes to the text box, without the web twice. Nothing is read again here.
import { KNOWLEDGE_TITLE } from "@/lib/onboarding-knowledge";

export type CompletarPrefill = { url: string; read: string[]; text: string };

const PREFIX = `${KNOWLEDGE_TITLE} · `;
const WEB = "Web · ";

export function completarPrefill(
  i: {
    website: string | null | undefined;
    sessionSources: unknown;
    knowledge: { title: string | null; body: string | null }[] | null | undefined;
  },
  limit: number,
): CompletarPrefill {
  const fromSession = Array.isArray(i.sessionSources)
    ? i.sessionSources.find((s): s is string => typeof s === "string" && s.startsWith(WEB))
    : undefined;
  const url = (i.website ?? "").trim() || (fromSession?.slice(WEB.length).trim() ?? "");
  const read: string[] = [];
  const parts: string[] = [];
  for (const k of i.knowledge ?? []) {
    if (!k.title?.startsWith(PREFIX) || !k.body?.trim()) continue;
    const name = k.title.slice(PREFIX.length);
    // The web already has its field: pasting its text too would read it twice.
    if (url && name.startsWith(WEB)) continue;
    const body = k.body.replace(/^Origen: [^\n]*\n+/, "").trim();
    if (!body) continue;
    read.push(name);
    parts.push(`--- ${name} ---\n${body}`);
  }
  return { url, read, text: parts.join("\n\n").slice(0, limit) };
}
