/** What a click does, by count, and the sunlight that crosses the land. Pure. */
export interface Act {
  gust: number;
  /** A second wave that comes back over the field, seconds later (0 = none). */
  answer: number;
  chaff: number;
  birds: number;
  /** 0..1: how far the cloud opens. */
  sun: number;
}

/** First a gust; then a stronger one that the hills send back; then what was hiding in the field. */
export function actOf(click: number): Act {
  const go = ((click - 1) % 3) + 1;
  if (go === 1) return { gust: 0.8, answer: 0, chaff: 26, birds: 0, sun: 0 };
  if (go === 2) return { gust: 1, answer: 1.5, chaff: 48, birds: 0, sun: click > 3 ? 0.55 : 0 };
  return { gust: 0.72, answer: 0, chaff: 34, birds: click % 2 ? 26 : 34, sun: 1 };
}

export interface Sun {
  age: number;
  strength: number;
}
export const SUN_S = 8.5;
/** The still's right end and the title's far end, in the shader's own measure (see `sunAt`). */
const [FROM, TO] = [1.5, -0.95];

const ease = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));

/** The lit band: its front, its back, how strong. The light comes in from the right, where the still's sun stands, and the cloud closes behind it. */
export function sunBand(sun: Sun | null): [number, number, number] {
  if (!sun) return [0, 0, 0];
  const t = sun.age;
  const front = FROM + (TO - FROM) * part(t, 0, 4.2);
  const back = FROM + 0.5 + (TO - FROM - 0.2) * part(t, 3.1, SUN_S);
  return [front, back, sun.strength * part(t, 0, 0.7) * (1 - part(t, SUN_S - 1.6, SUN_S))];
}
