import { besideLogo, createGlProp, runProp, sizeGlCanvas, type GlProp, type Rect, type UniformValue } from "../kit";
import { DOME_FRAGMENT } from "./dome.glsl";
import { addRipple, FIT, LANDS, noRipples, RIPPLE_LIFE, strike, SWELL, swellRate, WEAVE, type Ripple } from "./motion";
import type { ProtegoParams } from "./params";
import { domeOver, onDome, TILT, type Dome, type Vec3 } from "./space";

interface Scene {
  dome: Dome;
  /** The canvas, layer px. */
  view: Rect;
}
export interface ProtegoParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  params: ProtegoParams;
}
/** Room round the dome, px: the light it throws, and on the right the way the spell comes in. */
const ROOM = { left: 34, right: 190, bottom: 34 };
/** Where the spell comes from, from the point it hits, in half widths. */
const FROM = [1.15, 0.62];

export function runProtegoDome({ layer, canvas, params }: ProtegoParts): () => void {
  return runProp<Scene>(layer, (api) => {
    let gl: GlProp | null = null;
    let scale = 1;
    let weave = 0;
    let swell = 0;
    let flow = 2;
    let t = -1;
    let hit: { on: Vec3; at: [number, number] } = { on: [0, 1, 0], at: [0, 0] };
    let ripples: Ripple[] = noRipples();
    let last = { x: 0, y: 0, when: 0 };

    const units = (s: Scene, x: number, y: number): [number, number] => [(x - s.dome.x) / s.dome.r, (s.dome.y - y) / s.dome.r];
    const touched = (s: Scene, x: number, y: number) => onDome(...units(s, x, y), s.dome.tall);
    const draw = (s: Scene, done: number) => {
      const k = strike(t);
      const rip = (i: number): UniformValue => [...ripples[i].at, ripples[i].age];
      gl?.draw({
        uScale: scale,
        uR: s.dome.r,
        uAt: [s.dome.x - s.view.left, s.view.top + s.view.height - s.dome.y],
        uTall: s.dome.tall,
        uFlow: flow,
        uGlow: swellRate(swell),
        uWeave: done,
        uRip0: rip(0),
        uRip1: rip(1),
        uRip2: rip(2),
        uStrength: ripples.map((r) => r.strength),
        uHit: hit.on,
        uHitAt: hit.at,
        uFrom: [hit.at[0] + FROM[0], hit.at[1] + FROM[1]],
        uBolt: k.bolt,
        uSince: k.since,
        uHole: k.hole,
        uGap: k.gap,
        uHeat: k.heat,
        uFlare: k.flare,
      });
    };
    const strikeAt = (s: Scene, x: number, y: number, at = 0) => {
      const on = touched(s, x, y);
      if (!on) return false;
      hit = { on, at: units(s, x, y) };
      t = at;
      return true;
    };
    const show = (at: number) => () => {
      const s = api.scene();
      if (!s) return;
      weave = WEAVE;
      strikeAt(s, s.dome.x + s.dome.r * 0.42, s.dome.y - s.dome.r * 0.62, at);
      api.wake();
    };

    return {
      id: "protego-dome",
      place: (ledge) => {
        const spot = besideLogo(ledge, { aspect: 1.8, share: 0.3, phonePx: 70 });
        const dome = domeOver(ledge.ink ?? spot.rect, params.size, ledge.phone, ledge.width);
        const top = Math.max(0, dome.y - dome.r * dome.tall * Math.cos(TILT) - 90);
        const left = dome.x - dome.r - ROOM.left;
        const right = Math.min(ledge.width, dome.x + dome.r + ROOM.right);
        return { dome, view: { left, top, width: right - left, height: dome.y + ROOM.bottom - top } };
      },
      paint: (s, dpr) => {
        canvas.style.left = `${s.view.left}px`;
        canvas.style.top = `${s.view.top}px`;
        scale = Math.min(dpr, s.dome.r < 150 ? 2 : 1.5);
        sizeGlCanvas(canvas, s.view.width, s.view.height, scale);
        gl ??= createGlProp(canvas, DOME_FRAGMENT);
        draw(s, weave / WEAVE);
      },
      still: (s) => draw(s, 1),
      frame: (_now, dt) => {
        const s = api.scene();
        if (!s) return false;
        // It weaves itself once, when there is something to see.
        if (weave < WEAVE && gl?.ready) weave = Math.min(WEAVE, weave + dt);
        const before = t;
        if (t >= 0) t = t + dt >= FIT ? -1 : t + dt;
        if (before >= 0 && before < LANDS && t >= LANDS) addRipple(ripples, hit.on, 1.5);
        if (before >= 0 && before < LANDS + 3.4 && t >= LANDS + 3.4) addRipple(ripples, hit.on, 0.55); // whole again
        for (const r of ripples) r.age = Math.min(RIPPLE_LIFE, r.age + dt);
        const alive = ripples.some((r) => r.age < RIPPLE_LIFE);
        if (swell <= SWELL) swell += dt;
        else if (dt > 0 && !alive && t < 0) swell = 0;
        flow += dt * Math.max(swellRate(swell), t >= 0 ? 0.8 : 0, weave < WEAVE ? 1 : 0, alive ? 0.35 : 0);
        draw(s, weave / WEAVE);
        if (t >= 0 || alive || swell <= SWELL || weave < WEAVE) return true;
        api.wakeIn(params.rest * 1000);
        return false;
      },
      box: (): Rect | null => {
        const s = api.scene();
        if (!s) return null;
        const h = s.dome.r * s.dome.tall * Math.cos(TILT);
        return { left: s.dome.x - s.dome.r, top: s.dome.y - h, width: s.dome.r * 2, height: h };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.dome.x + s.dome.r * 0.42, y: s.dome.y - s.dome.r * 0.62 };
      },
      onPointer: (p) => {
        const s = api.scene();
        const on = s && touched(s, p.x, p.y);
        if (!on) return false;
        // A finger drawn over it leaves rings: one for every stretch, not one for every event.
        const far = Math.hypot(p.x - last.x, p.y - last.y);
        if (p.movedAt - last.when > 420 && far > 14) {
          addRipple(ripples, on, 0.7 + Math.min(0.4, far / 300));
          last = { x: p.x, y: p.y, when: p.movedAt };
        }
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || weave < WEAVE * 0.7) return false;
        return t < 0 ? strikeAt(s, x, y) : touched(s, x, y) !== null;
      },
      onScroll: (dy) => {
        if (Math.abs(dy) > 12 && ripples.every((r) => r.age > 0.7)) addRipple(ripples, [0, 1, 0], 0.5);
      },
      force: { bolt: show(0.15), hole: show(0.75), knit: show(LANDS + 2.1) },
      dispose: () => {
        gl?.dispose();
        ripples = noRipples();
      },
    };
  });
}
