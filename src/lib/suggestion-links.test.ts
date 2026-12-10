// O-001 / D5: a suggestion's `link` is free text a member can write, so it is only ever opened when it is a route of the app.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { linkTarget, resolvePlan, setupStepLink, SETUP_STEP_LINK } from "@/lib/proactive/resolve";
import { SETUP_ITEMS } from "@/lib/setup-schema";
import { digestMessage, urgentMessage } from "@/lib/telegram-suggestions";

const EXTERNAL = [
  "https://evil.example/login",
  "http://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "/\n/evil.example",
  " //evil.example",
  "javascript:alert(1)",
  "evil.example/deals",
  "",
];

describe("a suggestion's link", () => {
  it.each(EXTERNAL)("%j is never a target", (link) => {
    expect(linkTarget(link)).toBeNull();
  });

  it("«Resolver» does not navigate to an external link either", () => {
    const plan = resolvePlan({
      detector: "setup_question",
      dedupe_key: "setup_question:x",
      title: "t",
      body: "b",
      link: "//evil.example",
    });
    expect(linkTarget(plan.to)).toBeNull();
  });

  it("routes of the app keep working, query included", () => {
    expect(linkTarget("/deals?deal=1")).toEqual({ to: "/deals", search: { deal: "1" } });
    expect(linkTarget("/accounts/abc")).toEqual({ to: "/accounts/abc", search: {} });
    for (const id of [...Object.keys(SETUP_STEP_LINK), ...SETUP_ITEMS.map((i) => i.id)])
      expect(linkTarget(setupStepLink(id)), id).not.toBeNull();
  });

  it("no screen asserts that a stored link has a target (it would crash on an external one)", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
      );
    const offenders = files(path.join(process.cwd(), "src/components"))
      .filter((f) => /\.tsx$/.test(f) && !/\.test\./.test(f))
      .filter((f) => /linkTarget\(\w+\.link\)!/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("the Telegram notices offer only the app's own decisions, never a link button", () => {
    const row = {
      id: "s1",
      title: "t",
      body: "https://evil.example",
      action: null,
      strategy: null,
    };
    for (const m of [urgentMessage(row), digestMessage([row], "Ana")])
      for (const b of m.buttons.flat()) {
        expect(Object.keys(b).sort()).toEqual(["data", "text"]);
        expect(b.data).toMatch(/^s:s1:(approve|snooze|dismiss)$/);
      }
  });
});
