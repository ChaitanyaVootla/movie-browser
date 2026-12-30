import { PAINTED_ONCE, clamp, createRng, ledgeLevel, randomSeed, runProp, sizeCanvas, smoothstep, stepPendulum, styleWriter, type Point, type Rect, type Spring } from "../kit";
import { coilTurns, createLine, drag, GLINT, gust, knock, PULL, pullTaut, shed, slices, stepLine, stepMotes, type CoilShape, type Line, type Mote } from "./motion";
import { drawCoil, drawEnd, drawGlow, drawHitch, drawLetterLight, drawMotes, drawRope, GAP, GLOW_DPR, heat, type Flare } from "./paint-rope";
import type { LassoParams } from "./params";
import { createRopeArt, type RopeArt } from "./rope-art";

interface Scene {
  /** The hitch on the last letter's stem. */
  tie: Point;
  /** Where the other end leaves the frame. */
  held: Point;
  r: number;
  stem: number;
  slack: number;
  tail: number;
  coil: CoilShape;
  /** Radius of the light on the letter. */
  glow: number;
  /** The canvas's box. */
  box: Rect;
}
export interface LassoParts {
  layer: HTMLElement;
  /** The cord's light on the letter: at rest, and when it flares. */
  light: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  /** The soft light round the cord. */
  glow: HTMLCanvasElement;
  /** The hanging coil turns as one piece: its glow, itself, and itself aglow. */
  coil: HTMLElement;
  coilGlow: HTMLCanvasElement;
  coilCord: HTMLCanvasElement;
  coilLight: HTMLCanvasElement;
  rope: HTMLCanvasElement;
  /** The knot on the letter: painted once, over the rope. */
  hitch: HTMLCanvasElement;
  hitchLight: HTMLCanvasElement;
  params: LassoParams;
}
/** Least time between drawings while it sways, and while a hand drags it. The snap is drawn at the full rate. */
const CALM_MS = 30;
const HELD_MS = 19;

/** The coil never swings far over what stands left of it. */
const SWING = { left: 0.2, right: 0.75 };

