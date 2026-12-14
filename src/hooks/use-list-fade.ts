import { useCallback, useEffect, useRef, useState } from "react";

/** V2 (DESIGN §5): a list that scrolls inside a fixed frame fades its last 24 px into paper while there is more below. */
export const LIST_FADE =
  "data-[scroll-fade=true]:[mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]";

/** Watches a scrolling element and says whether there is content below the visible part. Spread it on the element. */
export function useListFade<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = ref.current;
    if (el) setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    check();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    ro?.observe(el);
    if (el.firstElementChild) ro?.observe(el.firstElementChild);
    return () => ro?.disconnect();
  }, [check]);
  return { ref, onScroll: check, "data-scroll-fade": more ? "true" : "false" } as const;
}
