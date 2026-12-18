/**
 * Cue's spark: the ONE source of the icon's geometry. `AISparkIcon` (ai-icon.tsx)
 * and the voice lamp (voice/voice-lamp.tsx) both render these paths, so the voice
 * star can never drift from the icon. Change the shape here, nowhere else.
 *
 * A 24-unit box centred on (12,12). Every ray is a teardrop with its rounded base
 * at the centre and its tip 9 units out along `angle` (degrees, clockwise from up,
 * so it matches screen coordinates: 90 = right). Ordered clockwise from the top;
 * even indices are the long cardinal rays, odd indices the thinner diagonals.
 */

export const CUE_SPARK_VIEWBOX = "0 0 24 24";
export const CUE_SPARK_CENTER = 12;
/** Distance from the centre to every ray's tip. */
export const CUE_SPARK_REACH = 9;
/** The icon shows its diagonals at this opacity when it is not animating. */
export const CUE_SPARK_DIAGONAL_OPACITY = 0.7;

export type CueSparkRayKind = "cardinal" | "diagonal";

export interface CueSparkRay {
  d: string;
  /** Direction of the ray from the centre, degrees clockwise from up. */
  angle: number;
  kind: CueSparkRayKind;
}

export const CUE_SPARK_RAYS: readonly CueSparkRay[] = [
  {
    angle: 0,
    kind: "cardinal",
    d: "M12 3C12 3 13 8 13 10C13 11.1 12.55 12 12 12C11.45 12 11 11.1 11 10C11 8 12 3 12 3Z",
  },
  {
    angle: 45,
    kind: "diagonal",
    d: "M18.36 5.64C18.36 5.64 16.24 9.17 15.17 10.24C14.48 10.93 13.65 11.17 13.24 10.76C12.83 10.35 13.07 9.52 13.76 8.83C14.83 7.76 18.36 5.64 18.36 5.64Z",
  },
  {
    angle: 90,
    kind: "cardinal",
    d: "M21 12C21 12 16 13 14 13C12.9 13 12 12.55 12 12C12 11.45 12.9 11 14 11C16 11 21 12 21 12Z",
  },
  {
    angle: 135,
    kind: "diagonal",
    d: "M18.36 18.36C18.36 18.36 14.83 16.24 13.76 15.17C13.07 14.48 12.83 13.65 13.24 13.24C13.65 12.83 14.48 13.07 15.17 13.76C16.24 14.83 18.36 18.36 18.36 18.36Z",
  },
  {
    angle: 180,
    kind: "cardinal",
    d: "M12 21C12 21 11 16 11 14C11 12.9 11.45 12 12 12C12.55 12 13 12.9 13 14C13 16 12 21 12 21Z",
  },
  {
    angle: 225,
    kind: "diagonal",
    d: "M5.64 18.36C5.64 18.36 7.76 14.83 8.83 13.76C9.52 13.07 10.35 12.83 10.76 13.24C11.17 13.65 10.93 14.48 10.24 15.17C9.17 16.24 5.64 18.36 5.64 18.36Z",
  },
  {
    angle: 270,
    kind: "cardinal",
    d: "M3 12C3 12 8 11 10 11C11.1 11 12 11.45 12 12C12 12.55 11.1 13 10 13C8 13 3 12 3 12Z",
  },
  {
    angle: 315,
    kind: "diagonal",
    d: "M5.64 5.64C5.64 5.64 9.17 7.76 10.24 8.83C10.93 9.52 11.17 10.35 10.76 10.76C10.35 11.17 9.52 10.93 8.83 10.24C7.76 9.17 5.64 5.64 5.64 5.64Z",
  },
];
