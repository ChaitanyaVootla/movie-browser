/** Time that goes on while nothing is drawn: the loop sleeps, yet pauses and starts are counted on one clock. */
export interface Nap {
  /** Seconds, slept ones included. */
  t: number;
  /** When it went to sleep (ms), null while it runs. */
  since: number | null;
}

export const newNap = (): Nap => ({ t: 0, since: null });

/** Seconds slept so far. */
export const sleptFor = (n: Nap, now: number): number => (n.since === null ? 0 : Math.max(0, (now - n.since) / 1000));

/** Counts the time slept up to now. Before anything takes its start from the clock: it would lie seconds back otherwise, and be over at once. */
export function catchUp(n: Nap, now: number): void {
  if (n.since === null) return;
  n.t += sleptFor(n, now);
  n.since = now;
}
