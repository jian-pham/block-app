// Outcome of a user action. Expected failures are values, not exceptions,
// so they can cross the IPC boundary and be shown in the UI.

export type ErrorCode =
  | 'invalid'
  | 'protected'
  | 'duplicate'
  | 'invalidSchedule'
  | 'invalidMinutes'
  | 'autostartDevOnly'
  | 'elevationCancelled'
  | 'unknown';

export interface Failure {
  ok: false;
  error: ErrorCode;
  message?: string;
}

export type Result<T = undefined> = { ok: true; value: T } | Failure;

export function ok(): Result;
export function ok<T>(value: T): Result<T>;
export function ok<T>(value?: T): Result<T | undefined> {
  return { ok: true, value };
}

export function fail(error: ErrorCode, message?: string): Failure {
  return message === undefined ? { ok: false, error } : { ok: false, error, message };
}
