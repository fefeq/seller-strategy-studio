// fetch with a deadline for the provider gateways (G-002). Server-only usage.
// A call that expires says so and is never replayed here: the provider may already have charged for it.
import { UserError } from "@/lib/errors";
export async function timedFetch(
  who: string,
  url: string | URL,
  init: RequestInit,
  ms: number,
): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(ms) });
  } catch (e) {
    if ((e as Error).name !== "TimeoutError") throw e;
    throw new UserError(
      `${who} no respondió a tiempo. No se ha reintentado: comprueba el consumo antes de repetir.`,
      { cause: e },
    );
  }
}
