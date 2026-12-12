import { toast, type ExternalToast } from "sonner";
import { SESSION_EXPIRED_TEXT } from "./errors";

/** Where «Entrar» goes: /auth with the current route as `next` (which /auth already validates), or plain /auth. */
export function authUrlFor(pathname: string, search: string): string {
  if (pathname === "/" || pathname === "/auth" || pathname.startsWith("/auth/")) return "/auth";
  return `/auth?next=${encodeURIComponent(pathname + search)}`;
}

/** Adds the «Entrar» action to the expired-session message; any other message or an own action is left alone. */
export function withEnterAction(
  message: unknown,
  data: ExternalToast | undefined,
  go: () => void,
): ExternalToast | undefined {
  if (message !== SESSION_EXPIRED_TEXT || data?.action) return data;
  return { ...data, action: { label: "Entrar", onClick: go } };
}

let installed = false;

/**
 * 213 call sites do `toast.error(errorText(e))`; wrapping toast.error once, here, gives all of them the
 * «Entrar» action without touching session code (specs/tanda-flujos-menores D4). Idempotent.
 */
export function installSessionToastAction(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = toast.error.bind(toast);
  const go = () =>
    window.location.assign(authUrlFor(window.location.pathname, window.location.search));
  toast.error = ((message: Parameters<typeof toast.error>[0], data?: ExternalToast) =>
    original(message, withEnterAction(message, data, go))) as typeof toast.error;
}
