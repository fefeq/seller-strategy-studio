import { useCallback, useSyncExternalStore } from "react";
import { useRouter } from "@tanstack/react-router";
import { isBasicsView, type BasicsView } from "@/lib/onboarding-basics";

/** Listeners of the fallback below (no router: a pushState does not fire popstate). */
const local = new Set<() => void>();

const fromSearch = (search: string) => new URLSearchParams(search).get("q");

/**
 * specs/ui-amigable capa 5 R6: the current question of «Lo básico» lives in the URL (`/onboarding?q=buyer`), so the
 * browser's back and forward move between questions. Inside the app it goes through the router; without one (tests,
 * isolated renders) it falls back to the window history with the same behaviour. Anything that is not a screen of
 * `BASICS_VIEWS` reads as null.
 */
export function useBasicsView(): [
  BasicsView | null,
  (v: BasicsView | null, opts?: { replace?: boolean }) => void,
] {
  // Without a RouterProvider the context is empty: then the window history is the store.
  const router = useRouter({ warn: false }) as ReturnType<typeof useRouter> | undefined;

  const subscribe = useCallback(
    (cb: () => void) => {
      if (router) return router.history.subscribe(cb);
      local.add(cb);
      window.addEventListener("popstate", cb);
      return () => {
        local.delete(cb);
        window.removeEventListener("popstate", cb);
      };
    },
    [router],
  );
  const raw = useSyncExternalStore(
    subscribe,
    () => fromSearch(router ? router.history.location.search : window.location.search),
    () => null,
  );

  const go = useCallback(
    (v: BasicsView | null, opts: { replace?: boolean } = {}) => {
      if (router) {
        void router.navigate({
          to: "/onboarding",
          search: v ? { q: v } : {},
          replace: opts.replace,
        });
        return;
      }
      const url = new URL(window.location.href);
      if (v) url.searchParams.set("q", v);
      else url.searchParams.delete("q");
      window.history[opts.replace ? "replaceState" : "pushState"](null, "", url);
      local.forEach((cb) => cb());
    },
    [router],
  );

  return [isBasicsView(raw) ? raw : null, go];
}
