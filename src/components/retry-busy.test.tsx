// specs/tanda-detalles-fede CA2: «Reintentar» says «Reintentando…» and is off while the retry runs. React Query puts a
// query with no data back to pending while it refetches, so the block keeps its error on screen. Fictional data.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreenState } from "@/components/page";
import { Sidebar, type SidebarProps, type SidebarState } from "@/components/shell/sidebar";
import { errorText } from "@/lib/errors";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
afterEach(cleanup);

const busy = () => screen.getByRole<HTMLButtonElement>("button", { name: "Reintentando…" });
/** A promise the test settles by hand. */
function deferred() {
  let done!: () => void;
  const promise = new Promise<void>((r) => (done = r));
  return { promise, done };
}

describe("ScreenState while retrying", () => {
  it("keeps the error with the button off, through the pending state React Query goes back to", async () => {
    let fail: (e: Error) => void = () => {};
    const queryFn = vi.fn(() => new Promise<string>((_, reject) => (fail = reject)));
    function Block() {
      const q = useQuery({ queryKey: ["x"], queryFn, retry: false });
      return (
        <ScreenState isPending={q.isPending} error={q.error} refetch={q.refetch}>
          contenido
        </ScreenState>
      );
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Block />
      </QueryClientProvider>,
    );
    const error = new Error("Failed to fetch");
    await act(async () => fail(error));
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    await act(async () => {});
    expect(busy().disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain(errorText(error));
    fireEvent.click(busy());
    expect(queryFn).toHaveBeenCalledTimes(2);
    await act(async () => fail(error));
    expect(
      (await screen.findByRole<HTMLButtonElement>("button", { name: "Reintentar" })).disabled,
    ).toBe(false);
  });
});

describe("Sidebar while retrying", () => {
  it.each(["full", "rail"] as const)("%s: keeps the retry, off, until it ends", async (mode) => {
    const wait = deferred();
    const onRetry = vi.fn(() => wait.promise);
    const props = (state: SidebarState): SidebarProps => ({
      mode,
      path: "/home",
      state,
      onRetry,
      leader: true,
      advanced: false,
      openGroups: {},
      onToggleGroup: vi.fn(),
      onAsk: vi.fn(),
      pendingDecisions: 0,
      setup: null,
    });
    const { rerender } = render(<Sidebar {...props("error")} />);
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    rerender(<Sidebar {...props("loading")} />);
    expect(busy().disabled).toBe(true);
    await act(async () => wait.done());
    rerender(<Sidebar {...props("error")} />);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Reintentar" }).disabled).toBe(
      false,
    );
  });
});
