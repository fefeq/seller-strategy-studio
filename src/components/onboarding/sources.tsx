import { useRef, useState, type ReactNode } from "react";
import { useMe } from "@/hooks/use-me";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DriveRefButton } from "@/components/drive";
import { Globe, type LucideIcon } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { StateDot } from "@/components/state-dot";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { startBackgroundJob } from "@/lib/background.functions";
import { readingCost, type Depth } from "@/lib/onboarding";
import { providerCost } from "@/lib/money";
import { errorText } from "@/lib/errors";
import { FieldActions } from "@/components/field-actions";
import { MAX_SOURCES, MAX_UPLOAD_MB, sourcesLimitText } from "@/lib/onboarding-files-limit";
import {
  mergeRefs,
  perSourceFloor,
  storagePath,
  uploadProblem,
  type SourceRef,
} from "@/lib/onboarding-source-refs";

const TEXT_LIMIT = 40_000;
type Item = SourceRef & { state: "uploading" | "ready" | "error"; removing?: boolean };

/** «Dale tus fuentes»: web, documents, pasted text, Drive and a way into the CRM import. Reading runs in the background. */
export function SourcesStep({
  depth,
  notes = "",
  hint,
  onStarted,
  onSkip,
  layout = (main, aside) => (
    <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
      {main}
      {aside}
    </div>
  ),
}: {
  depth: Depth;
  /** The three core answers as notes for the reading (onboarding-v3 D2); empty when not answered. */
  notes?: string;
  /** One line that changes with the declared maturity (D3). */
  hint?: string;
  onStarted: (jobId: string, sources: string[]) => void;
  onSkip?: () => void;
  /** specs/ui-amigable capa 5 V2: the page places the form and the aside (the frame starts the aside at its piece). */
  layout?: (main: ReactNode, aside: ReactNode) => ReactNode;
}) {
  const start = useServerFn(startBackgroundJob);
  const { data: me } = useMe();
  const [url, setUrl] = useState(me?.currentOrg?.website ?? "");
  const [text, setText] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const currentItems = useRef<Item[]>([]);
  const pendingUploads = useRef(new Map<string, Promise<void>>());
  const filePicker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  function updateItems(change: (xs: Item[]) => Item[]) {
    currentItems.current = change(currentItems.current);
    setItems(currentItems.current);
  }

  function add(list: Item[]) {
    const previous = currentItems.current;
    const active = previous.filter((x) => x.state !== "error");
    const r = mergeRefs(active, list);
    updateItems(() => [...previous.filter((x) => x.state === "error"), ...(r.sources as Item[])]);
    return { dropped: r.dropped, duplicated: r.duplicated };
  }
  const notify = (r: { dropped: string[]; duplicated: string[] }) => {
    if (r.dropped.length)
      toast.error(
        `${sourcesLimitText()} Se quedan fuera: ${r.dropped.join(", ")}. Quita alguno de la lista si quieres añadirlos.`,
      );
    if (r.duplicated.length) toast.info(`Ya estaba en la lista: ${r.duplicated.join(", ")}.`);
  };

  async function onFiles(list: FileList | null) {
    const orgId = me?.currentOrg?.org_id;
    const userId = me?.user.id;
    if (!orgId || !userId) return;
    const ok: { f: File; item: Item }[] = [];
    // Each upload gets a new path, so the same file chosen again is recognised by name (already listed or twice in one selection).
    const seen = new Set(
      currentItems.current
        .filter((x) => x.kind === "storage" && x.state !== "error")
        .map((x) => x.name),
    );
    const again: string[] = [];
    for (const f of Array.from(list ?? [])) {
      const bad = uploadProblem(f);
      if (bad) toast.error(bad);
      else if (seen.has(f.name)) again.push(f.name);
      else if (seen.add(f.name))
        ok.push({
          f,
          item: {
            kind: "storage",
            ref: storagePath(orgId, userId, crypto.randomUUID(), f.name),
            name: f.name,
            state: "uploading",
          },
        });
    }
    const r = add(ok.map((x) => x.item));
    notify({ dropped: r.dropped, duplicated: [...again, ...r.duplicated] });
    const skip = new Set(r.dropped);
    await Promise.all(
      ok
        .filter((x) => !skip.has(x.item.name))
        .map(async ({ f, item }) => {
          const task = (async () => {
            try {
              const mime = /\.pdf$/i.test(f.name)
                ? "application/pdf"
                : /\.md$/i.test(f.name)
                  ? "text/markdown"
                  : /\.csv$/i.test(f.name)
                    ? "text/csv"
                    : "text/plain";
              const { error } = await supabase.storage
                .from("onboarding-sources")
                .upload(item.ref, f, { contentType: mime });
              if (error) throw error;
              updateItems((xs) =>
                xs.map((x) => (x.ref === item.ref ? { ...x, state: "ready" } : x)),
              );
            } catch (error) {
              toast.error(`${f.name}: ${errorText(error)}`);
              updateItems((xs) =>
                xs.map((x) => (x.ref === item.ref ? { ...x, state: "error" } : x)),
              );
            }
          })();
          pendingUploads.current.set(item.ref, task);
          await task;
          pendingUploads.current.delete(item.ref);
        }),
    );
  }

  async function remove(it: Item) {
    updateItems((xs) => xs.map((x) => (x.ref === it.ref ? { ...x, removing: true } : x)));
    try {
      await pendingUploads.current.get(it.ref);
      const latest = currentItems.current.find((x) => x.ref === it.ref);
      if (latest?.kind === "storage" && latest.state !== "error") {
        const { error } = await supabase.storage.from("onboarding-sources").remove([it.ref]);
        if (error) throw error;
      }
      updateItems((xs) => xs.filter((x) => x.ref !== it.ref));
    } catch (error) {
      toast.error(errorText(error));
      updateItems((xs) => xs.map((x) => (x.ref === it.ref ? { ...x, removing: false } : x)));
    }
  }

  const uploading = items.some((x) => x.state === "uploading" || x.removing);
  const count = items.filter((x) => x.state !== "error").length;
  const ready = items.filter((x) => x.state === "ready");
  const fileNames = items
    .filter((x) => x.kind === "storage" && x.state !== "error")
    .map((x) => x.name)
    .join(", ");

  async function go() {
    setBusy(true);
    try {
      const sources = [
        url && `Web · ${url}`,
        ...ready.map((x) => x.name),
        text.trim() ? "Texto pegado" : "",
        notes ? "Tus respuestas" : "",
      ].filter(Boolean) as string[];
      const refs = ready.map(({ kind, ref, name }) => ({ kind, ref, name }));
      const input = {
        depth,
        url,
        text: [notes, text].filter((t) => t.trim()).join("\n\n"),
        pasted: text,
        sources: refs,
      };
      const r = await start({ data: { kind: "onboarding_read", input } });
      onStarted(r.jobId, sources);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  // A source that has not been read yet is simply taken off the list.
  const quit = (fn: () => void, removing = false) => (
    <FieldActions
      kind="onboarding_source"
      roles={me?.roles ?? []}
      labels={{ delete: "Quitar" }}
      handlers={{ delete: fn }}
      busy={removing}
    />
  );
  const cost = readingCost(depth, !!url.trim());
  const empty = !url.trim() && !text.trim() && !ready.length && !notes;
  return layout(
    <div className="space-y-6">
      {hint && <p className="text-sm text-ink-mid">{hint}</p>}
      <div>
        <label htmlFor="ob-url" className="text-xs font-medium text-ink-mid">
          Web, blog o LinkedIn de la empresa
        </label>
        <Input
          id="ob-url"
          className="mt-2"
          placeholder="https://tuempresa.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="ob-files" className="text-xs font-medium text-ink-mid">
          Documentos: business plan, P&L, decks, battlecards, ICP
        </label>
        <p id="ob-files-help" className="mt-1 text-xs text-ink-mid">
          Hasta {MAX_SOURCES} entre archivos (PDF, TXT, MD o CSV, máx. {MAX_UPLOAD_MB} MB) y Drive.
        </p>
        {/* Own control in Spanish (D19): the browser draws its file field in the language of the system. */}
        <input
          ref={filePicker}
          id="ob-files"
          className="hidden"
          tabIndex={-1}
          type="file"
          multiple
          accept=".pdf,.txt,.md,.csv"
          onChange={(e) => {
            const el = e.target;
            void onFiles(el.files).finally(() => {
              el.value = "";
            });
          }}
        />
        <div className="mt-2 flex flex-col gap-2 md:flex-row">
          <Button
            type="button"
            variant="outline"
            className="max-md:w-full"
            aria-describedby="ob-files-help"
            onClick={() => filePicker.current?.click()}
          >
            Elegir archivos
          </Button>
          <DriveRefButton
            className="max-md:w-full"
            onPick={(f) =>
              notify(add([{ kind: "drive", ref: f.id, name: `${f.name} (Drive)`, state: "ready" }]))
            }
          />
        </div>
        <p
          data-testid="ob-files-names"
          aria-live="polite"
          className="mt-2 text-xs text-ink-mid [overflow-wrap:anywhere]"
        >
          {fileNames || "Ningún archivo elegido"}
        </p>
      </div>
      <div>
        <label htmlFor="ob-text" className="text-xs font-medium text-ink-mid">
          O pega lo que tengas
        </label>
        <Textarea
          id="ob-text"
          className="mt-2"
          rows={8}
          maxLength={TEXT_LIMIT}
          placeholder="Producto, clientes, competidores, precios, objetivos…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {/* NK-0165: the box stops at TEXT_LIMIT, so it says so instead of cutting a paste in silence. */}
        <p className="mt-1 text-xs text-ink-mid" aria-live="polite">
          {text.length.toLocaleString("es-ES")}/{TEXT_LIMIT.toLocaleString("es-ES")} caracteres
          {text.length >= TEXT_LIMIT
            ? ". Has llegado al máximo: si tu texto es más largo, súbelo como archivo."
            : ""}
        </p>
      </div>
      <p className="text-sm text-ink-mid">
        ¿Tienes un CRM? Importa tus cuentas y leads desde{" "}
        <Link to="/leads/entrada" className="underline underline-offset-2">
          Leads → Entrada
        </Link>{" "}
        (CSV, HubSpot o webhook) cuando termines.
      </p>
    </div>,
    <div className="border-t-2 border-hairline-firm pt-4">
      <p className="text-xs font-medium">Tus fuentes</p>
      {/* Every row has the same three columns: name, state and action, so «pendiente» and «Quitar» line up. */}
      <ul aria-label="Fuentes añadidas" className="mt-2 space-y-1 text-sm">
        {url.trim() && (
          <SourceRow
            icon={Globe}
            name={url
              .trim()
              .replace(/^https?:\/\//i, "")
              .replace(/\/$/, "")}
            state="pendiente"
            action={quit(() => setUrl(""))}
          />
        )}
        {items.map((it) => (
          <SourceRow
            key={it.ref}
            name={it.name}
            state={
              it.state === "uploading"
                ? "subiendo…"
                : it.state === "error"
                  ? "error al subir"
                  : "lista"
            }
            action={quit(() => {
              void remove(it);
            }, !!it.removing)}
          >
            {it.state === "uploading" && (
              <div
                role="progressbar"
                aria-label={`Subiendo ${it.name}`}
                className="col-span-2 h-1.5 overflow-hidden rounded-sm bg-paper-sunk"
              >
                <div className="h-full w-1/2 bg-primary motion-safe:animate-pulse" />
              </div>
            )}
          </SourceRow>
        ))}
        {text.trim() && (
          <SourceRow name="Texto pegado" state="pendiente" action={quit(() => setText(""))} />
        )}
        {notes && <SourceRow name="Tus respuestas" state="pendiente" />}
        {empty && <li className="text-ink-faint">Aún nada. Con la web basta para empezar.</li>}
      </ul>
      {items.length > 0 && (
        <p className="mt-2 text-xs text-ink-mid">
          {count}/{MAX_SOURCES} documentos. Si son largos, de cada uno se leerán al menos{" "}
          {perSourceFloor(ready.length || 1).toLocaleString("es-ES")} caracteres; al terminar te
          digo cuáles se leyeron enteros.
        </p>
      )}
      <p className="mt-4 text-sm">
        <span className="font-medium text-ink-mid">Costo aproximado</span>:{" "}
        {cost > 0 ? `${providerCost(cost)} en fuentes de pago` : "sin costo en fuentes de pago"}
        {depth === "deep" ? ", más el debate de los C-Levels" : ""}.
      </p>
      <Button className="mt-4 w-full" disabled={empty || busy || uploading} onClick={go}>
        {busy ? "Lanzando…" : uploading ? "Subiendo documentos…" : "Que Nokko lo lea"}
      </Button>
      <p className="mt-2 text-xs text-ink-mid">
        Corre en segundo plano: puedes salir y te aviso al terminar.
      </p>
      {onSkip && (
        <div className="mt-6 border-t border-hairline pt-4">
          <Button variant="outline" className="w-full" disabled={busy} onClick={onSkip}>
            Seguir sin lectura
          </Button>
          <p className="mt-2 text-xs text-ink-mid">
            Con tus tres respuestas te propongo un ICP para aprobar; segmentos, mensajes y objetivos
            los completas después en Estrategia.
          </p>
        </div>
      )}
    </div>,
  );
}

const STATE_DOT: Record<string, string> = {
  pendiente: "bg-ink-faint",
  "subiendo…": "bg-accent-brand",
  lista: "bg-state-ok",
  "error al subir": "bg-state-alarm",
};

/**
 * One row of «Tus fuentes»: the name across the whole aside, and under it its state with the action at the right edge of
 * every row (D19, V9). The aside is 188 px wide at 1440: beside the action the name had no room.
 */
function SourceRow({
  icon,
  name,
  state,
  action,
  children,
}: {
  icon?: LucideIcon;
  name: string;
  state: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-1">
      <div className="contents">
        {/* One line each: a long name is cut, the whole one stays in the title. */}
        <p className="col-span-2 min-w-0 truncate" title={name}>
          {icon ? (
            <IconText icon={icon} className="max-w-full [&>span]:truncate">
              {name}
            </IconText>
          ) : (
            name
          )}
        </p>
        <p
          className={`flex items-center gap-1.5 text-xs ${state === "error al subir" ? "text-destructive" : "text-ink-faint"}`}
        >
          <StateDot className={STATE_DOT[state] ?? "bg-ink-faint"} />
          {state}
        </p>
      </div>
      <div className="flex justify-end">{action}</div>
      {children}
    </li>
  );
}
