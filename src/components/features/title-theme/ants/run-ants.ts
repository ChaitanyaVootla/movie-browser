import { clamp, createRng, randomSeed, runProp, sizeCanvas, smoothstep, type Point, type Rect } from "../kit";
import { createColony, FLIGHT, putDown, restLeft, scatter, shake, stepColony, type Ant, type Colony } from "./motion";
import { createAnts, drawAnt, type AntSprites } from "./paint-ant";
import { paintCube, paintRoot } from "./paint-ground";
import type { AntsParams } from "./params";
import { buildTrail, nearestOnTrail, rootShape, stanceAt, type RootShape, type Trail } from "./trail";

interface Scene {
  trail: Trail;
  root: RootShape;
  /** One ant's length, px. */
  body: number;
  /** The canvases' box. */
  box: Rect;
  /** Above this the road is dark. */
  fadeTop: number;
  phone: boolean;
}
export interface AntsParts {
  layer: HTMLElement;
  ground: HTMLCanvasElement;
  ants: HTMLCanvasElement;
  params: AntsParams;
}
/** The colony is drawn below the screen's rate (ants are jerky by nature): slower still while it only walks. */
const DRAW_MS = 30;
const CALM_MS = 40;

export function runAnts({ layer, ground, ants: canvas, params }: AntsParts): () => void {
  const seed = randomSeed();
  const rng = createRng(seed ^ 77);
  return runProp<Scene>(layer, (api) => {
    let colony: Colony | null = null;
    let made = "";
    let ctx: CanvasRenderingContext2D | null = null;
    let art: { worker: AntSprites; winged: AntSprites; cubes: HTMLCanvasElement[]; shadow: HTMLCanvasElement } | null = null;
    let dpr = 1;
    let drawnAt = 0;
    let sleptAt = 0;
    let time = 0;
    let dirty: Rect[] = [];

    const drawAll = (s: Scene, c: Colony) => {
      if (!ctx || !art) return;
      const g = ctx;
      const { body: L, trail, box } = s;
      g.setTransform(1, 0, 0, 1, 0, 0);
      for (const r of dirty) g.clearRect(r.left, r.top, r.width, r.height);
      dirty = [];
      const touch = (x: number, y: number, r: number) => {
        const left = Math.floor((x - r) * dpr);
        const top = Math.floor((y - r) * dpr);
        dirty.push({ left, top, width: Math.ceil(r * 2 * dpr) + 1, height: Math.ceil(r * 2 * dpr) + 1 });
      };
      const alphaAt = (at: number, y: number) => smoothstep(0, 1.3, at) * smoothstep(s.fadeTop - 30, s.fadeTop + 24, y) * smoothstep(c.length + 0.6, c.length - 0.4, at);
      const drawOne = (a: Ant) => {
        if (a.state === "away" || !art) return;
        const p = stanceAt(trail, a.s * L, L * a.size);
        const scale = a.size;
        if (a.state === "fly") {
          const k = a.t / FLIGHT;
          const x = p.x - box.left + s.body * (10 * k * k + 1.2 * Math.sin(a.t * 5) * k);
          const y = p.y - box.top - s.body * (3.4 * Math.sin(Math.min(1, k * 1.25) * 1.9) + 0.4 * Math.sin(a.t * 9));
          drawAnt(g, art.winged, { x, y, angle: -0.35 + 0.2 * Math.sin(a.t * 6), face: 1, phase: 0, feel: 0.5, scale, time, beat: Math.floor(time * 24) % 2, alpha: smoothstep(1, 0.72, k) });
          return touch(x, y, L * scale * 1.35);
        }
        const [x, y] = [p.x - box.left, p.y - box.top];
        const alpha = alphaAt(a.s, p.y);
        if (alpha <= 0.01) return;
        if (a.s * L < trail.root - L * 0.3) {
          const [cos, sin] = [Math.cos(p.angle), Math.sin(p.angle)];
          g.globalAlpha = 0.36 * alpha;
          g.setTransform(cos * scale, sin * scale, -sin * scale, cos * scale, x * dpr, y * dpr);
          g.drawImage(art.shadow, -art.shadow.width / 2, -art.shadow.height * 0.32);
          g.globalAlpha = 1;
        }
        drawAnt(g, a.winged ? art.winged : art.worker, { x, y, angle: p.angle, face: a.face, phase: a.phase, feel: a.feel, scale, time: time + a.phase * 3, alpha });
        touch(x, y, L * scale * 1.15);
      };
      for (const a of c.ants) if (a.dir < 0 && !a.cube) drawOne(a);
      for (const a of c.ants) if (a.dir > 0 && !a.cube) drawOne(a);
      c.cubes.forEach((k) => {
        const p = stanceAt(trail, clamp(k.s, 0, c.length) * L, L);
        const sprite = art?.cubes[k.gift ? 1 : 0];
        if (!sprite) return;
        const up = (k.h + 0.28) * L;
        const x = p.x - box.left + Math.sin(p.angle) * up;
        const y = p.y - box.top - Math.cos(p.angle) * up;
        const tilt = p.angle + (k.state === "carried" ? 0.09 * Math.sin(k.s * 9) : k.vh * 0.05);
        g.setTransform(Math.cos(tilt), Math.sin(tilt), -Math.sin(tilt), Math.cos(tilt), x * dpr, y * dpr);
        g.globalAlpha = alphaAt(k.s, p.y);
        g.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
        g.globalAlpha = 1;
        touch(x, y, L * 0.6);
      });
      for (const a of c.ants) if (a.cube) drawOne(a);
    };
    const alongAt = (s: Scene, p: Point) => {
      const n = nearestOnTrail(s.trail, p);
      return { s: n.s / s.body, d: n.d };
    };

    return {
      id: "ants",
      place: (ledge) => {
        const ink = ledge.ink ?? { left: ledge.width * 0.05, top: ledge.height * 0.4, width: ledge.width * 0.3, height: ledge.height * 0.2 };
        const body = (ledge.phone ? 24 : clamp(ledge.height * 0.08, 32, 56)) * params.size;
        const right = ink.left + ink.width;
        const corner = ledge.tops ? ink.top + firstTop(ledge.tops, 0.93) * (ink.width / ledge.tops.length) : ink.top + ink.height * 0.05;
        const root = rootShape(right, corner, ledge.phone ? 0.6 : clamp(corner / 165, 0.6, 1.3), ledge.width - right - 6, body * (ledge.phone ? 0.22 : 0.245));
        const trail = buildTrail(ink, ledge.tops, root, body);
        const left = Math.max(0, ink.left - body * 1.6);
        const box = { left, top: 0, width: Math.min(ledge.width, right + 170) - left, height: Math.min(ledge.height, ink.top + ink.height + body) };
        return { trail, root, body, box, fadeTop: ledge.phone ? corner - 84 : Math.min(78, corner * 0.45), phone: ledge.phone };
      },
      paint: (s, wanted) => {
        const key = `${s.trail.length}|${s.body}`;
        if (!colony || key !== made) {
          colony = createColony(s.trail.length / s.body, params.crowd, api.reducedMotion ? 5 : seed);
          made = key;
        }
        for (const el of [ground, canvas]) {
          el.style.left = `${s.box.left}px`;
          el.style.top = `${s.box.top}px`;
        }
        const g = sizeCanvas(ground, s.box.width, s.box.height, wanted);
        if (g) {
          const shift = { ...s.root, line: s.root.line.map((p) => ({ x: p.x - s.box.left, y: p.y - s.box.top })) };
          paintRoot(g.ctx, shift, g.size.dpr, s.fadeTop - s.box.top);
        }
        const sized = sizeCanvas(canvas, s.box.width, s.box.height, wanted);
        ctx = sized?.ctx ?? null;
        dpr = sized?.size.dpr ?? 1;
        dirty = [];
        art = { worker: createAnts(s.body, dpr, false), winged: createAnts(s.body, dpr, true), cubes: [paintCube(s.body * 0.44, dpr, 3), paintCube(s.body * 0.5, dpr, 11)], shadow: footShadow(s.body, dpr) };
        drawAll(s, colony);
      },
      still: (s) => {
        if (colony) drawAll(s, colony);
      },
      frame: (now) => {
        const s = api.scene();
        if (!s || !colony) return false;
        if (sleptAt) {
          colony.spell -= (now - sleptAt) / 1000;
          sleptAt = 0;
          drawnAt = now - 16;
        }
        const calm = colony.cubes.length < 2 && !colony.ants.some((a) => a.state === "flee" || a.state === "fly");
        if (now - drawnAt < (calm ? CALM_MS : DRAW_MS)) return true;
        const dt = Math.min(0.05, (now - drawnAt) / 1000);
        drawnAt = now;
        time += dt;
        const moving = stepColony(colony, dt);
        drawAll(s, colony);
        if (moving) return true;
        sleptAt = now;
        // Between walks one of them strokes its antennae.
        const left = restLeft(colony) * 1000;
        const sooner = 700 + rng() * 1200;
        if (left > sooner + 400) colony.ants[Math.floor(rng() * colony.ants.length)].feel = 1;
        api.wakeIn(Math.min(left, sooner));
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const xs = s.trail.x;
        const from = Math.floor(s.trail.length * 0.3);
        let [top, bottom] = [Infinity, 0];
        for (let i = from; i <= s.trail.length; i += 4) {
          top = Math.min(top, s.trail.y[i]);
          bottom = Math.max(bottom, s.trail.y[i]);
        }
        top = Math.max(top, s.fadeTop - 20);
        return { left: xs[from], top, width: xs[s.trail.length] - xs[from], height: bottom - top };
      },
      clickAt: () => {
        const s = api.scene();
        return s ? { x: s.trail.x[Math.floor(s.trail.root * 0.62)], y: s.trail.y[Math.floor(s.trail.root * 0.62)] - s.body } : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !colony) return false;
        const near = alongAt(s, p);
        if (near.d > s.body * 1.9) return false;
        return scatter(colony, near.s, 2.3);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !colony) return false;
        const near = alongAt(s, { x, y });
        if (near.d > s.body * 2.4) return false;
        const at = Math.min(near.s, s.trail.root / s.body - 2);
        return putDown(colony, at, clamp(near.d / s.body, 1.2, 3));
      },
      onScroll: () => {
        if (colony) shake(colony);
      },
    };
  });
}

/** The letters' level near the right end (share of the width). */
function firstTop(tops: Float32Array, from: number): number {
  let y = Infinity;
  for (let i = Math.floor(tops.length * from); i < tops.length; i++) y = Math.min(y, tops[i]);
  return Number.isFinite(y) ? y : 0;
}
function footShadow(L: number, dpr: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.ceil(L * dpr * 1.1);
  c.height = Math.ceil(L * dpr * 0.24);
  const g = c.getContext("2d");
  if (!g) return c;
  g.scale(c.width / 2, c.height / 2);
  const r = g.createRadialGradient(1, 1, 0, 1, 1, 1);
  r.addColorStop(0, "rgba(20,12,4,0.8)");
  r.addColorStop(0.5, "rgba(20,12,4,0.34)");
  r.addColorStop(1, "rgba(20,12,4,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 2, 2);
  return c;
}
