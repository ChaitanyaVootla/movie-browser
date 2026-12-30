import { besideLogo, between, clamp, createRng, randomSeed, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type Rect } from "../kit";
import { createBoxGl, type BoxGl } from "./box-gl";
import { drawCracks, growCracks, type Crack } from "./cracks";
import { paintEngraving } from "./engrave";
import { createPlates, jolt, OVER, SHUT, stepPlates, turnOf, unlock, type Unlock } from "./motion";
import type { RunicBoxParams } from "./params";
import { buildParts } from "./parts";

export interface RunicBoxElements {
  layer: HTMLElement;
  /** Follows the box; its two glows sit behind it. */
  body: HTMLElement;
  halo: HTMLElement;
  box: HTMLCanvasElement;
  sky: HTMLCanvasElement;
}
interface Scene {
  /** The box itself, as seen. */
  rect: Rect;
  /** px per unit of the cube. */
  unit: number;
  /** The canvas is this much wider than the box on every side. */
  margin: number;
  sky: { width: number; height: number };
}
const YAW = -0.62;
const PITCH = 0.44;
/** Height of the turned cube, in units. */
const TALL = 3.06;
const MARGIN = 0.42;

export function runRunicBox(el: RunicBoxElements, params: RunicBoxParams): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(el.layer, (api) => {
    const parts = buildParts(createRng(1984));
    const plates = createPlates(parts);
    const rot = new Float32Array(9);
    const move = styleWriter(el.body, "transform");
    const lit = styleWriter(el.halo, "opacity");
    const skyLit = styleWriter(el.sky, "opacity");
    let gl: BoxGl | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let cracks: Crack[] = [];
    let drawn = 0;
    let show = -1; // seconds since the click
    let turns = 0;
    let yaw = YAW;
    let lean = { x: 0, y: 0 };
    let leak = 1;
    let time = 3;
    let saved = 0;
    let scrolled = 0;
    let idle: { t: number; from: number; to: number; plate: number } | null = null;
    let nextIdle = performance.now() + 2400;
    const seats = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.kind === "plate");

    const draw = (s: Scene, u: Unlock) => {
      if (!gl?.ready) return;
      const px = el.box.width / (s.rect.width + s.margin * 2);
      const t = show;
      turnOf(yaw + lean.x + (t >= 0 ? jolt(t) : 0), PITCH + lean.y, rot);
      gl.draw({ rot, twist: ((turns + u.turn) * Math.PI) / 2, rise: u.rise, eye: [el.box.width / 2, el.box.height / 2, s.unit * px], leak: leak * params.leak, rays: 0.3 + 0.24 * leak, time }, plates.at);
      lit(String(Math.round(clamp(0.3 * leak * params.leak, 0, 1) * 100) / 100));
      move(`translate3d(${s.rect.left - s.margin}px, ${Math.round((s.rect.top - s.margin + (t >= 0 ? jolt(t) * s.unit * 1.4 : 0) + scrolled) * 10) / 10}px, 0)`);
    };
    const REST = unlock(0);
    const arrived = () => {
      const s = api.scene();
      el.body.style.opacity = "1";
      if (!s) return;
      draw(s, REST);
      if (!api.reducedMotion) api.wake();
    };
    const start = (): boolean => {
      const s = api.scene();
      if (!s || !gl?.ready || (show >= 0 && show < SHUT + 0.5)) return false;
      if (show >= 0) turns++;
      show = 0;
      idle = null;
      drawn = 0;
      ctx?.clearRect(0, 0, s.sky.width, s.sky.height);
      const scale = clamp(s.sky.width / 1440, 0.55, 1);
      const x = s.rect.left + s.rect.width * 0.62;
      cracks = growCracks(rng, x, Math.min(s.rect.top + s.rect.height * 0.12, s.sky.height * 0.92), s.sky.width, s.sky.height, scale);
      return true;
    };

    return {
      id: "runic-box",
      place: (ledge) => {
        const at = besideLogo(ledge, { aspect: 1, share: 0.36 * params.size, phonePx: 86 * params.size, gap: 0.045, lift: 0.1 });
        if (!at) return null;
        if (at.mode === "on-logo") at.rect.top = Math.max(4, at.rect.top - at.rect.height * 0.3);
        return {
          rect: at.rect,
          unit: at.rect.height / TALL,
          margin: Math.round(at.rect.height * MARGIN),
          sky: { width: ledge.width, height: Math.round(ledge.height * (ledge.phone ? 0.27 : 0.235)) },
        };
      },
      paint: (s, dpr) => {
        const side = s.rect.width + s.margin * 2;
        sizeGlCanvas(el.box, side, s.rect.height + s.margin * 2, dpr);
        el.body.style.width = `${side}px`;
        el.body.style.height = `${s.rect.height + s.margin * 2}px`;
        ctx = sizeCanvas(el.sky, s.sky.width, s.sky.height, Math.min(dpr, 1.5), 1_600_000)?.ctx ?? null;
        cracks = [];
        const cuts = gl ? null : paintEngraving(() => createRng(77));
        if (cuts) gl = createBoxGl(el.box, cuts, parts, arrived);
      },
      still: (s) => draw(s, REST),
      frame: (now, passed) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        saved += passed;
        // The slow turn at half the rate; hands and the unlocking at full.
        const p = api.pointer();
        if (saved < (show >= 0 || p ? 0.012 : 0.03)) return true;
        const dt = Math.min(saved, 0.05);
        saved = 0;
        time += dt;
        const middle = { x: s.rect.left + s.rect.width / 2, y: s.rect.top + s.rect.height / 2 };
        const reach = p ? { x: (p.x - middle.x) / s.unit, y: (middle.y - p.y) / s.unit } : null;
        const near = !!reach && Math.hypot(reach.x, reach.y) < 3.6;

        if (show >= 0) show += dt;
        if (show >= OVER) {
          show = -1;
          turns = (turns + 1) % 4;
          nextIdle = now + 5000;
        }
        const u = show >= 0 ? unlock(show) : REST;
        const to = u.leak + (near && show < 0 ? 0.45 : 0);
        leak += (to - leak) * (1 - Math.exp(-dt * (show >= 0 ? 16 : 4)));
        if (ctx && show >= 0 && u.run > drawn) {
          drawCracks(ctx, cracks, drawn, u.run);
          drawn = u.run;
        }
        skyLit(String(Math.round(u.sky * (0.86 + 0.14 * Math.sin(show * 34)) * 100) / 100));

        if (!idle && show < 0 && !near && now > nextIdle) {
          idle = { t: 0, from: yaw, to: yaw + Math.PI / 2, plate: seats[Math.floor(rng() * seats.length)].i };
          nextIdle = now + between(rng, 10500, 15000);
        }
        if (idle) {
          idle.t += dt / 3.2;
          const k = clamp(idle.t, 0, 1);
          yaw = idle.from + (idle.to - idle.from) * k * k * (3 - 2 * k);
          if (k >= 1) idle = null;
        }
        const wantX = near && reach ? clamp(reach.x * 0.09, -0.24, 0.24) : 0;
        const wantY = near && reach ? clamp(-reach.y * 0.07, -0.16, 0.16) : 0;
        const k = 1 - Math.exp(-dt * 3.4);
        lean = { x: lean.x + (wantX - lean.x) * k, y: lean.y + (wantY - lean.y) * k };
        scrolled *= Math.exp(-dt * 3.2);
        if (Math.abs(scrolled) < 0.1) scrolled = 0;
        turnOf(yaw + lean.x, PITCH + lean.y, rot);
        let speed = 0;
        for (let i = 0; i < 2; i++) speed = stepPlates(plates, rot, dt / 2, near && show < 0 ? reach : null, u.open, idle ? { i: idle.plate, k: idle.t } : null);
        draw(s, u);
        const moving = show >= 0 || !!idle || speed > 0.004 || Math.abs(to - leak) > 0.01 || Math.hypot(wantX - lean.x, wantY - lean.y) > 0.002 || scrolled !== 0;
        if (!moving) api.wakeIn(Math.max(60, nextIdle - now));
        return moving;
      },
      box: () => api.scene()?.rect ?? null,
      onPointer: (p) => {
        const s = api.scene();
        return !!s && Math.hypot(p.x - s.rect.left - s.rect.width / 2, p.y - s.rect.top - s.rect.height / 2) < s.unit * 4.4;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || x < s.rect.left || y < s.rect.top || x > s.rect.left + s.rect.width || y > s.rect.top + s.rect.height) return false;
        return start();
      },
      onScroll: (dy) => {
        scrolled = clamp(scrolled + dy * 0.1, -16, 16);
      },
      force: { unlock: () => start() && api.wake() },
      dispose: () => gl?.dispose(),
    };
  });
}
