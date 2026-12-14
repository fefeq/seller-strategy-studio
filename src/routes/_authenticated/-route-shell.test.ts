// specs/ui-amigable capa 2 (S1, DESIGN §5): the shell changes only Shell/TopBar/SetupPill. The guard of /_authenticated
// (beforeLoad, errorComponent, pendingComponent, ssr) stays byte for byte; the work area is a white panel from md.
// The file name starts with «-» so the router does not take it for a route.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const route = readFileSync(resolve(__dirname, "./route.tsx"), "utf8");

const GUARD = `export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  // One GET /auth/v1/user per session token, not per navigation (NK-0098, src/lib/session-check.ts).
  // Only "none" goes to /auth; "unverified" (network, 5xx) keeps the session and shows a retry screen (NK-0112).
  beforeLoad: async () => {
    const session = await checkSession();
    if (session.status === "none") throw redirect({ to: "/auth" });
    if (session.status === "unverified") throw new SessionUnverifiedError();
  },
  // Only the guard's own error is handled here; any other error keeps going to the root boundary as before.
  errorComponent: ({ error }) => {
    if (error instanceof SessionUnverifiedError) return <SessionUnverified />;
    throw error;
  },
  // First load or reload: this route is client-only, so without a pending state nothing paints until the guard answers.
  pendingComponent: AppPending,
  pendingMs: 0,
  component: Shell,
});`;

describe("shell B (capa 2)", () => {
  it("leaves the route guard exactly as it was (S1)", () => {
    expect(route).toContain(GUARD);
  });
  it("draws the work area as a white panel, radius 20, 8 px from the window edge, from md up", () => {
    const main = route.slice(route.indexOf("<main"), route.indexOf(">", route.indexOf("<main")));
    for (const c of ["md:m-2", "md:ml-0", "md:rounded-2xl", "md:bg-paper-raised", "md:shadow-soft"])
      expect(main).toContain(c);
  });
  it("mounts the extracted sidebar, not shadcn's ui/sidebar (S5)", () => {
    expect(route).toMatch(/from "@\/components\/shell\/sidebar"/);
    expect(route).not.toMatch(/components\/ui\/sidebar/);
    expect(route).not.toContain("function SetupPill(");
  });
});
