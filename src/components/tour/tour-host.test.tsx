// specs/recorrido-guiado: the tour as the person uses it (escenarios T1, T6, T9, T11–T13, T15–T17, T21, T24, T25).
// Fictional data; the database and the router are faked, jsdom has no layout so «visible» is faked too.
import { useSyncExternalStore } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const router = {
    path: "/home",
    go(p: string) {
      router.path = p;
      listeners.forEach((f) => f());
    },
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
  return {
    router,
    toast: Object.assign(vi.fn(), { error: vi.fn() }),
    db: {
      row: null as Record<string, unknown> | null,
      createdBy: "u1" as string,
      session: { step: "roadmap" } as { step: string } | null,
      fail: new Set<string>(),
      writes: [] as Record<string, unknown>[],
      reads: 0,
      /** While set, the reads or writes of the tour state wait for it. */
      holdRead: null as Promise<void> | null,
      holdWrite: null as Promise<void> | null,
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const answer = () => {
        if (h.db.fail.has(table))
          return {
            data: null,
            error: { code: "42P01", message: `relation "${table}" does not exist` },
          };
        if (table === "user_tour_state") return { data: h.db.row, error: null };
        if (table === "organizations") return { data: { created_by: h.db.createdBy }, error: null };
        return { data: h.db.session, error: null };
      };
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => {
          if (table !== "user_tour_state") return answer();
          h.db.reads += 1;
          const seen = answer();
          // A slow read answers with what there was when it was asked.
          const snapshot = { ...seen, data: seen.data && { ...(seen.data as object) } };
          await h.db.holdRead;
          return snapshot;
        },
        upsert: async (values: Record<string, unknown>) => {
          await h.db.holdWrite;
          if (h.db.fail.has(`write:${table}`)) return { error: { message: "Failed to fetch" } };
          h.db.writes.push(values);
          h.db.row = { seen_at: null, dismissed_at: null, last_step: null, ...h.db.row, ...values };
          return { error: null };
        },
      };
      return query;
    },
  },
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => (o: { to: string }) => h.router.go(o.to),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => unknown }) =>
    useSyncExternalStore(h.router.subscribe, () =>
      select({ location: { pathname: h.router.path } }),
    ),
}));

import { TourHost } from "@/components/tour/tour-host";
import { useTour } from "@/hooks/use-tour-state";

const rects = Element.prototype.getClientRects;
beforeAll(() => {
  Element.prototype.getClientRects = function () {
    return (this.closest("[data-hidden]")
      ? []
      : [this.getBoundingClientRect()]) as unknown as DOMRectList;
  };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterAll(() => {
  Element.prototype.getClientRects = rects;
  vi.unstubAllGlobals();
});
beforeEach(() => {
  vi.useFakeTimers();
  h.toast.mockClear();
  h.toast.error.mockClear();
  h.router.path = "/home";
  Object.assign(h.db, { row: null, createdBy: "u1", session: { step: "roadmap" }, writes: [] });
  Object.assign(h.db, { reads: 0, holdRead: null, holdWrite: null });
  h.db.fail.clear();
});

const queueKeys = vi.fn();

/** The anchors the real screens carry, one set per route. */
function Screens({ hidden }: { hidden: string[] }) {
  const path = useSyncExternalStore(h.router.subscribe, () => h.router.path);
  const anchor = (id: string) => (
    <button data-tour={id} {...(hidden.includes(id) ? { "data-hidden": true } : {})}>
      {id}
    </button>
  );
  return (
    <main tabIndex={-1}>
      {path === "/home" && anchor("home-today")}
      {path === "/strategy" && (
        <>
          {anchor("strategy-tabs")}
          {anchor("strategy-review")}
        </>
      )}
      {path === "/inbox" && anchor("inbox-decide")}
      {anchor("agent")}
    </main>
  );
}

function App({ roles, demo, hidden }: { roles: string[]; demo: boolean; hidden: string[] }) {
  const path = useSyncExternalStore(h.router.subscribe, () => h.router.path);
  const tour = useTour({ userId: "u1", orgId: "o1", roles, demo, path });
  return (
    <>
      <Screens hidden={hidden} />
      {tour.menu && (
        <button onClick={tour.openFromMenu}>
          {[tour.menu.label, tour.menu.counter].filter(Boolean).join(" · ")}
        </button>
      )}
      <TourHost tour={tour} />
    </>
  );
}

const wait = (ms = 400) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

async function open({ roles = ["owner"], demo = false, hidden = [] as string[] } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <App roles={roles} demo={demo} hidden={hidden} />
    </QueryClientProvider>,
  );
  await wait();
  await wait();
  return { ...view, client };
}

/** Makes the next reads or writes wait; call the result to let them through. */
function hold(which: "holdRead" | "holdWrite") {
  let release = () => {};
  h.db[which] = new Promise<void>((resolve) => (release = resolve));
  return async () => {
    h.db[which] = null;
    release();
    await wait();
    await wait();
  };
}

const card = () => document.querySelector<HTMLElement>("[data-tour-card]");
const press = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await wait();
  await wait();
};
const key = async (k: string, extra: KeyboardEventInit = {}) => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...extra });
  await wait();
  await wait();
};
const live = () => card()?.querySelector("[aria-live]")?.textContent;

