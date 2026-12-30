/** What the burner plays: coughs, stutters, riffs, roars. Each note is a stretch of open valve; `levelAt` is the flame's strength. Pure. */
import { between, clamp, smoothstep } from "../kit";

export interface Note {
  /** Clock at which the valve opens, and for how long (s). */
  at: number;
  len: number;
  power: number;
}
export type Kind = "cough" | "stutter" | "riff" | "roar";

const OPEN = 0.06;
const SHUT = 0.16;

/** The notes of a phrase starting at `at`. `fuel` 0..1 = how much it has been played lately: longer and harder. */
export function compose(kind: Kind, at: number, fuel: number, rng: () => number): Note[] {
  const notes: Note[] = [];
  let t = at;
  const note = (len: number, power: number, rest: number) => {
    notes.push({ at: t, len, power: power * (1 + 0.3 * fuel) });
    t += len + rest;
  };
  if (kind === "cough") {
    note(between(rng, 0.09, 0.15), 0.5, between(rng, 0.12, 0.22));
    if (rng() < 0.6) note(between(rng, 0.16, 0.26), 0.72, 0);
  } else if (kind === "stutter") {
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) note(between(rng, 0.1, 0.16), between(rng, 0.55, 0.8), between(rng, 0.08, 0.17));
    note(between(rng, 0.45, 0.8), 0.95, 0);
  } else if (kind === "riff") {
    for (const step of [0.2, 0.12, 0.12]) note(step * between(rng, 0.9, 1.3), between(rng, 0.7, 0.9), between(rng, 0.09, 0.15));
    note(between(rng, 1, 1.7) * (1 + 0.5 * fuel), 1, 0);
  } else {
    note(0.16, 0.8, 0.12);
    note(between(rng, 1.9, 2.5) * (1 + 0.5 * fuel), 1.2, 0);
  }
  return notes;
}

/** The flame's strength at `t`. */
export function levelAt(notes: readonly Note[], t: number): number {
  let level = 0;
  for (const n of notes) {
    const u = t - n.at;
    if (u <= 0 || u >= n.len + SHUT) continue;
    level = Math.max(level, n.power * smoothstep(0, OPEN, u) * (1 - smoothstep(n.len, n.len + SHUT, u)));
  }
  return level;
}
export const endOf = (notes: readonly Note[]): number => notes.reduce((end, n) => Math.max(end, n.at + n.len + SHUT), -Infinity);

/** What it plays by itself: mostly small, never the same twice running. */
export function ownChoice(last: Kind | null, rng: () => number): Kind {
  const all = (["cough", "stutter", "riff"] as const).filter((k) => k !== last);
  return all[Math.min(all.length - 1, Math.floor(rng() * all.length))];
}
/** Seconds until it fires again by itself: uneven, and rarer the longer nobody plays. */
export function ownGap(mean: number, clock: number, lastPlayed: number, rng: () => number): number {
  const bored = clamp((clock - lastPlayed) / 120, 0, 1);
  const r = rng();
  return mean * (0.4 + 1.5 * r * r) * (1 + 0.8 * bored);
}
