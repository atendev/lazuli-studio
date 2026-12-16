import type { CoreErrorDto } from "./bindings";

/** The core's error when `error` is one, else null. */
export function coreErrorOf(error: unknown): CoreErrorDto | null {
  if (typeof error !== "object" || error === null) return null;
  return typeof (error as { kind?: unknown }).kind === "string" ? (error as CoreErrorDto) : null;
}
