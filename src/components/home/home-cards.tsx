// specs/ui-amigable capa 3 (CA3, E2–E4; DESIGN §6, §9): the cards of Inicio. Which cards and their figures come from
// the pure homeCards (src/lib/home-cards.ts); this file only draws them. A card is navigation, nothing else: radius 20,
// the piece of its destination over that group's pastel (band of 88 px on top from md; on the phone a vertical list
// with the 88 × 88 square at the left, so the four are seen without a carousel), the verb in 600 and one line.
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Illustration } from "@/components/illustrations";
import { ILLUSTRATION_BG } from "@/components/illustrations/catalog";
import { OrgCreateForm } from "@/components/org-create";
import { useMe } from "@/hooks/use-me";
import type { HomeCard, HomeTarget } from "@/lib/home-cards";

const CARD =
  "group flex h-full min-w-0 overflow-hidden rounded-2xl border border-hairline bg-card text-left shadow-soft transition-colors hover:border-hairline-firm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98] md:flex-col";

const HOME_CARDS_LABEL = "Lo que puedes mover hoy";

export function HomeCards({ cards }: { cards: HomeCard[] }) {
  const [creating, setCreating] = useState(false);
  return (
    <>
      <ul
        aria-label={HOME_CARDS_LABEL}
        className="mt-8 grid gap-3 md:mt-10 md:grid-cols-2 md:gap-4 lg:grid-cols-4"
      >
        {cards.map((c) => (
          <li key={c.id} className="min-w-0">
            <CardLink target={c.target} onCreate={() => setCreating(true)}>
              <CardBody card={c} />
            </CardLink>
          </li>
        ))}
      </ul>
      {cards.some((c) => c.target.to === "create-org") && (
        <CreateOrgDialog open={creating} onOpenChange={setCreating} />
      )}
    </>
  );
}

function CardBody({ card: c }: { card: HomeCard }) {
  const bg = ILLUSTRATION_BG[c.illustration];
  return (
    <>
      <span aria-hidden className={`size-[88px] shrink-0 md:hidden ${bg}`}>
        <Illustration name={c.illustration} format="cuadro" />
      </span>
      <span aria-hidden className={`hidden h-[88px] w-full shrink-0 md:block ${bg}`}>
        <Illustration name={c.illustration} format="banda" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center px-4 py-3 md:p-5">
        <span className="text-body font-semibold text-foreground">{c.title}</span>
        <span className="mt-1 text-sm text-ink-mid [overflow-wrap:anywhere]">{c.line}</span>
      </span>
    </>
  );
}

function CardLink({
  target: t,
  onCreate,
  children,
}: {
  target: HomeTarget;
  onCreate: () => void;
  children: ReactNode;
}) {
  switch (t.to) {
    case "create-org":
      return (
        <button type="button" onClick={onCreate} className={`${CARD} w-full`}>
          {children}
        </button>
      );
    case "#hoy":
      return (
        <a href="#hoy" className={CARD}>
          {children}
        </a>
      );
    case "/inbox":
      return (
        <Link to="/inbox" search={t.item ? { item: t.item } : {}} className={CARD}>
          {children}
        </Link>
      );
    case "/deals":
      return (
        <Link to="/deals" search={{ deal: t.deal }} className={CARD}>
          {children}
        </Link>
      );
    case "/accounts":
      return (
        <Link to="/accounts" search={{ filtro: t.filtro }} className={CARD}>
          {children}
        </Link>
      );
    case "/accounts/$id":
      return (
        <Link to="/accounts/$id" params={{ id: t.id }} className={CARD}>
          {children}
        </Link>
      );
    default:
      return (
        <Link to={t.to} className={CARD}>
          {children}
        </Link>
      );
  }
}

function CreateOrgDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { data: me } = useMe();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nueva empresa</DialogTitle>
        </DialogHeader>
        <OrgCreateForm
          orgs={[...(me?.memberships ?? []), ...(me?.archived ?? [])]}
          location="guide"
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** While the sources load: four cards with the real geometry (E10), never a guessed count. */
export function HomeCardsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Cargando lo que puedes mover hoy"
      className="mt-8 grid gap-3 md:mt-10 md:grid-cols-2 md:gap-4 lg:grid-cols-4"
    >
      {[0, 1, 2, 3].map((n) => (
        <Skeleton key={n} className="h-[88px] rounded-2xl md:h-[176px]" />
      ))}
    </div>
  );
}
