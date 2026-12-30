import { besideLogo, createGlProp, ledgeLevel, normalize3, rotation, runProp, sizeGlCanvas, springAtRest, stepPendulum, stepSpring, styleWriter, type GlProp, type Rect, type Spring } from "../kit";
import { CASE_FRAGMENT } from "./case.glsl";
import { BEAT, beat, fear, fit, FIT, type Fear } from "./motion";
import type { LocketParams } from "./params";
import { SMOKE_FRAGMENT } from "./smoke.glsl";
import { BODY, CAM, HANG, SMOKE, VIEW } from "./space";

interface Scene {
  /** Where the chain hangs from, layer px. */
  hook: { x: number; y: number };
  /** Px per unit. */
  unit: number;
}
export interface LocketParts {
  layer: HTMLElement;
  /** Everything that swings, turning about the hook. */
  body: HTMLElement;
  metal: HTMLCanvasElement;
  smoke: HTMLCanvasElement;
  params: LocketParams;
}
/** The beam in the still: cold, from the right and a little behind; a trace of lamp in the shadow side. */
const LIGHT = { uKeyDir: normalize3([0.66, 0.42, 0.52]), uKey: [0.92, 1.0, 1.0], uFill: [0.05, 0.056, 0.058], uRim: [0.2, 0.36, 0.42] };
const REST = { yaw: -0.36, pitch: 0.1 };
const GRAVITY = 2100;

