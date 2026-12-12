import { describe, expect, it, vi } from "vitest";
import { SESSION_EXPIRED_TEXT, errorText } from "./errors";
import { authUrlFor, withEnterAction } from "./session-toast";

// specs/tanda-flujos-menores CA2 (P-053): the expired-session toast offers «Entrar».
describe("toast de sesión vencida (P-053)", () => {
  it("errorText devuelve el texto compartido", () => {
    expect(errorText({ message: "JWT expired", code: "PGRST301" })).toBe(SESSION_EXPIRED_TEXT);
  });

  it("añade la acción «Entrar» al mensaje de sesión vencida", () => {
    const go = vi.fn();
    const opts = withEnterAction(SESSION_EXPIRED_TEXT, undefined, go);
    expect(opts?.action).toMatchObject({ label: "Entrar" });
    (opts!.action as unknown as { onClick: () => void }).onClick();
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("no toca otros mensajes ni una acción que ya viene dada", () => {
    expect(withEnterAction("Otro error", undefined, vi.fn())).toBeUndefined();
    const own = { action: { label: "Reintentar", onClick: () => {} } };
    expect(withEnterAction(SESSION_EXPIRED_TEXT, own, vi.fn())).toBe(own);
  });

  it("lleva a /auth con la ruta actual como next, salvo que ya esté en /auth", () => {
    expect(authUrlFor("/pipeline", "?q=1")).toBe("/auth?next=%2Fpipeline%3Fq%3D1");
    expect(authUrlFor("/auth", "")).toBe("/auth");
    expect(authUrlFor("/", "")).toBe("/auth");
  });
});
