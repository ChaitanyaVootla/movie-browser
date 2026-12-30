import { clamp, createGlProp, createRng, ledgeLevel, normalize3, randomSeed, rotation, runProp, sizeGlCanvas, styleWriter, type GlProp, type Rect } from "../kit";
import { uploadTexture } from "../harley-bat/texture";
import { blowPast, paintNewspaper } from "./newspaper";
import { createSign, nudge, poseOf, REST, stepSign, twirl } from "./motion";
import { FACE_W, paintSign } from "./paint-sign";
import type { GoSignParams } from "./params";
import { CARD, FOOT, SIGN_FRAGMENT, TOP } from "./sign.glsl";

interface Scene {
  /** Height from the stick's end to the card's top, px. */
  height: number;
  /** px per shader unit. */
  unit: number;
  /** Side of the square GL canvas: room for it to turn head over heels. */
  side: number;
  /** The sign's middle (shader origin) as it leans, px. */
  x: number;
  y: number;
  body: Rect;
  street: { from: number; to: number; y: number; size: number };
}
export interface GoSignParts {
  layer: HTMLElement;
  sign: HTMLCanvasElement;
  news: HTMLCanvasElement;
  params: GoSignParams;
}
const TALL = TOP - FOOT;
const ZOOM = 0.7;
/** The end of the stick stays on the pavement while the sign tips round it. */
const footOf = (roll: number): [number, number] => [-Math.sin(roll) * FOOT, Math.cos(roll) * FOOT];

