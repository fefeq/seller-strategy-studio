// «De Cero a Acción en 15 Minutos»: pure rules of the fast onboarding path. No network, no AI, no writes:
// 1) natural entry (company URL + goal in plain words), 2) a 1×1 interview of at most 3 short questions that skips
// whatever the goal already says, 3) actionable output (3 labelled hypotheses, one uncomfortable diagnosis and the
// first 3 Tier 1 accounts with a draft that never leaves without the person's permission).

export const MAX_QUESTIONS = 3;
/** Assumed meeting rate used in the diagnosis; always shown as an assumption, never as a fact. */
export const ASSUMED_MEETING_RATE = 0.1;
export const SHIELD = "Nada sale sin tu permiso";

export type Outcome = "demos" | "reuniones" | "pilotos" | "clientes" | "leads";
export type QuestionKey = "buyer" | "industry" | "region";
export type Label = "HECHO" | "INFERENCIA" | "SUPUESTO";

export type FastEntry = { url: string; goal: string };

export type ParsedGoal = {
  quantity: number | null;
  outcome: Outcome | null;
  buyer: string | null;
  industry: string | null;
  region: string | null;
};

export type Answers = Partial<Record<QuestionKey, string>>;

export type Brief = {
  host: string;
  goal: string;
  quantity: number | null;
  outcome: Outcome | null;
  buyer: string | null;
  industry: string | null;
  region: string | null;
};

export type Question = { key: QuestionKey; prompt: string; options: string[] };

export type AccountInput = {
  name: string;
  domain: string | null;
  industry: string | null;
  country: string | null;
  tier: string | null;
  abm_tier: string | null;
  is_target: boolean | null;
};

export type Hypothesis = { label: Label; text: string };
export type Draft = {
  account: string;
  domain: string | null;
  subject: string;
  body: string;
  status: "borrador";
  /** Literal false: a draft is never sent by this flow. */
  sendsAutomatically: false;
};
export type FastOutput = {
  hypotheses: Hypothesis[];
  diagnosis: string;
  drafts: Draft[];
  shield: typeof SHIELD;
  tier1Count: number;
};

// ---------------------------------------------------------------------------------------------------------------
// Step 1 — natural entry
// ---------------------------------------------------------------------------------------------------------------

/** Accepts «acme.com» or «https://acme.com/x»; only public-looking http(s) hosts. */
export function normalizeUrl(raw: string): { ok: true; host: string; url: string } | { ok: false } {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return { ok: false };
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false };
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return { ok: false };
    if (/^\d+(\.\d+){3}$/.test(host) || host.endsWith(".local")) return { ok: false };
    return { ok: true, host, url: `https://${host}` };
  } catch {
    return { ok: false };
  }
}

const OUTCOMES: [RegExp, Outcome][] = [
  [/\bdemos?\b/i, "demos"],
  [/\breuniones?\b/i, "reuniones"],
  [/\bpilotos?\b/i, "pilotos"],
  [/\bclientes?\b/i, "clientes"],
  [/\bleads?\b/i, "leads"],
];

const clean = (s: string | undefined | null): string | null => {
  const v = (s ?? "")
    .replace(/\s+/g, " ")
    .replace(/[.,;]+$/, "")
    .trim();
  return v ? v.slice(0, 80) : null;
};

/** Reads «conseguir 10 demos con CTOs de fintech en España» into what it already says. */
export function parseGoal(goal: string): ParsedGoal {
  const g = goal.trim();
  const q = g.match(/\b(\d{1,4})\b/);
  const outcome = OUTCOMES.find(([re]) => re.test(g))?.[1] ?? null;
  let rest = g.match(/\bcon\s+(.+)$/i)?.[1] ?? "";
  let region: string | null = null;
  const reg = rest.match(/^(.*?)\s+en\s+([A-ZÁÉÍÓÚÑ][^,.]*)$/);
  if (reg) {
    rest = reg[1] ?? "";
    region = clean(reg[2]);
  }
  const [role, ...ind] = rest.split(/\s+de\s+/i);
  return {
    quantity: q ? Number(q[1]) : null,
    outcome,
    buyer: clean(role),
    industry: clean(ind.join(" de ")),
    region,
  };
}

export function validateEntry(e: FastEntry): string[] {
  const errors: string[] = [];
  if (!normalizeUrl(e.url).ok)
    errors.push("Escribe la web de tu empresa, por ejemplo tuempresa.com.");
  if (e.goal.trim().length < 12)
    errors.push(
      "Cuéntame tu meta con tus palabras, por ejemplo «conseguir 10 demos con CTOs de fintech en España».",
    );
  return errors;
}

// ---------------------------------------------------------------------------------------------------------------
// Step 2 — 1×1 interview
// ---------------------------------------------------------------------------------------------------------------

const QUESTIONS: Record<QuestionKey, Question> = {
  buyer: {
    key: "buyer",
    prompt: "¿A quién quieres llegar primero?",
    options: ["CTOs", "Directores comerciales", "Responsables de operaciones"],
  },
  industry: {
    key: "industry",
    prompt: "¿En qué sector están?",
    options: ["Fintech", "SaaS", "Salud", "Logística"],
  },
  region: {
    key: "region",
    prompt: "¿En qué país o región?",
    options: ["España", "México", "Latinoamérica"],
  },
};
const ORDER: QuestionKey[] = ["buyer", "industry", "region"];

export const cleanAnswer = (s: string): string | null => clean(s);

