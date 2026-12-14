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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { errorText } from "@/lib/errors";
import { accountsHeadline } from "@/lib/headlines";
import { byScore, latestOf, scoreAccount, type Score } from "@/lib/scoring";
import { ScoreBadge } from "@/components/score";
import { Switch } from "@/components/ui/switch";
import { AccountImport } from "@/components/account-import";
import { IcpCompaniesButton } from "@/components/orchestrator";
import { duplicateOf } from "@/lib/match";
import { cleanDomain } from "@/lib/leads";
import { useOnce } from "@/hooks/use-once";
import { EnrichTableButton } from "@/components/parallel";
import { fetchAll } from "@/lib/fetch-all";
import { askConfirm } from "@/components/confirm-dialog";
import { foldText } from "@/lib/text-search";
import { readAccountFilter, type AccountFilter } from "@/lib/account-filters";
import { accountsQuery, accountsScoreContextQuery, settle } from "@/hooks/screen-queries";

export const Route = createFileRoute("/_authenticated/accounts/")({
  // specs/ui-amigable (plan técnico): optional and additive `?filtro=`; the card «Completa N cuentas» of Inicio links
  // here. The pills that apply it arrive with layer 4; an unknown value is no filter.
  validateSearch: (s: Record<string, unknown>): { filtro?: AccountFilter } => {
    const filtro = readAccountFilter(s.filtro);
    return filtro ? { filtro } : {};
  },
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

function Accounts() {
  const { money: eur } = useCurrency();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data: team = [] } = useTeam();
  const ownerName = (id: string | null) =>
    id ? (team.find((m) => m.user_id === id)?.name ?? "Ex-miembro") : null;
  const leader = canApproveAssignment(me?.roles ?? []);
  const [q, setQ] = useState("");
  const [byName, setByName] = useState(false);
  const accountsQ = useQuery(accountsQuery);
  const data = useMemo(() => accountsQ.data ?? [], [accountsQ.data]);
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
  // Name or web, ignoring accents and case: «telefonica» finds «Telefónica» and «acme.com» finds Acme.
  const fq = foldText(q).trim();
  const filtered = fq
    ? data.filter((a) => foldText(a.name).includes(fq) || foldText(a.domain).includes(fq))
    : data;
  const list = byName ? filtered : [...filtered].sort(byScore((a) => scores.get(a.id)!));
  const pick = useSelection(list.map((a) => a.id));
  return (
    <Page
      eyebrow="Cuentas"
      title={accountsHeadline({
        total: data.length,
        atRisk: data.filter((a) => a.health === "red").length,
      })}
      actions={
        <div className="flex flex-wrap gap-2">
          {leader && (
            <Button variant="outline" asChild>
              <Link to="/accounts/assignment">
                Reparto
                {data.some((a) => !a.owner_id)
                  ? ` (${data.filter((a) => !a.owner_id).length} sin responsable)`
                  : ""}
              </Link>
            </Button>
          )}
          <IcpCompaniesButton />
          <EnrichTableButton />
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Importar CSV</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Importar cuentas desde CSV</DialogTitle>
              </DialogHeader>
              <AccountImport />
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button>+ Nueva cuenta</Button>
            </DialogTrigger>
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
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-4">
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
      {!accountsQ.data ? (
        <ScreenState
          isPending={accountsQ.isPending}
          error={accountsQ.error}
          refetch={accountsQ.refetch}
        >
          {null}
        </ScreenState>
      ) : list.length === 0 ? (
        <Empty>
          {fq
            ? `Ninguna cuenta coincide con «${q.trim()}». Prueba con otro nombre o con su web.`
            : "Aún no hay cuentas. Crea la primera para empezar su plan de cuenta."}
        </Empty>
      ) : (
        <>
          {/* D1: below md each account is a card (no sideways scroll at 390 px). */}
          <div className="mb-2 flex items-center gap-2 md:hidden">
            <SelectBox checked={pick.all} onChange={pick.flipAll} label="Seleccionar todas" />
            <span className="text-xs text-muted-foreground">Seleccionar todas</span>
          </div>
          <ul className="divide-y rounded-2xl border bg-card md:hidden shadow-soft">
            {list.map((a) => (
              <li key={a.id} className="flex min-w-0 items-start gap-3 p-3">
                <span className="pt-1">
                  <SelectBox
                    checked={pick.has(a.id)}
                    onChange={() => pick.flip(a.id)}
                    label={`Seleccionar ${a.name}`}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    to="/accounts/$id"
                    params={{ id: a.id }}
                    className="flex min-w-0 items-center font-medium"
                  >
                    <CompanyLogo domain={a.domain} size={18} className="mr-2 shrink-0" />
                    <span className="truncate">{a.name}</span>
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <ScoreBadge score={scores.get(a.id)!} />
                    <HealthDot value={a.health} />
                    <span className="font-mono">
                      {eur(
                        (a.deals ?? [])
                          .filter((d) => d.stage !== "won" && d.stage !== "lost")
                          .reduce((s, d) => s + Number(d.amount ?? 0), 0),
                      )}
                    </span>
                    <span>{ownerName(a.owner_id) ?? "Sin responsable"}</span>
                  </div>
                </div>
                <AccountQuickActions account={a} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block shadow-soft">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-left">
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
                    <th
                      key={h}
                      className={`eyebrow px-3 py-3 sm:px-4 ${h === "Tier" || h === "Stakeholders" || h === "Responsable" ? "hidden sm:table-cell" : ""}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-3 py-3">
                      <SelectBox
                        checked={pick.has(a.id)}
                        onChange={() => pick.flip(a.id)}
                        label={`Seleccionar ${a.name}`}
                      />
                    </td>
                    <td className="px-3 py-3 sm:px-4">
                      <CompanyLogo domain={a.domain} size={18} className="mr-2" />
                      <Link
                        to="/accounts/$id"
                        params={{ id: a.id }}
                        className="font-medium hover:text-signal"
                      >
                        {a.name}
                      </Link>
                      <span className="block break-all text-xs text-muted-foreground sm:ml-2 sm:inline">
                        {a.domain}
                      </span>
                    </td>
                    <td className="px-3 py-3 sm:px-4">
                      <ScoreBadge score={scores.get(a.id)!} />
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      {ownerName(a.owner_id) ?? (
                        <span className="text-signal">Sin responsable</span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 font-mono sm:table-cell">{a.tier}</td>
                    <td className="whitespace-nowrap px-3 py-3 sm:px-4">
                      <HealthDot value={a.health} />
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      {a.stakeholders?.length ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono sm:px-4">
                      {eur(
                        (a.deals ?? [])
                          .filter((d) => d.stage !== "won" && d.stage !== "lost")
                          .reduce((s, d) => s + Number(d.amount ?? 0), 0),
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right sm:px-4">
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
    </Page>
  );
}
