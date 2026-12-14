import { confirmSpend } from "@/lib/confirm-spend";
import { NativeSelect } from "@/components/native-select";
// Apify on the screens: open job offers of an account and battlecards written from competitors' G2 reviews.
import { useState } from "react";
import { BackgroundButton } from "@/components/background";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AiText } from "@/components/ai-text";
import { errorText } from "@/lib/errors";
import { ageText } from "@/lib/web-research";
import { accountJobs, battlecardFromReviews, stakeholderRole } from "@/lib/apify.functions";
import { useLinkedinLegalPause } from "@/hooks/use-linkedin-legal";
import { LINKEDIN_PAUSE_TEXT } from "@/lib/linkedin-legal";

type Jobs = Awaited<ReturnType<typeof accountJobs>>;
type Role = Awaited<ReturnType<typeof stakeholderRole>>;

/** A+: checks on LinkedIn whether the person changed role or company. Spends Apify after confirmation; never writes by itself. */
export function RoleCheck({
  stakeholderId,
  hasLinkedin,
  onUseTitle,
}: {
  stakeholderId: string;
  hasLinkedin: boolean;
  onUseTitle: (title: string) => void;
}) {
  const run = useServerFn(stakeholderRole);
  const { paused } = useLinkedinLegalPause();
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<Role | null>(null);
  async function go() {
    setBusy(true);
    try {
      if (!(await confirmSpend("linkedin_role_check", "Comprobar su cargo en LinkedIn", "Apify")))
        return;
      setR(await run({ data: { stakeholderId } }));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  if (paused)
    return (
      <p className="text-sm text-muted-foreground">
        Cargo en LinkedIn: en pausa. {LINKEDIN_PAUSE_TEXT}.
      </p>
    );
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow">Cargo en LinkedIn</p>
        <Button size="sm" variant="outline" onClick={go} disabled={busy || !hasLinkedin}>
          {busy ? "Comprobando…" : "Comprobar cargo"}
        </Button>
      </div>
      {!hasLinkedin && (
        <p className="text-sm text-muted-foreground">Añade su LinkedIn para comprobarlo.</p>
      )}
      {r && !r.change && (
        <p className="text-sm text-muted-foreground">
          LinkedIn no muestra un cargo actual: sin dato.
        </p>
      )}
      {r?.change && (
        <div className="space-y-2 text-sm">
          <p className={r.change.changed ? "font-medium" : "text-muted-foreground"}>
            {r.change.changed
              ? r.change.companyChanged
                ? `Ha cambiado de empresa: ahora ${r.change.now.title || "—"} en ${r.change.now.company}.`
                : `Ha cambiado de cargo: ahora ${r.change.now.title}.`
              : r.change.titleMissing
                ? `Cargo encontrado: ${r.change.now.title}${r.change.now.company ? ` en ${r.change.now.company}` : ""}.`
                : `Sin cambios: ${r.change.now.title}${r.change.now.company ? ` en ${r.change.now.company}` : ""}.`}
            {r.change.now.since ? ` Desde ${r.change.now.since}.` : ""}
          </p>
          {(r.change.changed || r.change.titleMissing) && r.change.now.title && (
            <Button size="sm" variant="outline" onClick={() => onUseTitle(r.change!.now.title)}>
              Usar el cargo nuevo (luego Guardar)
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** All open job offers of the account on LinkedIn (last 30 days), on request: each look spends Apify balance. */
export function AccountJobs({ accountId }: { accountId: string }) {
  const run = useServerFn(accountJobs);
  const { paused } = useLinkedinLegalPause();
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<Jobs | null>(null);
  async function go() {
    setBusy(true);
    try {
      if (
        !(await confirmSpend(
          "company_job_postings",
          "Ver las ofertas de empleo en LinkedIn",
          "Apify",
        ))
      )
        return;
      setR(await run({ data: { accountId } }));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">Ofertas de empleo en LinkedIn</p>
        {paused ? (
          <span className="rounded bg-warning/25 px-1.5 font-mono text-xs uppercase">En pausa</span>
        ) : (
          <Button size="sm" variant="outline" onClick={go} disabled={busy}>
            {busy ? "Buscando ofertas…" : r ? "Volver a buscar" : "Ver ofertas abiertas"}
          </Button>
        )}
      </div>
      {paused && <p className="text-sm text-muted-foreground">{LINKEDIN_PAUSE_TEXT}.</p>}
      {r &&
        (r.jobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin ofertas publicadas en LinkedIn en los últimos 30 días.
          </p>
        ) : (
          <>
            {r.hiring?.headline && <p className="text-sm font-medium">{r.hiring.headline}</p>}
            <ul className="divide-y border-t">
              {r.jobs.map((j) => (
                <li key={j.url} className="py-2.5 text-sm">
                  <a
                    href={j.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline"
                  >
                    {j.title}
                  </a>
                  <span className="ml-2 font-mono text-xs text-muted-foreground">
                    {[j.location, j.level, j.date ? ageText(j.date) : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ))}
    </div>
  );
}

type Answer = Awaited<ReturnType<typeof battlecardFromReviews>>;
type Card = Exclude<Answer, { options: unknown }>;

/** Hub › Objeciones: reads a competitor's recent G2 reviews and drafts a battlecard to review and save. */
export function BattlecardFromReviews({ onSaved }: { onSaved: (docId: string) => void }) {
  const run = useServerFn(battlecardFromReviews);
  const [open, setOpen] = useState(false);
  const [competitor, setCompetitor] = useState("");
  const [max, setMax] = useState(20);
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [options, setOptions] = useState<{ name: string; url: string }[]>([]);
  async function go(target = competitor.trim()) {
    setBusy(true);
    setCard(null);
    setOptions([]);
    try {
      if (
        !(await confirmSpend(
          "create_battlecard_from_reviews",
          "Leer reseñas de G2 y redactar la battlecard",
          "Apify",
        ))
      )
        return;
      const answer = await run({ data: { competitor: target, max } });
      if ("options" in answer) setOptions(answer.options);
      else setCard(answer);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!card) return;
    const { data, error } = await supabase
      .from("knowledge_docs")
      .insert({ section: "objections", title: card.title, body: card.markdown, scope: "team" })
      .select("id")
      .single();
    if (error) return toast.error(errorText(error));
    toast.success(`«${card.title}» guardada en Objeciones y battlecards.`);
    setOpen(false);
    setCard(null);
    setCompetitor("");
    onSaved(data.id);
  }
  return (
    <>
      <Button size="sm" variant="outline" className="w-full" onClick={() => setOpen(true)}>
        Battlecard desde reseñas de G2
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (!busy) setOpen(o);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader className="text-left">
            <DialogTitle>Battlecard desde reseñas de G2</DialogTitle>
            <DialogDescription>
              Nokko lee las reseñas más recientes del competidor en G2 y redacta la battlecard con
              citas y enlaces, usando tu posicionamiento. Revísala antes de guardarla.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (competitor.trim().length >= 2) void go();
            }}
          >
            <Input
              className="min-w-0 flex-1"
              placeholder="Competidor (p. ej. Pipedrive) o su enlace de G2"
              value={competitor}
              onChange={(e) => setCompetitor(e.target.value)}
            />
            <NativeSelect
              aria-label="Reseñas a leer"
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
            >
              {[10, 20, 40].map((n) => (
                <option key={n} value={n}>
                  {n} reseñas
                </option>
              ))}
            </NativeSelect>
            <Button type="submit" disabled={busy || competitor.trim().length < 2}>
              {busy ? "Leyendo reseñas…" : "Leer y redactar"}
            </Button>
            <BackgroundButton
              disabled={busy || competitor.trim().length < 2}
              label="En segundo plano (se guarda sola)"
              job={() => ({
                kind: "battlecard",
                input: { competitor: competitor.trim(), max },
                label: `Battlecard de ${competitor.trim()}`,
              })}
              onStarted={() => {
                setOpen(false);
                setCompetitor("");
              }}
            />
          </form>
          <p className="text-xs text-muted-foreground">
            Gasta saldo de Apify: unos 0,06 $ por cada 10 reseñas. Tarda menos de un minuto.
          </p>
          {options.length > 0 && (
            <div className="space-y-2 border-t pt-4">
              <p className="text-sm">
                No encontramos ese producto en G2 con ese nombre. Elige el correcto o pega su URL.
              </p>
              <div className="flex flex-wrap gap-2">
                {options.map((o) => (
                  <Button key={o.url} variant="outline" disabled={busy} onClick={() => go(o.url)}>
                    Elegir {o.name}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {card && (
            <div className="space-y-3 border-t pt-4">
              <p className="eyebrow">
                {card.product.name} · {card.count} reseñas
                {card.average !== null ? ` · ${card.average.toLocaleString("es-ES")}/5` : ""}
              </p>
              <AiText>{card.markdown}</AiText>
              <div className="flex flex-wrap gap-2">
                <Button onClick={save}>Guardar en Objeciones y battlecards</Button>
                <Button variant="ghost" onClick={() => setCard(null)}>
                  Descartar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
