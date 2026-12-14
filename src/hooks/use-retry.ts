import { useState } from "react";

/** «Reintentar» in progress (specs/tanda-detalles-fede CA2): true until what `refetch` returns settles. */
export function useRetry(refetch: () => unknown) {
  const [retrying, setRetrying] = useState(false);
  async function retry() {
    setRetrying(true);
    try {
      await refetch();
    } catch {
      // The query keeps its own error and the block shows it.
    } finally {
      setRetrying(false);
    }
  }
  return { retrying, retry: () => void retry() };
}
