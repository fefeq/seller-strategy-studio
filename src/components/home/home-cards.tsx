// specs/ui-amigable capa 3 (CA3, E2–E4; DESIGN §6, §9): the cards of Inicio. Which cards and their figures come from
// the pure homeCards (src/lib/home-cards.ts); this file only draws them. A card is navigation, nothing else: radius 20,
// the piece of its destination over that group's pastel (band of 88 px on top from md; on the phone a vertical list
// with the 88 × 88 square at the left, so the four are seen without a carousel), the verb in 600 and one line.
// D15 (V4): from lg there are as many columns as cards (1–4); a single card is horizontal across the width from md,
// with the 88 × 88 square at its left (a lone band card would be a half-empty grid).
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Illustration } from "@/components/illustrations";
import { ILLUSTRATION_BG } from "@/components/illustrations/catalog";
import { OrgCreateForm } from "@/components/org-create";
import { useMe } from "@/hooks/use-me";
import type { HomeCard, HomeTarget } from "@/lib/home-cards";

const CARD_BASE =
  "group flex h-full min-w-0 overflow-hidden rounded-2xl border border-hairline bg-card text-left shadow-soft transition-colors hover:border-hairline-firm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98]";
const cardClass = (wide: boolean) => `${CARD_BASE} ${wide ? "md:flex-row" : "md:flex-col"}`;

/** Static class names (Tailwind reads them from the source): columns from lg = number of cards. */
const GRID_COLS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2 lg:grid-cols-2",
  3: "md:grid-cols-2 lg:grid-cols-3",
  4: "md:grid-cols-2 lg:grid-cols-4",
};

const HOME_CARDS_LABEL = "Lo que puedes mover hoy";

export function HomeCards({ cards }: { cards: HomeCard[] }) {
  const [creating, setCreating] = useState(false);
  const wide = cards.length === 1;
  return (
    <>
      <ul
        aria-label={HOME_CARDS_LABEL}
        className={`mt-8 grid gap-3 md:mt-10 md:gap-4 ${GRID_COLS[Math.min(cards.length, 4)] ?? GRID_COLS[4]}`}
      >
        {cards.map((c) => (
          <li key={c.id} className="min-w-0">
            <CardLink target={c.target} wide={wide} onCreate={() => setCreating(true)}>
              <CardBody card={c} wide={wide} />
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

function CardBody({ card: c, wide }: { card: HomeCard; wide: boolean }) {
  const bg = ILLUSTRATION_BG[c.illustration];
  return (
    <>
      <span
        aria-hidden
        data-square
        className={`size-[88px] shrink-0 ${wide ? "" : "md:hidden"} ${bg}`}
      >
        <Illustration name={c.illustration} format="cuadro" />
      </span>
      {!wide && (
        // V1: from md the band is closed by a hairline, so the pastel never bleeds into the text.
        <span
          aria-hidden
          data-band
          className={`hidden h-[88px] w-full shrink-0 md:block md:border-b md:border-hairline ${bg}`}
        >
          <Illustration name={c.illustration} format="banda" />
        </span>
      )}
      <span
        data-card-text
        className={`flex min-w-0 flex-1 flex-col justify-center px-4 py-3 md:p-5 ${wide ? "" : "md:justify-start"}`}
      >
        <span className="text-body font-semibold text-foreground">{c.title}</span>
        <span className="mt-1 text-sm text-ink-mid [overflow-wrap:anywhere]">{c.line}</span>
      </span>
    </>
  );
}

function CardLink({
  target: t,
  wide,
  onCreate,
  children,
}: {
  target: HomeTarget;
  wide: boolean;
  onCreate: () => void;
  children: ReactNode;
}) {
  const CARD = cardClass(wide);
  switch (t.to) {
    case "create-org":
      return (
        <button type="button" onClick={onCreate} className={`${CARD} w-full`}>
          {children}
        </button>
      );
    case "/leads/entrada":
      return (
        <Link to="/leads/entrada" className={CARD}>
          {children}
        </Link>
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
