// specs/arreglos-auditoria · P-022: the job toast and «Avisos» never print a provider's English text or URLs.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  insert: null as null | ((p: { new: unknown }) => void),
  toastError: vi.fn(),
}));
const RAW = "Clay no ha aceptado la búsqueda: quota exceeded, see https://app.clay.com/billing.";
const notice = {
  id: "n1",
  kind: "failed",
  title: "Búsqueda fallida",
  body: RAW,
  link: null,
  read_at: null,
  created_at: "2026-12-10T10:00:00Z",
  job_id: null,
};

vi.mock("sonner", () => ({ toast: { error: h.toastError, success: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) =>
                Promise.resolve({
                  data: table === "notifications" ? [notice] : [],
                  error: null,
                }).then(f)
            : () => chain(table),
      },
    );
  const channel = {
    on: (_e: string, o: { table: string }, cb: (p: { new: unknown }) => void) => {
      if (o.table === "notifications") h.insert ??= cb;
      return channel;
    },
    subscribe: () => channel,
  };
  return {
    supabase: {
      auth: {},
      from: (t: string) => chain(t),
      channel: () => channel,
      removeChannel: vi.fn(),
    },
  };
});
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useNavigate: () => vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/background.functions", () => ({
  cancelBackgroundJob: vi.fn(),
  retryBackgroundJob: vi.fn(),
  startBackgroundJob: vi.fn(),
  leadTouched: vi.fn(),
}));

import { BackgroundJobsWatcher } from "@/components/background";
import { NotificationCenter } from "@/components/notification-center";

describe("P-022: provider errors on screen", () => {
  it("shortens the toast", () => {
    render(<BackgroundJobsWatcher userId="u1" />);
    h.insert!({ new: notice });
    const shown = String(h.toastError.mock.calls[0]?.[0]);
    expect(shown).toMatch(/Búsqueda fallida: .*agotad/);
    expect(shown).not.toMatch(/https?:|exceeded/);
  });
  it("shortens the notice in «Avisos»", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NotificationCenter userId="u1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Avisos/ }));
    await waitFor(() => expect(screen.getByText("Búsqueda fallida")).toBeInTheDocument());
    expect(screen.getByText(/agotad/)).toBeInTheDocument();
    expect(screen.queryByText(/https?:|exceeded/)).toBeNull();
  });
});
