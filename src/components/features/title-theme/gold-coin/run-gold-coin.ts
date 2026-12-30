import { besideLogo, clamp, createGlProp, ledgeLevel, runProp, sizeGlCanvas, type GlProp, type Rect } from "../kit";
import { GOLD_COIN_FRAGMENT, PITCH } from "./gold-coin.glsl";
import { createCoin, flip, HALF, lean, poseOf, stepCoin, type Coin } from "./motion";
import type { GoldCoinParams } from "./params";

interface Scene {
  /** The coin's radius, px. */
  unit: number;
  /** Where the middle of the lying coin's shadow falls, layer px. */
  x: number;
  y: number;
  /** The canvas, layer px. */
  view: Rect;
  /** On the letters: no wet stone under it. */
  onLogo: boolean;
}
export interface GoldCoinParts {
  layer: HTMLElement;
  view: HTMLCanvasElement;
  params: GoldCoinParams;
}
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);
/** Radii from the middle that are drawn: room for the throw above and the wet stone around. */
const VIEW = { left: 1.85, right: 1.85, up: 2.35, down: 1.12 };
/** Lying, seen from above: this many radii high. */
const TALL = 2 * SIN + 2 * HALF * COS;

export function runGoldCoin({ layer, view, params }: GoldCoinParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const coin: Coin = createCoin();
    let gl: GlProp | null = null;
    let dpr = 1;
    let drawn = "";

    const draw = (s: Scene, fine: boolean) => {
      const { m, y } = poseOf(coin);
      const key = `${fine}|${coin.wet.toFixed(2)}|${coin.ring.t.toFixed(3)}|${y.toFixed(4)}|${m.map((v) => v.toFixed(4)).join()}`;
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw({
        uFine: fine ? 1 : dpr < 1.5 ? 0.5 : 0,
        uUnit: s.unit * dpr,
        uOrigin: [(s.x - s.view.left) * dpr, (s.view.top + s.view.height - s.y) * dpr],
        uM: m,
        uY: y,
        uWet: coin.wet,
        uFloor: s.onLogo ? 0 : 1,
        uRing: [coin.ring.x, coin.ring.z, coin.ring.t, 0],
      });
    };
    const box = (s: Scene): Rect => ({ left: s.x - s.unit, top: s.y - (SIN + 2 * HALF * COS) * s.unit, width: 2 * s.unit, height: TALL * s.unit });
    const settled = (s: Scene) => {
      const moving = coin.mode === "air" || coin.mode === "spin" || coin.ring.t >= 0;
      draw(s, !moving);
      return moving;
    };

    return {
      id: "gold-coin",
      place: (ledge) => {
        const at = besideLogo(ledge, { aspect: 2 / TALL, share: 0.255 * params.size * clamp(ledge.width / 1280, 0.8, 1), phonePx: 64 * params.size, gap: 0.2 });
        const unit = at.rect.height / TALL;
        const onLogo = at.mode === "on-logo";
        let x = at.rect.left + unit;
        let floor = at.floor;
        if (onLogo && ledge.ink) {
          // On the first letters: above the last ones is his face, and the coin flies.
          x = ledge.ink.left + 1.06 * unit;
          floor = ledgeLevel(ledge.tops, ledge.ink, x - unit * 0.7, x + unit * 0.7) ?? ledge.ink.top;
        }
        // Its near edge lies a touch lower than the letters stand: it is nearer to us.
        const y = floor - SIN * unit + (onLogo ? 0.06 : 0.09) * unit;
        return {
          unit, x, y, onLogo,
          view: { left: Math.round(x - VIEW.left * unit), top: Math.round(y - VIEW.up * unit), width: Math.round((VIEW.left + VIEW.right) * unit), height: Math.round((VIEW.up + VIEW.down) * unit) },
        };
      },
      paint: (s, ratio) => {
        dpr = sizeGlCanvas(view, s.view.width, s.view.height, ratio);
        view.style.left = `${s.view.left}px`;
        view.style.top = `${s.view.top}px`;
        gl ??= createGlProp(view, GOLD_COIN_FRAGMENT);
        drawn = "";
        draw(s, true);
      },
      still: (s) => draw(s, true),
      frame: (_now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const moving = stepCoin(coin, dt, params.settle);
        return settled(s) || moving;
      },
      box: () => {
        const s = api.scene();
        return s && box(s);
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x, y: s.y - HALF * s.unit };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const x = (p.x - s.x) / s.unit;
        const z = (p.y - s.y) / (s.unit * SIN);
        const d = Math.hypot(x, z);
        if (d > 1.5) return lean(coin, 0, 0);
        // The rim gives under the pointer, most at the edge.
        const by = 0.2 * clamp(d, 0, 1) * clamp((1.5 - d) / 0.4, 0, 1);
        return lean(coin, (x / (d || 1)) * by, (z / (d || 1)) * by || 1e-6);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = box(s);
        if (x < b.left - 16 || x > b.left + b.width + 16 || y < b.top - 16 || y > b.top + b.height + 16) return false;
        return flip(coin);
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 14 || coin.mode !== "rest") return false;
        lean(coin, 0, Math.sign(dy) * 1e-6);
        coin.tilt.z = Math.sign(dy) * 0.07;
        return lean(coin, 0, 0);
      },
      force: {
        spin: () => {
          flip(coin);
          for (let i = 0; i < 110; i++) stepCoin(coin, 1 / 60, params.settle);
          drawn = "";
          const s = api.scene();
          if (s) draw(s, true);
        },
        back: () => {
          coin.face = 1;
          drawn = "";
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
