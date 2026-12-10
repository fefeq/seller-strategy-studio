import { useRef, useState } from "react";

/** One send at a time: while an action runs, further calls (double click, Enter held down) do nothing. */
export function useOnce<A extends unknown[]>(action: (...args: A) => Promise<unknown>) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  async function run(...args: A): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action(...args);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return [run, busy] as const;
}