describe("the tour", () => {
  it("T1/T21 · starts on Inicio, marks seen_at first, «1 de 5», no Atrás, focus on Siguiente", async () => {
    await open();
    expect(card()).toHaveTextContent("Tu día, en una lista");
    expect(card()).toHaveTextContent("1 de 5");
    expect(screen.queryByRole("button", { name: "Atrás" })).toBeNull();
    expect(screen.getByRole("button", { name: "Siguiente" })).toHaveFocus();
    expect(h.db.writes[0]).toMatchObject({ user_id: "u1" });
    expect(h.db.writes[0]!.seen_at).toBeTruthy();
    expect(card()).toHaveAttribute("role", "dialog");
    expect(card()).toHaveAccessibleName("Tu día, en una lista");
    expect(card()).toHaveAccessibleDescription(/Lo que espera tu decisión/);
    await wait();
    expect(live()).toBe("Paso 1 de 5: Tu día, en una lista");
  });

  it("T6 · a missing table or a failed read shows nothing and no menu item", async () => {
    h.db.fail.add("user_tour_state");
    await open();
    expect(card()).toBeNull();
    expect(screen.queryByRole("button", { name: /recorrido/ })).toBeNull();
    expect(h.db.writes).toEqual([]);
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("T6 · a failed read of the session is not read as «invitee without one»", async () => {
    h.db.createdBy = "someone-else";
    h.db.session = null;
    h.db.fail.add("onboarding_sessions");
    await open();
    expect(card()).toBeNull();
    expect(h.db.writes).toEqual([]);
  });

  it("T6 · if seen_at cannot be saved, it does not open", async () => {
    h.db.fail.add("write:user_tour_state");
    await open();
    expect(card()).toBeNull();
  });

  it("T5/T25 · inert in demo", async () => {
    await open({ demo: true });
    expect(card()).toBeNull();
    expect(screen.queryByRole("button", { name: /recorrido/ })).toBeNull();
  });

  it("T25 · waits while another panel is open", async () => {
    const panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("data-state", "open");
    document.body.appendChild(panel);
    await open();
    expect(card()).toBeNull();
    panel.remove();
    await wait();
    await wait();
    expect(card()).not.toBeNull();
  });

  it("T8/T15 · walks the five steps across screens and ends on Sugerencias", async () => {
    await open();
    await press("Siguiente");
    expect(h.router.path).toBe("/strategy");
    expect(card()).toHaveTextContent("2 de 5");
    await press("Siguiente");
    expect(card()).toHaveTextContent("Mejora tu estrategia con datos");
    await press("Siguiente");
    expect(h.router.path).toBe("/inbox");
    expect(card()).toHaveTextContent("Aquí decides");
    await wait();
    expect(live()).toBe("Paso 4 de 5: Aquí decides");
    await press("Siguiente");
    expect(card()).toHaveTextContent("5 de 5");
    await press("Terminar");
    expect(card()).toBeNull();
    expect(h.router.path).toBe("/inbox");
    expect(h.db.row).toMatchObject({ last_step: null, dismissed_at: null });
    expect(h.toast).toHaveBeenCalledWith("Recorrido terminado", {
      description: "Puedes volver a verlo desde tu menú › Ver recorrido.",
    });
    expect(document.querySelector("main")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Ver recorrido" })).toBeInTheDocument();
  });

  it("T9 · an anchor that never shows is skipped after 2 s and the total drops", async () => {
    await open({ hidden: ["strategy-review"] });
    await press("Siguiente");
    await press("Siguiente");
    expect(card()).toBeNull();
    await wait(2100);
    await wait();
    expect(card()).toHaveTextContent("Aquí decides");
    expect(card()).toHaveTextContent("3 de 4");
    await wait();
    expect(live()).toBe("Paso 3 de 4: Aquí decides");
  });

  it("T11 · a press outside does not close or advance it", async () => {
    await open();
    for (const target of [
      document.body,
      screen.getByRole("button", { name: "home-today", hidden: true }),
    ]) {
      fireEvent.pointerDown(target);
      fireEvent.click(target);
      await wait();
    }
    expect(card()).toHaveTextContent("1 de 5");
    expect(h.db.row).toMatchObject({ last_step: "home-today", dismissed_at: null });
  });

  it("T12 · Saltar keeps the step, says where to resume and nothing reopens it", async () => {
    const view = await open();
    await press("Siguiente");
    await press("Saltar");
    expect(card()).toBeNull();
    expect(h.db.row).toMatchObject({ last_step: "strategy-tabs", dismissed_at: null });
    expect(h.toast).toHaveBeenCalledWith("Puedes seguirlo desde tu menú › Seguir recorrido.", {});
    view.unmount();
    h.router.path = "/home";
    await open();
    expect(card()).toBeNull();
    expect(screen.getByRole("button", { name: "Seguir recorrido · 2 de 5" })).toBeInTheDocument();
    await press("Seguir recorrido · 2 de 5");
    expect(h.router.path).toBe("/strategy");
    expect(card()).toHaveTextContent("2 de 5");
  });

  it("T12 · Esc is Saltar", async () => {
    await open();
    await key("Escape");
    expect(card()).toBeNull();
    expect(h.db.row).toMatchObject({ last_step: "home-today", dismissed_at: null });
    expect(h.toast).toHaveBeenCalledTimes(1);
  });

  it("T13 · navigating on your own pauses it and it does not chase you", async () => {
    await open();
    await press("Siguiente");
    await act(async () => h.router.go("/accounts"));
    await wait();
    await wait(2500);
    expect(card()).toBeNull();
    expect(h.router.path).toBe("/accounts");
    expect(h.db.row).toMatchObject({ last_step: "strategy-tabs" });
  });

  it("T13/T25 · opening ⌘K or the agent over it pauses it", async () => {
    await open();
    const panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("data-state", "open");
    await act(async () => void document.body.appendChild(panel));
    await wait();
    expect(card()).toBeNull();
    expect(h.db.row).toMatchObject({ last_step: "home-today" });
    panel.remove();
  });

  it("T16 · No mostrar más dismisses; the menu still opens it without undoing that", async () => {
    await open();
    await press("No mostrar más");
    expect(card()).toBeNull();
    expect(h.db.row!.dismissed_at).toBeTruthy();
    expect(h.db.row!.last_step).toBeNull();
    expect(h.toast).toHaveBeenCalledWith(
      "No volverá a aparecer solo. Puedes verlo desde tu menú › Ver recorrido.",
      {},
    );
    await press("Ver recorrido");
    expect(card()).toHaveTextContent("1 de 5");
    expect(h.db.row!.dismissed_at).toBeTruthy();
  });

  it("T16 · if No mostrar más cannot be saved, it says so and stays", async () => {
    await open();
    h.db.fail.add("write:user_tour_state");
    await press("No mostrar más");
    expect(card()).not.toBeNull();
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringMatching(/conexión/i));
    expect(h.db.row!.dismissed_at).toBeNull();
  });

  it("T17 · with the card on screen, ↵, E, H and Z do not reach the screen; after it, they do", async () => {
    window.addEventListener("keydown", queueKeys);
    queueKeys.mockClear();
    await open();
    for (const k of ["Enter", "e", "h", "z"]) await key(k);
    expect(queueKeys).not.toHaveBeenCalled();
    await press("Saltar");
    queueKeys.mockClear();
    await key("e");
    expect(queueKeys).toHaveBeenCalledTimes(1);
    window.removeEventListener("keydown", queueKeys);
  });

  it("takes no key while there is no card on screen", async () => {
    window.addEventListener("keydown", queueKeys);
    await open({ hidden: ["strategy-tabs"] });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await wait(100);
    expect(card()).toBeNull();
    queueKeys.mockClear();
    for (const k of ["e", "Enter", "ArrowLeft", "Escape"])
      fireEvent.keyDown(document.body, { key: k });
    expect(queueKeys).toHaveBeenCalledTimes(4);
    window.removeEventListener("keydown", queueKeys);
  });

  it("never takes a key typed in a field", async () => {
    await open();
    window.addEventListener("keydown", queueKeys);
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    for (const field of [
      document.createElement("input"),
      document.createElement("textarea"),
      editable,
    ]) {
      document.body.appendChild(field);
      queueKeys.mockClear();
      for (const k of ["e", "Enter", "ArrowRight"]) fireEvent.keyDown(field, { key: k });
      expect(queueKeys).toHaveBeenCalledTimes(3);
      field.remove();
    }
    await wait();
    expect(card()).toHaveTextContent("1 de 5");
    window.removeEventListener("keydown", queueKeys);
  });

  it("T21 · arrows move, Alt+← stays the browser's, and Tab order is the visual one", async () => {
    await open();
    await key("ArrowRight");
    expect(card()).toHaveTextContent("2 de 5");
    await key("ArrowLeft", { altKey: true });
    expect(card()).toHaveTextContent("2 de 5");
    const names = [...card()!.querySelectorAll("button")].map((b) => b.textContent);
    expect(names).toEqual(["Saltar", "Atrás", "Siguiente", "No mostrar más"]);
    await key("ArrowLeft");
    expect(card()).toHaveTextContent("1 de 5");
  });

  it("T24 · a reload with it open does not reopen it and keeps the step", async () => {
    const view = await open();
    await press("Siguiente");
    view.unmount();
    h.router.path = "/home";
    await open();
    expect(card()).toBeNull();
    expect(h.db.row).toMatchObject({ last_step: "strategy-tabs" });
  });

  it("Esc while «No mostrar más» is saving leaves one notice and nothing to resume", async () => {
    await open();
    const release = hold("holdWrite");
    await press("No mostrar más");
    await key("Escape");
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await wait();
    await release();
    expect(card()).toBeNull();
    expect(h.toast).toHaveBeenCalledTimes(1);
    expect(h.toast.mock.calls[0]![0]).toMatch(/^No volverá a aparecer solo/);
    expect(h.db.row!.last_step).toBeNull();
    expect(h.db.row!.dismissed_at).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver recorrido" })).toBeInTheDocument();
  });

  it("is not left «seen» if the person leaves before the first card, and opens next time", async () => {
    const release = hold("holdWrite");
    await open();
    expect(card()).toBeNull();
    await act(async () => h.router.go("/accounts"));
    await wait();
    await release();
    expect(card()).toBeNull();
    expect(h.db.row?.seen_at ?? null).toBeNull();
    expect(h.db.row?.last_step ?? null).toBeNull();
    expect(h.toast).not.toHaveBeenCalled();
    await act(async () => h.router.go("/home"));
    await wait();
    await wait();
    expect(card()).toHaveTextContent("1 de 5");
    expect(h.db.row!.seen_at).toBeTruthy();
  });

  it("writes nothing if the person leaves before the action even shows", async () => {
    await open({ hidden: ["home-today"] });
    await act(async () => h.router.go("/accounts"));
    await wait(2500);
    expect(h.db.writes).toEqual([]);
    expect(h.toast).not.toHaveBeenCalled();
  });

  it("does not retry in a loop when seen_at cannot be saved", async () => {
    h.db.fail.add("write:user_tour_state");
    await open();
    await wait(3000);
    await wait(3000);
    expect(card()).toBeNull();
    expect(document.querySelector("[aria-hidden].fixed")).toBeNull();
  });

  it("a slow read that answers after a save does not bring the old state back", async () => {
    const view = await open();
    const release = hold("holdRead");
    await act(async () => void view.client.refetchQueries({ queryKey: ["tour-state", "u1"] }));
    await press("No mostrar más");
    await release();
    expect(screen.getByRole("button", { name: "Ver recorrido" })).toBeInTheDocument();
  });

  it("does not read the state again when the window gets the focus back", async () => {
    await open();
    await wait(61_000);
    const before = h.db.reads;
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await wait();
    expect(h.db.reads).toBe(before);
    focusManager.setFocused(undefined);
  });
});
