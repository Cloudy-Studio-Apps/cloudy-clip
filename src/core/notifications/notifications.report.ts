import type { AppError, Result } from "../errors/result.types";
import { notify } from "./notifications";

/**
 * Shows a failed result as a toast and returns its value when it didn't fail, else undefined. Not for
 * a command the user runs: the shell already shows why any of those failed, so `bus.run(...)` alone
 * is enough and this would say it twice.
 */
export function report<T>(result: Result<T, AppError>): T | undefined {
  if (result.ok) return result.value;
  notify("error", result.error.message);
  return undefined;
}