export function runLasso(parts: LassoParts): () => void {
  const { layer, rope: canvas, hitch, params } = parts;
  const rng = createRng(randomSeed());
  const turnCoil = styleWriter(parts.coil, "transform");
  const flashTo = styleWriter(parts.flash, "opacity");
  const coilTo = styleWriter(parts.coilLight, "opacity");
  const knotTo = styleWriter(parts.hitchLight, "opacity");
  return runProp<Scene>(layer, (api) => {
    let line: Line | null = null;
    let made = "";
    let art: RopeArt | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let glowCtx: CanvasRenderingContext2D | null = null;
    let motes: Mote[] = [];
    const swing: Spring = { x: 0.03, v: 0 };
    let drawnAt = 0;
    let snapped = true;
    let nextGust = performance.now() + 3200;

    const draw = (s: Scene, l: Line) => {
      if (!ctx || !art) return;
      const o = { x: s.box.left, y: s.box.top };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const list = slices(l.nodes, GAP);
      const flare = flareAt(l.pull, list[list.length - 1].s);
      if (glowCtx) {
        glowCtx.setTransform(1, 0, 0, 1, 0, 0);
        glowCtx.clearRect(0, 0, parts.glow.width, parts.glow.height);
        drawGlow(glowCtx, art, list, o, flare);
      }
      drawRope(ctx, art, list, o, flare);
      const tail = slices(l.tail, GAP);
      const hot = l.pull < 2.4 ? smoothstep(0.02, 0.26, l.pull) * (1 - smoothstep(0.5, 1.9, l.pull)) : 0;
      drawRope(ctx, art, tail, o);
      drawEnd(ctx, art, tail[tail.length - 1], o);
      if (hot > 0.03) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = hot;
        drawRope(ctx, art, tail, o);
        drawEnd(ctx, art, tail[tail.length - 1], o);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      drawMotes(ctx, art, motes, o);
      flashTo(hot.toFixed(2));
      knotTo(hot.toFixed(2));
      coilTo((hot * 0.9).toFixed(2));
      turnCoil(`rotate(${(-swing.x).toFixed(4)}rad)`);
    };
    const nearCoil = (s: Scene, p: Point) => Math.max(0, Math.hypot((p.x - s.coil.top.x) / s.coil.width, (p.y - s.coil.top.y - s.coil.height / 2) / s.coil.height) - 0.5) * s.coil.width;
    const near = (s: Scene, l: Line, p: Point) => Math.min(nearCoil(s, p), ...[...l.nodes, ...l.tail].map((n) => Math.hypot(n.x - p.x, n.y - p.y)));

    return {
      id: "lasso",
      place: (ledge) => {
        const ink = ledge.ink ?? { left: ledge.width * 0.05, top: ledge.height * 0.45, width: ledge.width * 0.3, height: 40 };
        const cap = ink.width * params.cap;
        const right = ink.left + ink.width;
        const top = ledgeLevel(ledge.tops, ink, right - cap * 0.3, right, 0.1) ?? ink.top + ink.height * 0.2;
        const r = (ledge.phone ? 2.6 : clamp(ledge.height * 0.0083, 3.8, 6)) * params.size;
        const stem = cap * 0.17;
        const tie = { x: right - stem / 2, y: top + cap * 0.6 };
        const held = { x: Math.min(right + (ledge.phone ? 48 : ledge.height * 0.31), ledge.width - r * 2), y: -r * 5 };
        const box = { left: tie.x - 60, top: 0, width: Math.min(ledge.width, held.x + 60) - tie.x + 60, height: Math.min(ledge.height, tie.y + (ledge.phone ? 90 : 230)) };
        const height = cap * (ledge.phone ? 2.25 : 2.85);
        const coil = { top: { x: tie.x + r * 1.6, y: tie.y + r * 0.9 }, width: height * 0.66, height, turns: ledge.phone ? 3 : 4 };
        return { tie, held, r, stem, slack: params.slack * (ledge.phone ? 0.42 : 1), tail: cap * (ledge.phone ? 1.05 : 1.15), coil, glow: cap * 2.7, box };
      },
      paint: (s, wanted) => {
        const key = [s.tie.x, s.tie.y, s.held.x, s.slack].map(Math.round).join();
        if (!line || key !== made) {
          line = createLine(s.tie, s.held, s.slack, s.tail);
          made = key;
        }
        canvas.style.left = `${s.box.left}px`;
        canvas.style.top = `${s.box.top}px`;
        const sized = sizeCanvas(canvas, s.box.width, s.box.height, wanted);
        ctx = sized?.ctx ?? null;
        art = createRopeArt(s.r, sized?.size.dpr ?? wanted);
        glowCtx = placed(parts.glow, { x: s.box.left, y: s.box.top }, s.box.width, s.box.height, GLOW_DPR);
        const at = { x: s.tie.x - s.r * 6, y: s.tie.y - s.r * 5 };
        for (const c of [hitch, parts.hitchLight, parts.light, parts.flash, parts.coilGlow, parts.coilCord, parts.coilLight]) c.getContext("2d", PAINTED_ONCE);
        for (const c of [hitch, parts.hitchLight]) {
          const knot = placed(c, at, s.r * 12, s.r * 10, wanted);
          if (knot) drawHitch(knot, art, s.tie.x, s.tie.y, s.stem, at);
          if (knot && c === parts.hitchLight) heat(knot);
        }
        for (const c of [parts.light, parts.flash]) {
          const g = placed(c, { x: s.tie.x - s.glow, y: s.tie.y - s.glow }, s.glow * 2, s.glow * 2, wanted);
          if (g) drawLetterLight(g, art.dpr, s.glow);
        }
        const room = s.r * 9;
        const corner = { x: s.coil.top.x - s.coil.width / 2 - room, y: s.coil.top.y - room };
        parts.coil.style.transformOrigin = `${s.coil.top.x}px ${s.coil.top.y}px`;
        for (const c of [parts.coilGlow, parts.coilCord, parts.coilLight]) {
          const g = placed(c, corner, s.coil.width + room * 2, s.coil.height + room * 2, c === parts.coilGlow ? GLOW_DPR : wanted);
          if (g && c === parts.coilGlow) for (const turn of coilTurns(s.coil, GAP)) drawGlow(g, art, turn, corner, null, 1.1 / s.coil.turns);
          else if (g) drawCoil(g, art, s.coil, corner);
          if (g && c === parts.coilLight) heat(g);
        }
        draw(s, line);
      },
      still: (s) => {
        if (line) draw(s, line);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !line) return false;
        if (now > nextGust) {
          if (line.pull > PULL.end + 1) gust(line, (rng() > 0.3 ? -1 : 1) * (130 + 170 * rng()));
          nextGust = now + 13000 + 9000 * rng();
        }
        const p = api.pointer();
        const held = p && now - p.movedAt < 500 && line.pull > PULL.end ? drag(line, p, s.r * 11, 0.16) : false;
        stepPendulum(swing, dt, s.coil.height * 0.62, 1500, 2.3, line.gust < 1.5 ? (line.gustForce / 60) * Math.sin((line.gust / 1.5) * Math.PI) ** 2 : 0);
        if (swing.x < -SWING.left || swing.x > SWING.right) {
          swing.x = clamp(swing.x, -SWING.left, SWING.right);
          swing.v *= -0.25;
        }
        const swings = Math.abs(swing.v) > 0.05 || Math.abs(swing.x) > 0.012;
        const moving = stepLine(line, dt) || held || motes.length > 0 || swings || line.pull < 2.5;
        if (!snapped && line.pull > PULL.taut) {
          snapped = true;
          motes = shed(line.nodes, 18, rng);
          knock(line, 260, -160);
          swing.v += 2.6;
        }
        if (motes.length) motes = stepMotes(motes, dt);
        const calm = line.pull > GLINT.to && !held;
        if (!moving || now - drawnAt >= (calm ? CALM_MS : held || line.pull > 0.5 ? HELD_MS : 0)) {
          drawnAt = now;
          draw(s, line);
        }
        if (!moving) api.wakeIn(Math.max(60, nextGust - now));
        return moving;
      },
      box: () => {
        const s = api.scene();
        if (!s || !line) return null;
        const xs = line.nodes.map((n) => n.x);
        const bottom = Math.max(s.coil.top.y + s.coil.height, ...line.nodes.map((n) => n.y));
        const [left, right] = [Math.min(...xs) - s.r, Math.max(...xs) + s.r];
        return { left, top: 0, width: right - left, height: bottom + s.r };
      },
      clickAt: () => {
        const n = line?.nodes[Math.floor((line.nodes.length - 1) * 0.42)];
        return n ? { x: n.x, y: n.y } : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !line || near(s, line, p) > s.r * 11) return false;
        if (nearCoil(s, p) < s.r * 3) swing.v += clamp(p.vx * 0.0012, -0.5, 0.5);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !line || near(s, line, { x, y }) > Math.max(20, s.r * 5)) return false;
        if (pullTaut(line)) snapped = false;
        return true;
      },
      onScroll: (dy) => {
        if (line) knock(line, clamp(dy * 1.6, -70, 70), clamp(-dy * 2, -90, 90));
        swing.v += clamp(dy * 0.012, -0.5, 0.5);
      },
    };
  });
}
/** Where the light is `t` seconds after the pull, on a cord `length` px long. */
function flareAt(t: number, length: number): Flare | null {
  const k = (t - GLINT.from) / (GLINT.to - GLINT.from);
  if (k <= 0 || t > GLINT.to + 0.9) return null;
  return { at: k ** 1.4 * length, reach: length * 0.3, heat: smoothstep(0, 0.3, k) * (1 - smoothstep(GLINT.to, GLINT.to + 0.9, t)) };
}
/** Puts a canvas at `at` in the hero and sizes it. */
function placed(canvas: HTMLCanvasElement, at: Point, width: number, height: number, dpr: number): CanvasRenderingContext2D | null {
  canvas.style.left = `${at.x}px`;
  canvas.style.top = `${at.y}px`;
  return sizeCanvas(canvas, width, height, dpr)?.ctx ?? null;
}
