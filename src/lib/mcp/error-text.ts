// specs/mcp-gasto D8: what an error says to an MCP client. Only messages we wrote go as they are (by class); anything
// else gets the fixed texts of errorText, and never its own words, even if they read as Spanish (a database or a
// provider error can carry the data of a person).
import { ToolError } from "@lovable.dev/mcp-js";
import { AiPausedError } from "@/lib/ai-budget";
import { ProviderError } from "@/lib/ai-gateway";
import { errorText, UserError } from "@/lib/errors";
import { DriveError } from "@/lib/google-drive";

const OURS = [UserError, ToolError, AiPausedError, ProviderError, DriveError];

export function mcpErrorText(e: unknown): string {
  if (OURS.some((kind) => e instanceof kind)) return (e as Error).message;
  const raw = typeof e === "string" ? e : (e as { message?: unknown } | null)?.message;
  const text = errorText(e);
  return text === raw ? errorText(null) : text;
}

export const STORED_ERROR = "Hubo un error. Revisa el detalle en Nokko.";

/** A read may return the error a provider left in the database (`error`): by MCP it is only said that there is one. */
export const withoutStoredErrors = (result: unknown): unknown =>
  JSON.parse(
    JSON.stringify(result ?? null, (key, value) =>
      key === "error" && typeof value === "string" && value ? STORED_ERROR : value,
    ),
  );