export function runGoSign({ layer, sign, news, params }: GoSignParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const state = createSign();
    const move = styleWriter(sign, "transform");
    let gl: GlProp | null = null;
    let undoPaint: (() => void) | null = null;
    let lod = 1;
    let smooth = true;
    let drawn = "";
    let twirls = 0;
    let riseAt = 0;
    let nextSheet = performance.now() + 5000;
    let sheet: Animation | null = null;

    const draw = (s: Scene, resting: boolean) => {
      const p = poseOf(state);
      const [fx, fy] = footOf(p.roll);
      const [rx, ry] = footOf(REST.roll);
      const x = s.x + (rx - fx + p.foot) * s.unit + p.dx * s.height;
      const y = s.y + (fy - ry) * s.unit + p.dy * s.height;
      // In the air it turns about its middle; on the ground about the end of its stick.
      const flying = state.phase === "twirl";
      const [px, py] = flying ? [s.x + p.dx * s.height, s.y + p.dy * s.height] : [x, y];
      move(`translate3d(${(px - s.side / 2).toFixed(2)}px,${(py - s.side / 2).toFixed(2)}px,0)`);
      const key = `${p.yaw.toFixed(3)}|${p.pitch.toFixed(3)}|${p.roll.toFixed(3)}|${resting}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({ uRot: rotation(p.yaw, p.pitch, p.roll), uBend: 0.15 + clamp(state.yaw.v * 0.012, -0.06, 0.06), uLod: lod, uFine: resting || smooth ? 1 : 0 });
    };

    return {
      id: "go-sign",
      place: (ledge) => {
        const ink = ledge.ink ?? { left: ledge.width * 0.05, top: ledge.height * 0.4, width: ledge.width * 0.3, height: ledge.height * 0.2 };
        const height = (ledge.phone ? 92 : clamp(ledge.height * 0.39, 130, 250)) * params.size;
        const unit = height / TALL;
        const side = Math.round((2 * unit) / ZOOM);
        const [fx, fy] = footOf(REST.roll);
        // The card's left edge comes to rest on the last letter's right side.
        const reach = (CARD.w * Math.cos(REST.yaw) * Math.cos(REST.roll) + CARD.y * Math.sin(REST.roll) + 0.05) * unit;
        let x = ink.left + ink.width + reach + 2;
        let floor = ink.top + ink.height;
        if (x + CARD.w * unit > ledge.width - 8) {
          // No room beside it (phones): up on the last letters.
          x = Math.min(ink.left + ink.width - unit * 0.5, ledge.width - 10 - CARD.w * unit);
          floor = ledgeLevel(ledge.tops, ink, x - 6, x + 14) ?? ink.top;
        }
        const y = floor + fy * unit;
        const mid = x - fx * unit * 0.5;
        return {
          height,
          unit,
          side,
          x,
          y,
          body: { left: mid - CARD.w * unit * 1.02, top: floor - height, width: CARD.w * unit * 2.04, height },
          street: ledge.phone
            ? { from: ledge.width * 0.1, to: ledge.width * 1.1, y: ink.top - 26, size: 22 }
            : { from: ledge.width * 0.4, to: ledge.width * 1.06, y: ledge.height * 0.875, size: clamp(ledge.height * 0.1, 40, 60) },
        };
      },
      paint: (s, dpr) => {
        const used = sizeGlCanvas(sign, s.side, s.side, dpr, 560_000);
        if (!gl) {
          // A white sky behind the stairs, up and to the right; brown shade from the walls.
          gl = createGlProp(sign, SIGN_FRAGMENT, { uKeyDir: normalize3([0.42, 0.6, 0.72]), uKey: [0.96, 0.92, 0.78], uFill: [0.15, 0.135, 0.11], uRim: [0.14, 0.14, 0.115], uZoom: ZOOM });
          undoPaint = uploadTexture(sign, paintSign);
          paintNewspaper(news);
        }
        smooth = dpr < 1.5;
        lod = Math.max(0, Math.log2(FACE_W / (2 * CARD.w * s.unit * used)) - 0.7);
        news.style.width = `${s.street.size}px`;
        news.style.height = `${s.street.size * 1.3}px`;
        drawn = "";
        draw(s, true);
      },
      still: () => undefined,
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        // By the clock: it sleeps while it lies there.
        if (state.phase === "crooked" && riseAt && now > riseAt) twirl(state, false);
        const { moving, event } = stepSign(state, dt);
        if (event === "slipped") riseAt = now + 3400;
        draw(s, !moving);
        if (params.paper > 0 && now > nextSheet && !sheet) {
          sheet = blowPast(news, s.street, rng);
          sheet.onfinish = () => (sheet = null);
          nextSheet = now + params.paper * (750 + 500 * rng());
        }
        if (moving) return true;
        const waits = [params.paper > 0 ? nextSheet - now : Infinity, state.phase === "crooked" ? riseAt - now + 20 : Infinity];
        const next = Math.min(...waits);
        if (Number.isFinite(next)) api.wakeIn(Math.max(120, next));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s || state.phase !== "leaning") return false;
        const b = s.body;
        const [dx, dy] = [(p.x - b.left - b.width / 2) / b.width, (p.y - b.top - b.height * 0.35) / b.height];
        const near = clamp(1.6 - Math.hypot(dx, dy) * 2.3, 0, 1);
        if (near <= 0) return false;
        nudge(state, clamp(p.vx / s.height / 9, -0.5, 0.5) * near);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 8 || x > b.left + b.width + 12 || y < b.top - 8 || y > b.top + b.height + 10) return false;
        // The third one slips, so it is seen; after that, once in a while.
        const slips = twirls === 2 || (twirls > 2 && rng() < 1 / params.slip);
        if (!twirl(state, slips)) return false;
        if (state.phase === "twirl") twirls++;
        return true;
      },
      onScroll: (dy) => {
        if (state.phase !== "leaning") return false;
        nudge(state, clamp(dy / 420, -0.4, 0.4));
      },
      clickAt: () => {
        const b = api.scene()?.body;
        return b ? { x: b.left + b.width / 2, y: b.top + b.height * 0.32 } : null;
      },
      force: { slip: () => void (twirl(state, true), api.wake()) },
      maxDpr: 2,
      dispose: () => {
        sheet?.cancel();
        undoPaint?.();
        gl?.dispose();
      },
    };
  });
}