export function buildBrief(entry: FastEntry, answers: Answers): Brief {
  const p = parseGoal(entry.goal);
  const n = normalizeUrl(entry.url);
  return {
    host: n.ok ? n.host : entry.url.trim(),
    goal: entry.goal.trim(),
    quantity: p.quantity,
    outcome: p.outcome,
    buyer: p.buyer ?? clean(answers.buyer),
    industry: p.industry ?? clean(answers.industry),
    region: p.region ?? clean(answers.region),
  };
}

/** The next unanswered question, or null when the Brief is ready to approve. Never more than MAX_QUESTIONS. */
export function nextQuestion(entry: FastEntry, answers: Answers): Question | null {
  const parsed = parseGoal(entry.goal);
  const asked = ORDER.filter((k) => !parsed[k]).slice(0, MAX_QUESTIONS);
  const key = asked.find((k) => !clean(answers[k]));
  return key ? QUESTIONS[key] : null;
}

export function pendingQuestions(entry: FastEntry): number {
  return ORDER.filter((k) => !parseGoal(entry.goal)[k]).slice(0, MAX_QUESTIONS).length;
}

export const canApprove = (entry: FastEntry, answers: Answers): boolean =>
  validateEntry(entry).length === 0 && nextQuestion(entry, answers) === null;

// ---------------------------------------------------------------------------------------------------------------
// Step 3 — actionable output
// ---------------------------------------------------------------------------------------------------------------

/** First Tier 1 accounts: 1:1 ABM first, then tier A, then any target. Stable by name. */
export function pickTier1(accounts: AccountInput[], n = 3): AccountInput[] {
  const rank = (a: AccountInput) => (a.abm_tier ? 0 : a.tier === "A" ? 1 : a.is_target ? 2 : 3);
  return accounts
    .filter((a) => rank(a) < 3)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "es"))
    .slice(0, n);
}

export const accountsNeeded = (quantity: number): number =>
  Math.ceil(quantity / ASSUMED_MEETING_RATE);

const OUTCOME_TEXT: Record<Outcome, string> = {
  demos: "demos",
  reuniones: "reuniones",
  pilotos: "pilotos",
  clientes: "clientes",
  leads: "leads",
};

function audience(b: Brief): string {
  return [b.buyer ?? "tu comprador", b.industry && `de ${b.industry}`, b.region && `en ${b.region}`]
    .filter(Boolean)
    .join(" ");
}

export function buildDiagnosis(b: Brief, tier1Count: number): string {
  if (b.quantity == null)
    return "Tu meta no tiene un número: sin cifra no puedes saber si vas bien o mal. Ponle una cifra antes de contactar a nadie.";
  const need = accountsNeeded(b.quantity);
  const what = OUTCOME_TEXT[b.outcome ?? "reuniones"];
  const have =
    tier1Count === 0
      ? "Hoy no tienes cuentas Tier 1 priorizadas."
      : `Hoy tienes ${tier1Count} cuenta${tier1Count === 1 ? "" : "s"} Tier 1 priorizada${tier1Count === 1 ? "" : "s"}.`;
  return `Tu meta de ${b.quantity} ${what} no se alcanza con unas pocas cuentas: con una tasa asumida del ${Math.round(ASSUMED_MEETING_RATE * 100)} % necesitas contactar unas ${need} cuentas. ${have} El primer cuello de botella es la lista, no el mensaje.`;
}

export function buildHypotheses(b: Brief): Hypothesis[] {
  const what = OUTCOME_TEXT[b.outcome ?? "reuniones"];
  const goal = b.quantity != null ? `${b.quantity} ${what}` : what;
  return [
    {
      label: "HECHO",
      text: `Tu meta es conseguir ${goal} con ${audience(b)}. Lo dijiste tú; es el punto de partida.`,
    },
    {
      label: "INFERENCIA",
      text: `Con ${b.buyer ?? "ese comprador"}${b.industry ? ` de ${b.industry}` : ""} la decisión rara vez es de una sola persona: conviene llegar a un segundo contacto antes de pedir la ${b.outcome === "demos" ? "demo" : "reunión"}.`,
    },
    {
      label: "SUPUESTO",
      text: `Una de cada ${Math.round(1 / ASSUMED_MEETING_RATE)} cuentas contactadas aceptará ${b.outcome === "demos" ? "una demo" : "una reunión"}. Es un supuesto: se corrige con tus primeras respuestas reales.`,
    },
  ];
}

export function buildDraft(a: AccountInput, b: Brief): Draft {
  const who = b.buyer ?? "equipo";
  const ask = b.outcome === "demos" ? "una demo de 20 minutos" : "una llamada de 20 minutos";
  return {
    account: a.name,
    domain: a.domain,
    subject: `${a.name}: ${b.host}`,
    body: [
      `Hola, ${who} de ${a.name}:`,
      "",
      `Trabajamos en ${b.host} y creemos que lo que hacemos puede encajar con ${a.name}${a.industry ? ` (${a.industry})` : ""}.`,
      `¿Tienes 20 minutos esta semana o la próxima? Te propongo ${ask} y, si no te sirve, te lo digo en voz alta.`,
      "",
      "Un saludo",
    ].join("\n"),
    status: "borrador",
    sendsAutomatically: false,
  };
}

export function buildOutput(b: Brief, accounts: AccountInput[]): FastOutput {
  const tier1 = pickTier1(accounts);
  return {
    hypotheses: buildHypotheses(b),
    diagnosis: buildDiagnosis(b, tier1.length),
    drafts: tier1.map((a) => buildDraft(a, b)),
    shield: SHIELD,
    tier1Count: tier1.length,
  };
}
