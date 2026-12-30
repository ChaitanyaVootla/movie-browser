import { clamp, createRng, faceCircles, randomSeed, runProp, sizeGlCanvas, standClear, type FaceSpot, type Rect } from "../kit";
import { createCandlesGl, type CandlesGl } from "./candles-gl";
import { ASPECT, CANDLES, groupIn, onPage, type Group } from "./layout";
import { answer, breathe, createRite, draught, KEPT, light, settled, stepRite } from "./motion";
import type { WitchCandlesParams } from "./params";
import { paintPlumes } from "./plumes";

interface Scene {
  body: Rect;
  stage: Rect;
  group: Group;
  phone: boolean;
}
export interface WitchCandlesParts {
  layer: HTMLElement;
  candles: HTMLCanvasElement;
  params: WitchCandlesParams;
}
const EVERY = CANDLES.map((_, i) => i);
/** Between draughts the flames only breathe: this many ms a picture is enough. */
const BREATH = 90;
/** The still: the crow, then Stefan, Elena, Damon in the grass. */
const FACES: readonly FaceSpot[] = [[0.505, 0.26, 0.055], [0.36, 0.62, 0.04], [0.52, 0.72, 0.05], [0.64, 0.62, 0.04]];

export function runWitchCandles({ layer, candles: canvas, params }: WitchCandlesParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const rite = createRite(rng);
    let gl: CandlesGl | null = null;
    let time = 0;
    let nextDraught = 0;
    let before = 0;
    let reach = EVERY.map(() => 0);
    const draw = () => gl?.draw(rite, time);
    /** Page px to stone units from the group's middle. */
    const at = (s: Scene, x: number, y: number) => ({ x: (x - s.stage.left - s.group.x) / s.group.unit, y: -(y - s.stage.top - s.group.y) / s.group.unit });

    return {
      id: "witch-candles",
      place: (ledge, section, origin) => {
        // On a phone the three faces are right above the letters: the group takes the room beside the title, not their tops.
        const beside = ledge.ink ? (ledge.width - 13 - ledge.ink.left - ledge.ink.width) / (ASPECT * 1.05) : 74;
        const at = standClear(ledge, { aspect: ASPECT, share: 0.35 * params.size, phonePx: clamp(beside, 58, 90) * params.size, gap: 0.05, lift: 0.01, reach: 0.8, room: { top: 0.1 } }, faceCircles(section, origin, FACES));
        if (!at) return null;
        const { rect: stands, mode } = at;
        // On the letters the stone rests on their tops, not in them.
        const rect = mode === "on-logo" ? { ...stands, top: stands.top - stands.height * 0.08 } : stands;
        const unit = rect.width / ASPECT, side = ledge.phone ? 0.22 : 0.3;
        const left = Math.max(0, rect.left - unit * side), top = Math.max(0, rect.top - unit * 0.55), right = Math.min(ledge.width, rect.left + rect.width + unit * side);
        const stage = { left, top, width: Math.round(right - left), height: Math.round(rect.top + rect.height + unit * 0.16 - top) };
        return { body: rect, stage, group: groupIn(rect, stage, ledge.phone), phone: ledge.phone };
      },
      paint: (s, dpr) => {
        const used = sizeGlCanvas(canvas, s.stage.width, s.stage.height, dpr);
        canvas.style.transform = `translate3d(${s.stage.left}px,${s.stage.top}px,0)`;
        gl ??= createCandlesGl(canvas, paintPlumes(), () => {
          draw();
          canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
          api.wake();
        });
        gl?.lay(s.stage.width, s.stage.height, used, s.group);
        draw();
      },
      still: () => {
        settled(rite);
        draw();
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !gl?.ready) {
          api.wakeIn(200);
          return false;
        }
        // Asleep between breaths, so the kit's dt is short: the clock has the true one.
        const passed = clamp((now - before) / 1000, 0, 0.14), steps = Math.max(1, Math.ceil(Math.max(dt, passed) * 40));
        const step = (dt > 0 ? Math.max(dt, passed) : 0) / steps;
        before = now;
        time += step * steps;
        if (now > nextDraught) {
          if (nextDraught) draught(rite, rng);
          nextDraught = now + params.draught * (600 + 800 * rng());
        }
        let busy = false;
        for (let i = 0; i < steps; i++) busy = stepRite(rite, step, reach, s.phone ? EVERY : KEPT, rng);
        draw();
        if (busy) return true;
        api.wakeIn(BREATH);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const h = at(s, p.x, p.y), was = Math.max(...reach);
        reach = CANDLES.map((c) => {
          const a = onPage(c.x, clamp((h.y + 0.05) / 0.98, 0, c.h + 0.25), c.z, 1);
          return clamp(1 - Math.hypot(h.x - a.x, h.y - a.y) / 0.42, 0, 1);
        });
        const k = Math.max(...reach);
        if (k > 0) breathe(rite, h.x, h.y, p.vx / s.group.unit, rng);
        return k > 0 || was > 0;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const h = at(s, x, y);
        const hit = CANDLES.some((c) => Math.abs(h.x - c.x) < c.r + 0.09 && h.y > -0.22 && h.y < c.h + 0.36);
        if (!hit) return false;
        answer(rite, rng, s.phone ? Math.ceil(params.feathers * 0.6) : params.feathers, s.group.air);
        return true;
      },
      onScroll: (dy) => {
        for (const f of rite.flames) f.lean.v += clamp(dy / 500, -0.3, 0.3) * (0.5 + rng());
      },
      force: { all: () => EVERY.forEach((i) => light(rite, i)) },
      dispose: () => gl?.dispose(),
    };
  });
}
