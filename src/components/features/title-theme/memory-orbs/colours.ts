/**
 * The five emotions' colours (Inside Out: every memory is an orb in the colour
 * of the emotion that made it). sRGB triples, from light core to deep rim.
 */

export type Emotion = "joy" | "sadness" | "anger" | "disgust" | "fear";

export interface EmotionColour {
  core: readonly [number, number, number];
  mid: readonly [number, number, number];
  deep: readonly [number, number, number];
}

export const EMOTIONS: Readonly<Record<Emotion, EmotionColour>> = {
  joy: { core: [255, 248, 206], mid: [255, 214, 58], deep: [214, 150, 0] },
  sadness: { core: [214, 234, 255], mid: [74, 152, 255], deep: [26, 74, 196] },
  anger: { core: [255, 214, 196], mid: [255, 78, 46], deep: [176, 22, 12] },
  disgust: { core: [226, 255, 206], mid: [96, 214, 74], deep: [36, 136, 30] },
  fear: { core: [240, 222, 255], mid: [176, 120, 255], deep: [100, 52, 196] },
};

/** The order orbs are handed out in (a core Joy memory first; every colour before a repeat). */
export const EMOTION_ORDER: readonly Emotion[] = ["joy", "sadness", "anger", "disgust", "fear", "joy", "sadness"];

export function rgb(c: readonly [number, number, number], a = 1): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}
