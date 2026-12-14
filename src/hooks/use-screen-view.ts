// specs/ui-amigable P19: the «Tarjetas | Tabla» choice, remembered on this device per person. No migration.
import { useEffect, useState } from "react";
import { storageGet, storageSet } from "@/lib/safe-storage";

export type ScreenView = "cards" | "table";

/** Read after mounting (never during render) and unknown, missing or unreadable means cards. */
export function useScreenView(screen: string, userId: string | undefined) {
  const [view, setView] = useState<ScreenView>("cards");
  const key = userId ? `nokko-view:${screen}:${userId}` : null;
  useEffect(() => {
    setView(key && storageGet("local", key) === "table" ? "table" : "cards");
  }, [key]);
  return [
    view,
    (next: ScreenView) => {
      setView(next);
      if (key) storageSet("local", key, next);
    },
  ] as const;
}
