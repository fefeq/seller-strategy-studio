// specs/arreglos-auditoria · P-034: removing a member asks first, and removing or cancelling an invitation says whether
// it worked. P-033: the screen says Nokko does not email the invitation.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  confirm: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  deleted: [] as string[],
  fail: false,
}));
vi.mock("@/components/confirm-dialog", () => ({ askConfirm: h.confirm }));
vi.mock("sonner", () => ({ toast: { success: h.success, error: h.error } }));
vi.mock("@/integrations/supabase/client", () => {
  const rows: Record<string, unknown[]> = {
    org_members: [{ id: "m2", user_id: "u2", role: "ae" }],
    org_invites: [{ id: "i1", email: "bea@acme.test", role: "ae" }],
    profiles: [{ id: "u2", full_name: "Bea Ficticia", email: "bea@acme.test" }],
  };
  const chain = (table: string, del: boolean): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) => {
                if (del) h.deleted.push(table);
                return Promise.resolve(
                  del && h.fail
                    ? { data: null, error: { message: "denied", code: "42501" } }
                    : { data: rows[table] ?? [], error: null },
                ).then(f);
              }
            : () => chain(table, del || p === "delete"),
      },
    );
  return { supabase: { auth: {}, from: (t: string) => chain(t, false) } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { roles: ["owner"], user: { id: "u1" }, currentOrg: { org_id: "o1", name: "Acme" } },
  }),
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/telegram-link", () => ({ TelegramLink: () => null }));
vi.mock("@/components/notice-prefs", () => ({ NoticePrefsCard: () => null }));
vi.mock("@/components/mcp-connect", () => ({ McpConnect: () => null }));

import { Route } from "./team";

const Team = Route.options.component as () => React.JSX.Element;
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Team />
    </QueryClientProvider>,
  );

beforeEach(() => {
  h.confirm.mockReset().mockResolvedValue(true);
  h.success.mockReset();
  h.error.mockReset();
  h.deleted.length = 0;
  h.fail = false;
});
afterEach(cleanup);

describe("P-034: remove a member", () => {
  it("does nothing if the person does not confirm", async () => {
    h.confirm.mockResolvedValue(false);
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(h.confirm).toHaveBeenCalled());
    expect(String(h.confirm.mock.calls[0]![0])).toContain("Bea Ficticia");
    expect(h.deleted).toEqual([]);
  });
  it("removes after confirming and says so", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(h.success).toHaveBeenCalledWith(expect.stringMatching(/quitad/i)));
    expect(h.deleted).toEqual(["org_members"]);
  });
  it("says why it failed", async () => {
    h.fail = true;
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(h.error).toHaveBeenCalledWith(expect.stringMatching(/rol/)));
    expect(h.success).not.toHaveBeenCalled();
  });
});

describe("P-034: cancel an invitation", () => {
  it("says it was cancelled", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(h.success).toHaveBeenCalledWith(expect.stringMatching(/cancelad/i)));
  });
  it("says why it failed", async () => {
    h.fail = true;
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(h.error).toHaveBeenCalledWith(expect.stringMatching(/rol/)));
    expect(h.success).not.toHaveBeenCalled();
  });
});

describe("P-033: invitations are not emailed", () => {
  it("says so next to «Invitar»", () => {
    show();
    expect(screen.getByText(/Nokko no envía el correo de invitación/)).toBeVisible();
  });
});
