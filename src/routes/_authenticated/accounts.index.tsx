import { SelectBox, SelectionBar, useSelection } from "@/components/bulk-select";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AccountQuickActions } from "@/components/quick-actions";
import { CompanyLogo } from "@/components/company-logo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createAccount } from "@/lib/create-account";
import { useCurrency, useMe } from "@/hooks/use-me";
import { useTeam } from "@/hooks/use-team";
import { canApproveAssignment } from "@/lib/assignment";
import { Page, Empty, HealthDot, ScreenState } from "@/components/page";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMobileState } from "@/hooks/use-mobile";
import { useScreenView, type ScreenView } from "@/hooks/use-screen-view";
import { Button } from "@/components/ui/button";
import { IconText } from "@/components/icon-text";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorText } from "@/lib/errors";
import { accountsHeadline } from "@/lib/headlines";
import { byScore, latestOf, scoreAccount, type Score } from "@/lib/scoring";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountImport } from "@/components/account-import";
import { IcpCompaniesButton } from "@/components/orchestrator";
import { duplicateOf } from "@/lib/match";
import { cleanDomain } from "@/lib/leads";
import { useOnce } from "@/hooks/use-once";
import { EnrichTableButton } from "@/components/parallel";
import { FETCH_ALL_MAX } from "@/lib/fetch-all";
import { askConfirm } from "@/components/confirm-dialog";
import { foldText } from "@/lib/text-search";
import {
  ACCOUNT_FILTERS,
  accountFilterCounts,
  defaultAccountFilter,
  matchesAccountFilter,
  readAccountFilter,
  sortAccounts,
  type AccountFilter,
} from "@/lib/account-filters";
import { accountsQuery, accountsScoreContextQuery, settle } from "@/hooks/screen-queries";

export const Route = createFileRoute("/_authenticated/accounts/")({
  // specs/ui-amigable (plan técnico): optional and additive `?filtro=`; the pills write it and the card «Completa N
  // cuentas» of Inicio links here. No value = the default of the role; an unknown value is «Todas».
  validateSearch: (s: Record<string, unknown>): { filtro?: AccountFilter } =>
    s.filtro === undefined ? {} : { filtro: readAccountFilter(s.filtro) ?? "todas" },
  head: () => ({
    meta: [
      { title: "Cuentas — Nokko" },
      { name: "description", content: "Todas las cuentas con su plan y stakeholders." },
      { property: "og:title", content: "Cuentas — Nokko" },
      { property: "og:description", content: "Todas las cuentas con su plan y stakeholders." },
    ],
  }),
  loader: ({ context }) =>
    settle(
      context.queryClient.ensureQueryData(accountsQuery),
      context.queryClient.ensureQueryData(accountsScoreContextQuery),
    ),
  component: Accounts,
});

const ICP_LABEL = "Buscar empresas de tu ICP";
const PILL_LABEL: Record<AccountFilter, string> = {
  todas: "Todas",
  mias: "Mías",
  atencion: "Necesitan atención",
  "sin-completar": "Sin completar",
};
/** The quiet line of a pill with nothing in it (P3: a filter never gets an illustration). */
const EMPTY_FILTER: Record<AccountFilter, string> = {
  todas: "No hay cuentas.",
  mias: "No tienes cuentas a tu nombre. Elige «Todas» para ver las de la empresa.",
  atencion: "Ninguna cuenta necesita atención ahora.",
  "sin-completar": "Todas las cuentas tienen sector, tamaño y país.",
};