export function runLocket({ layer, body, metal, smoke, params }: LocketParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const swing: Spring = { x: 0, v: 0 };
    const yaw: Spring = { x: 0, v: 0 };
    const move = styleWriter(body, "transform");
    const showSmoke = styleWriter(smoke, "visibility");
    let scared: Fear = { side: 1, near: 0 };
    let gold: GlProp | null = null;
    let dark: GlProp | null = null;
    let drawn = "";
    let t = -1;
    let pulse = -1;
    let flow = 0;

    const at = (to: number) => {
      t = flow = to;
      api.wake();
    };
    /** The case's middle in layer px, as it hangs now. */
    const middle = (s: Scene) => ({ x: s.hook.x - Math.sin(swing.x) * HANG * s.unit, y: s.hook.y + Math.cos(swing.x) * HANG * s.unit });
    const draw = (moving: boolean) => {
      const f = fit(t);
      const b = beat(pulse);
      const turn = REST.yaw + yaw.x - 0.42 * f.turn;
      const lid = f.open + 0.012 * b;
      const key = [turn.toFixed(3), lid.toFixed(4), b.toFixed(2), moving ? 0 : 1].join();
      if (key !== drawn) {
        drawn = key;
        gold?.draw({ uRot: rotation(turn, REST.pitch), uOpen: lid, uBeat: b, uFine: moving ? 0 : 1 });
      }
      showSmoke(f.out > 0.002 ? "visible" : "hidden");
      if (f.out > 0.002) dark?.draw({ uFlow: flow, uOut: f.out, uPull: f.pull });
    };
    const put = (s: Scene) => {
      const f = fit(t);
      const b = beat(pulse);
      const shake = f.shake * Math.sin(t * 61) * 0.012;
      move(`translate3d(${s.hook.x.toFixed(2)}px,${s.hook.y.toFixed(2)}px,0) rotate(${(swing.x + shake).toFixed(4)}rad) scale(${(1 - 0.05 * scared.near + 0.007 * b).toFixed(4)})`);
    };

    return {
      id: "locket",
      place: (ledge) => {
        const usual = besideLogo(ledge, { aspect: BODY.w / BODY.h, share: 0.234 * params.size, phonePx: 68 * params.size });
        const unit = usual.rect.height / BODY.h;
        const ink = ledge.ink;
        if (!ink) return { hook: { x: usual.rect.left + usual.rect.width / 2, y: usual.rect.top }, unit };
        // Over the tip of the last letter.
        const right = ink.left + ink.width;
        const y = ledgeLevel(ledge.tops, ink, right - ink.width * 0.022, right - 1, 0.3) ?? ink.top + ink.height * 0.25;
        return { hook: { x: right + (ledge.phone ? 11 : 9), y: y + 0.02 * unit }, unit };
      },
      paint: (s, dpr) => {
        // Both canvases hang in the body, whose origin is the hook.
        const u = s.unit;
        metal.style.left = `${(-VIEW.w / 2) * u}px`;
        metal.style.top = `${(HANG - VIEW.y - VIEW.h / 2) * u}px`;
        smoke.style.left = `${(SMOKE.x - SMOKE.size / 2) * u}px`;
        smoke.style.top = `${(HANG - SMOKE.y - SMOKE.size / 2) * u}px`;
        sizeGlCanvas(metal, VIEW.w * u, VIEW.h * u, dpr);
        sizeGlCanvas(smoke, SMOKE.size * u, SMOKE.size * u, Math.min(1, dpr));
        gold ??= createGlProp(metal, CASE_FRAGMENT, { ...LIGHT, uCam: CAM, uOpen: 0, uBeat: 0 });
        dark ??= createGlProp(smoke, SMOKE_FRAGMENT, { uOut: 0, uPull: 0 });
        dark?.draw({ uFlow: 0, uOut: 0, uPull: 0 }); // an empty frame, so the first click does not wait for the shader
        drawn = "";
        draw(false);
        put(s);
      },
      still: (s) => {
        put(s);
        draw(false);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const before = t;
        if (t >= 0) t = t + dt >= FIT ? -1 : t + dt;
        if (before >= 0 && before < 0.46 && t >= 0.46) swing.v += 1.5;
        if (before >= 0 && before < 3.2 && t >= 3.2) swing.v -= 1.9; // it snaps shut
        flow += dt;
        // The heart. Fast while it is open.
        if (pulse >= 0) pulse = pulse + dt > BEAT ? -1 : pulse + dt;
        else if (dt > 0) pulse = 0;
        const p = api.pointer();
        const mid = middle(s);
        scared = p && t < 0 ? fear(scared, (p.x - mid.x) / s.unit, (p.y - mid.y) / s.unit) : { ...scared, near: 0 };
        if (scared.near > 0) stepSpring(swing, scared.side * 0.3 * scared.near, dt, 2.1, 0.85);
        else stepPendulum(swing, dt, HANG * s.unit, GRAVITY, 1.5);
        stepSpring(yaw, -scared.side * 0.62 * scared.near, dt, 1.7, scared.near > 0 ? 0.8 : 0.3);
        const lean = scared.side * 0.3 * scared.near;
        const moving = t >= 0 || !springAtRest(swing, lean, 0.0015) || !springAtRest(yaw, -scared.side * 0.62 * scared.near, 0.002);
        draw(moving);
        put(s);
        if (moving || pulse >= 0) return true;
        api.wakeIn(Math.max(60, 60_000 / params.pulse - BEAT * 1000));
        return false;
      },
      box: (): Rect | null => {
        const s = api.scene();
        return s && { left: s.hook.x - (BODY.w / 2) * s.unit, top: s.hook.y, width: BODY.w * s.unit, height: BODY.h * s.unit };
      },
      clickAt: () => {
        const s = api.scene();
        return s && middle(s);
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const m = middle(s);
        return Math.hypot(p.x - m.x, p.y - m.y) < s.unit * 2.4 || scared.near > 0;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        // It flinches from the hand: count a click where it hung a moment ago too.
        const reach = s.unit * 0.95 + 8;
        const m = middle(s);
        const inside = Math.hypot(x - m.x, y - m.y) < reach || Math.hypot(x - s.hook.x, y - s.hook.y - HANG * s.unit) < reach;
        if (inside && t < 0) t = 0;
        return inside;
      },
      onScroll: (dy) => {
        swing.v = Math.max(-2.4, Math.min(2.4, swing.v + dy * 0.012));
      },
      force: { open: () => at(0.75), burst: () => at(1.8), pull: () => at(2.6) },
      dispose: () => {
        gold?.dispose();
        dark?.dispose();
      },
    };
  });
}
