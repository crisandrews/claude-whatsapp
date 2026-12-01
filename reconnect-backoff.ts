// Reconnect backoff policy for the WhatsApp socket. PURE: no I/O, no timers,
// so it can be unit-tested without loading server.ts.
//
// Shape: ~2s first retry, doubling per consecutive failure, ±30% jitter,
// capped at 3 min. One or two quick retries cover ordinary network blips; by
// the 6th consecutive failure the cadence is ~1 min and it settles at 3 min.
// When WhatsApp explicitly refuses the handshake (403/405/429) we go straight
// to minutes: hammering a server that is rejecting us only prolongs the
// rejection and puts the number at risk.

export const RECONNECT_BASE_DELAY_MS = 2_000            // first retry ~2s
export const RECONNECT_MAX_DELAY_MS = 3 * 60_000        // cap at 3 min
export const RECONNECT_STABLE_THRESHOLD_MS = 30_000     // an 'open' this long counts as a real connection
export const RECONNECT_REJECTION_MIN_DELAY_MS = 60_000  // explicit refusals wait at least 1 min
export const REJECTION_STATUS_CODES: ReadonlySet<number> = new Set([403, 405, 429])

export interface BackoffState {
  /** Consecutive failed attempts in the current streak. */
  consecutiveFailures: number
  /** Time of the last 'open' not yet consumed by a close; 0 if none. */
  lastConnectedAt: number
}

/**
 * Advance the failure streak on a socket close.
 *
 * Only a connection that actually reached 'open' and stayed up for
 * RECONNECT_STABLE_THRESHOLD_MS resets the streak, and the open timestamp is
 * consumed here (back to 0). Before this, a socket that kept failing during
 * setup, never reaching 'open' again, was compared against the last healthy
 * connection from minutes or hours earlier: every failure counted as "after a
 * stable connection" and reset the streak, so the log read `retry #1 in 2s`
 * forever (~1,000 handshakes per number in 45 min during a WhatsApp-side 405
 * rejection on 2026-11-30).
 */
export function onConnectionClosed(state: BackoffState, now: number): BackoffState {
  const wasStable =
    state.lastConnectedAt > 0 && now - state.lastConnectedAt >= RECONNECT_STABLE_THRESHOLD_MS
  return {
    consecutiveFailures: (wasStable ? 0 : state.consecutiveFailures) + 1,
    lastConnectedAt: 0,
  }
}

/** Whether a disconnect status means WhatsApp explicitly refused the connection. */
export function isRejection(statusCode: number | undefined): boolean {
  return typeof statusCode === 'number' && REJECTION_STATUS_CODES.has(statusCode)
}

/**
 * Delay before the next attempt, for a streak of `consecutiveFailures`.
 * `random` is injectable so tests can pin the jitter.
 */
export function reconnectDelayMs(
  consecutiveFailures: number,
  statusCode: number | undefined,
  random: () => number = Math.random,
): number {
  const attempt = Math.max(1, consecutiveFailures)
  const exp = RECONNECT_BASE_DELAY_MS * Math.pow(2, Math.min(attempt - 1, 16))
  const floor = isRejection(statusCode) ? RECONNECT_REJECTION_MIN_DELAY_MS : RECONNECT_BASE_DELAY_MS
  const jittered = exp >= floor
    ? exp + (random() - 0.5) * exp * 0.6  // ±30% around the exponential step
    : floor * (1 + random() * 0.3)        // floored: 0..+30% above the floor, never below it
  return Math.round(Math.min(RECONNECT_MAX_DELAY_MS, Math.max(floor, jittered)))
}