type AccountRow = { deals?: { amount: number | null; stage: string }[] | null };
const openPipeline = (a: AccountRow) =>
  (a.deals ?? [])
    .filter((d) => d.stage !== "won" && d.stage !== "lost")
    .reduce((s, d) => s + Number(d.amount ?? 0), 0);
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** The pills while the list loads: their names, no counts (a «0» would be a figure nobody read yet) and not usable. */
function LoadingPills() {
  return (
    <>
      <Skeleton className="mb-3 h-11 w-full max-w-xs rounded-full" />
      <ToggleGroup
        type="single"
        variant="outline"
        role="group"
        aria-label="Filtros (cargando)"
        disabled
        className="mb-4 flex-wrap justify-start"
      >
        {ACCOUNT_FILTERS.map((f) => (
          <ToggleGroupItem key={f} value={f}>
            {PILL_LABEL[f]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  );
}

function Accounts() {
  const { money: eur } = useCurrency();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const qc = useQueryClient();
  const { data: me, error: meError, errorUpdateCount: meFailures, refetch: refetchMe } = useMe();
  const { data: team = [] } = useTeam();
  const ownerName = (id: string | null) =>
    id ? (team.find((m) => m.user_id === id)?.name ?? "Ex-miembro") : null;
  const leader = canApproveAssignment(me?.roles ?? []);
  const [q, setQ] = useState("");
  const [byName, setByName] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [enrichOpen, setEnrichOpen] = useState(false);
  const [icpOpen, setIcpOpen] = useState(false);
  const accountsQ = useQuery(accountsQuery);
  const data = useMemo(() => accountsQ.data?.rows ?? [], [accountsQ.data]);
  const truncated = !!accountsQ.data?.truncated;
  const { data: ctx } = useQuery(accountsScoreContextQuery);
  const scores = useMemo(() => {
    const now = new Date();
    const today = now.toISOString();
    return new Map<string, Score>(
      data.map((a) => {
        const deals = a.deals ?? [];
        const lastActivityAt = latestOf(
          ...(a.account_touches ?? []).map((t) => t.occurred_at),
          ...(a.meetings ?? [])
            .map((m) => m.scheduled_at)
            .filter((d): d is string => !!d && d <= today),
          ...(a.calls ?? []).map((c) => c.occurred_at),
          ...deals.map((d) => d.updated_at),
        );
        return [
          a.id,
          scoreAccount(
            {
              ...a,
              lastActivityAt,
              openDeals: deals.filter((d) => d.stage !== "won" && d.stage !== "lost").length,
            },
            ctx?.icps ?? [],
            now,
            ctx?.segNames,
          ),
        ];
      }),
    );
  }, [data, ctx]);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const dup =
    name.trim() || domain.trim()
      ? duplicateOf(
          { name, domain },
          data.map((a) => ({ id: a.id, name: a.name, domain: a.domain })),
        )
      : null;
  const [domainError, setDomainError] = useState(false);
  const [create, creating] = useOnce(async () => {
    if (!name.trim()) return;
    const clean = cleanDomain(domain);
    if (domain.trim() && !clean) return setDomainError(true);
    if (
      dup?.kind === "same" &&
      !(await askConfirm(
        `Ya existe «${dup.item.name}»${dup.item.domain ? ` (${dup.item.domain})` : ""}`,
        { body: "¿Crear otra cuenta igualmente?", confirmLabel: "Crear igualmente" },
      ))
    )
      return;
    const { id, error } = await createAccount(supabase, qc, {
      name: name.trim(),
      domain: clean ?? "",
    });
    if (error) return void toast.error(errorText(error));
    navigate({ to: "/accounts/$id", params: { id } });
  });
  const userId = me?.user.id;
  const filter = search.filtro ?? defaultAccountFilter(me?.roles ?? [], data, userId);
  const counts = accountFilterCounts(data, userId);
  // Name or web, ignoring accents and case: «telefonica» finds «Telefónica» and «acme.com» finds Acme.
  const fq = foldText(q).trim();
  const searched = fq
    ? data.filter((a) => foldText(a.name).includes(fq) || foldText(a.domain).includes(fq))
    : data;
  const byScoreOf = byScore<(typeof data)[number]>((a) => scores.get(a.id)!);
  const list = sortAccounts(
    searched.filter((a) => matchesAccountFilter(a, filter, userId)),
    byName ? () => 0 : byScoreOf,
  );
  const mobileState = useMobileState();
  const mobile = mobileState === true;
  const [view, setView] = useScreenView("accounts", userId);
  // P19 (D8): below md always cards, with no batch selection; the stored choice comes back on a desktop. It waits for
  // the width to be known, so a phone never paints the table, not even for a frame (D17 R4).
  const table = view === "table" && mobileState === false;
  const pick = useSelection(table ? list.map((a) => a.id) : []);
  const unowned = data.filter((a) => !a.owner_id).length;
  // The illustrated empty (P3) is only for a company with no account at all; it then holds the one primary.
  const none = !!accountsQ.data && data.length === 0;
  const newButton = <Button onClick={() => setNewOpen(true)}>Nueva cuenta</Button>;
  return (
    <Page
      title="Tus cuentas"
      lede={
        truncated
          ? `Mostramos las primeras ${FETCH_ALL_MAX.toLocaleString("es-ES")} cuentas: los totales y los filtros solo cuentan esas.`
          : data.length
            ? accountsHeadline({
                total: data.length,
                atRisk: data.filter((a) => a.health === "red").length,
              })
            : undefined
      }
      actionsClassName="max-md:w-full"
      actions={
        <div className="flex w-full items-center justify-between gap-2 md:contents">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="ml-auto max-md:pr-0 md:ml-0">
                <IconText icon={ChevronDown} className="flex-row-reverse">
                  Más acciones
                </IconText>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {mobile && (
                <DropdownMenuItem className="min-h-11" onSelect={() => setIcpOpen(true)}>
                  {ICP_LABEL}
                </DropdownMenuItem>
              )}
              {leader && (
                <DropdownMenuItem asChild className="min-h-11 md:min-h-0">
                  <Link to="/accounts/assignment">
                    Reparto{unowned ? ` (${unowned} sin responsable)` : ""}
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="min-h-11 md:min-h-0"
                onSelect={() => setEnrichOpen(true)}
              >
                Completar cuentas
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-11 md:min-h-0"
                onSelect={() => setImportOpen(true)}
              >
                Importar CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {!mobile && <IcpCompaniesButton label={ICP_LABEL} className="max-md:hidden" />}
          {!none && (
            <Button className="order-first md:order-none" onClick={() => setNewOpen(true)}>
              Nueva cuenta
            </Button>
          )}
        </div>
      }
    >
      {mobile && <IcpCompaniesButton hideTrigger open={icpOpen} onOpenChange={setIcpOpen} />}
      <EnrichTableButton open={enrichOpen} onOpenChange={setEnrichOpen} />
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Importar cuentas desde CSV</DialogTitle>
          </DialogHeader>
          <AccountImport />
        </DialogContent>
      </Dialog>
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva cuenta</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <label className="block text-sm">
              Nombre
              <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block text-sm">
              Dominio
              <Input
                className="mt-1"
                placeholder="acme.com"
                value={domain}
                aria-invalid={domainError || undefined}
                onChange={(e) => {
                  setDomain(e.target.value);
                  setDomainError(false);
                }}
              />
            </label>
            {domainError && (
              <p role="alert" className="text-xs text-destructive">
                Ese dominio no se entiende. Escribe algo como acme.com o déjalo vacío.
              </p>
            )}
            {dup && (
              <p className="text-xs">
                Ya existe{" "}
                <Link
                  to="/accounts/$id"
                  params={{ id: dup.item.id }}
                  className="underline underline-offset-4"
                >
                  {dup.item.name}
                </Link>
                {dup.item.domain ? ` (${dup.item.domain})` : ""}: ábrela en vez de crear otra.
              </p>
            )}
            <Button type="submit" className="w-full" disabled={!name.trim() || creating}>
              {creating ? "Creando…" : "Crear"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {!accountsQ.data || !me ? (
        // Also waits for the person: the default pill depends on the role, so the list never jumps (D17 R2).
        <>
          {/* First load only: a failed read keeps its error on screen while «Reintentando…» (no pills over it). */}
          {!accountsQ.errorUpdateCount && !meFailures && <LoadingPills />}
          <ScreenState
            isPending={accountsQ.isPending || (!me && !meError)}
            error={accountsQ.error ?? (me ? null : meError)}
            refetch={() => Promise.all([accountsQ.refetch(), me ? null : refetchMe()])}
          >
            {null}
          </ScreenState>
        </>
      ) : none ? (
        <Empty illustration="cuentas" title="Aún no hay cuentas" action={newButton}>
          Crea la primera para empezar su plan de cuenta.
        </Empty>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-4">
            <Input
              placeholder="Buscar cuenta…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="max-w-xs"
            />
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={!byName} onCheckedChange={(v) => setByName(!v)} />
              Por puntuación
            </label>
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup
              type="single"
              variant="outline"
              role="radiogroup"
              aria-label="Filtrar cuentas"
              value={filter}
              onValueChange={(v) => {
                if (v)
                  navigate({
                    to: "/accounts",
                    search: (p) => ({ ...p, filtro: v as AccountFilter }),
                  });
              }}
            >
              {ACCOUNT_FILTERS.map((f) => (
                <ToggleGroupItem key={f} value={f}>
                  {PILL_LABEL[f]}
                  <span className="tabular-nums text-ink-faint">{counts[f]}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {mobileState === false && (
              <ToggleGroup
                type="single"
                variant="outline"
                role="radiogroup"
                aria-label="Vista"
                value={view}
                onValueChange={(v) => v && setView(v as ScreenView)}
              >
                <ToggleGroupItem value="cards">Tarjetas</ToggleGroupItem>
                <ToggleGroupItem value="table">Tabla</ToggleGroupItem>
              </ToggleGroup>
            )}
          </div>
          {list.length === 0 ? (
            // Quiet line with no rule over it (D17 V7); a search hidden by the pill offers to look everywhere (R3).
            <div className="py-6 text-sm text-ink-mid">
              {!fq ? (
                <p>{EMPTY_FILTER[filter]}</p>
              ) : filter === "todas" ? (
                <p>{`Ninguna cuenta coincide con «${q.trim()}». Prueba con otro nombre o con su web.`}</p>
              ) : (
                <>
                  <p>{`Ninguna cuenta coincide con «${q.trim()}»; el filtro «${PILL_LABEL[filter]}» puede estar ocultándola.`}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() =>
                      navigate({ to: "/accounts", search: (p) => ({ ...p, filtro: "todas" }) })
                    }
                  >
                    Buscar en Todas
                  </Button>
                </>
              )}
            </div>
          ) : !table ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
              {list.map((a) => {
                const score = scores.get(a.id)!;
                return (
                  <li
                    key={a.id}
                    className="relative flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 shadow-soft"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        aria-hidden
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-area-2-soft text-sm font-semibold text-area-2"
                      >
                        {initials(a.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          to="/accounts/$id"
                          params={{ id: a.id }}
                          className="flex min-w-0 items-center gap-1.5 font-semibold after:absolute after:inset-0 after:rounded-2xl"
                        >
                          <CompanyLogo domain={a.domain} size={16} className="shrink-0" />
                          <span data-account-name className="truncate">
                            {a.name}
                          </span>
                        </Link>
                        {a.domain && <p className="text-meta truncate text-ink-mid">{a.domain}</p>}
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-paper-edge px-2.5 py-1">
                        <HealthDot value={a.health} />
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <dt className="eyebrow">Pipeline</dt>
                        <dd className="metric-s mt-1 break-words">{eur(openPipeline(a))}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="eyebrow">Puntuación</dt>
                        <dd className="metric-s mt-1">
                          {score.total ?? <span className="text-sm text-ink-faint">sin dato</span>}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-hairline pt-3">
                      <span className="text-meta min-w-0 truncate text-ink-mid">
                        {ownerName(a.owner_id) ?? "Sin responsable"}
                        {a.tier ? ` · Tier ${a.tier}` : ""}
                      </span>
                      <span className="relative z-10 shrink-0">
                        <AccountQuickActions account={a} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border bg-card shadow-soft">
                <table className="w-full text-sm">
                  <thead className="border-b bg-paper-edge text-left">
                    <tr>
                      <th className="w-10 px-3 py-3">
                        <SelectBox
                          checked={pick.all}
                          onChange={pick.flipAll}
                          label="Seleccionar todas"
                        />
                      </th>
                      {[
                        "Cuenta",
                        "Puntuación",
                        "Responsable",
                        "Tier",
                        "Salud",
                        "Stakeholders",
                        "Pipeline",
                        "",
                      ].map((h) => (
                        <th key={h} className="eyebrow px-4 py-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((a) => (
                      <tr
                        key={a.id}
                        className="h-[52px] border-b last:border-0 hover:bg-paper-edge"
                      >
                        <td className="px-3">
                          <SelectBox
                            checked={pick.has(a.id)}
                            onChange={() => pick.flip(a.id)}
                            label={`Seleccionar ${a.name}`}
                          />
                        </td>
                        <td className="px-4">
                          <CompanyLogo domain={a.domain} size={18} className="mr-2" />
                          <Link
                            to="/accounts/$id"
                            params={{ id: a.id }}
                            className="font-medium hover:text-signal"
                          >
                            <span data-account-name>{a.name}</span>
                          </Link>
                          <span className="ml-2 break-all text-xs text-muted-foreground">
                            {a.domain}
                          </span>
                        </td>
                        <td className="px-4 tabular-nums">
                          {scores.get(a.id)!.total ?? (
                            <span className="text-ink-faint">sin dato</span>
                          )}
                        </td>
                        <td className="px-4">
                          {ownerName(a.owner_id) ?? (
                            <span className="text-signal">Sin responsable</span>
                          )}
                        </td>
                        <td className="px-4 font-mono">{a.tier}</td>
                        <td className="whitespace-nowrap px-4">
                          <HealthDot value={a.health} />
                        </td>
                        <td className="px-4">{a.stakeholders?.length ?? 0}</td>
                        <td className="whitespace-nowrap px-4 font-mono">{eur(openPipeline(a))}</td>
                        <td className="whitespace-nowrap px-4 text-right">
                          <AccountQuickActions account={a} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <SelectionBar
                count={pick.sel.size}
                onClear={pick.clear}
                filename="cuentas.csv"
                csv={() => ({
                  header: ["Cuenta", "Dominio", "Tier", "Salud", "Responsable"],
                  rows: list
                    .filter((a) => pick.has(a.id))
                    .map((a) => [a.name, a.domain, a.tier, a.health, ownerName(a.owner_id) ?? ""]),
                })}
              />
            </>
          )}
          {list.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              La puntuación es el encaje con el ICP (70 %) más la actividad reciente (30 %). Abre la
              cuenta para ver por qué.
            </p>
          )}
        </>
      )}
    </Page>
  );
}
