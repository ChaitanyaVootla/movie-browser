import { backdropPoint, besideLogo, clamp, clearOf, createRng, faceCircles, lerp, measureBackdrop, NAVBAR_PX, randomSeed, runProp, sizeCanvas, stepSpring, styleWriter, type Circle, type FaceSpot, type LogoLedge, type Rect, type Spring } from "../kit";
import { crumb, paintDust, puff, stepDust, type Mote } from "./dust";
import type { Pen } from "./letters";
import { trace } from "./lines";
import { MARGIN, paintBoard, paintChalk, paintDusk, paintEraser, slateOf } from "./paint-board";
import type { ChalkboardParams } from "./params";
import { createScribe, eraserAt, LIFT_SECONDS, mend, smudge, stepScribe, wipeAll, type Scribe } from "./scribe";
import { createChalk, type Chalk } from "./slate";

interface Scene {
  /** The frame's outer box. */
  body: Rect;
  rows: number;
  /** How dark the logo's side of the wall is, 0..1. */
  dusk: number;
}
export interface ChalkboardParts {
  layer: HTMLElement;
  board: HTMLElement;
  wood: HTMLCanvasElement;
  chalk: HTMLCanvasElement;
  eraser: HTMLCanvasElement;
  stick: HTMLCanvasElement;
  dust: HTMLCanvasElement;
  params: ChalkboardParams;
}
const ASPECT = 1.68;
/** The family in the still. */
const FACES: readonly FaceSpot[] = [
  [0.565, 0.27, 0.075],
  [0.59, 0.5, 0.075],
  [0.745, 0.36, 0.095],
  [0.89, 0.3, 0.08],
  [0.91, 0.53, 0.075],
];
/** The stick leans the way a left-hander holds it. */
const HELD = 2.2;
const LYING = Math.PI;

/** `place`, off the family: where they sit beside the title it hangs on the wall over the title, left of them. */
function placeClear(ledge: LogoLedge, section: HTMLElement, origin: DOMRect, size: number): Scene | null {
  const usual = place(ledge, section, origin, size);
  const faces: Circle[] = faceCircles(section, origin, FACES);
  if (!usual || clearOf(usual.body, faces) || !ledge.ink) return usual;
  const end = Math.min(...faces.map((f) => f.x - f.r)) - 10;
  const w = Math.min(230 * size, end - 16);
  const h = w / ASPECT;
  const roof = NAVBAR_PX + 4 + h * MARGIN.top;
  const body = snap({ left: Math.max(16, (end - w) / 2), top: clamp((roof + ledge.ink.top - h) / 2, roof, Math.max(roof, ledge.ink.top - h * 1.1)), width: w, height: h });
  return h >= 70 && clearOf(body, [...faces, ledge.ink]) ? { ...usual, body } : null;
}
function place(ledge: LogoLedge, section: HTMLElement, origin: DOMRect, size: number): Scene | null {
  const ink = ledge.ink ?? { left: ledge.width * 0.05, top: ledge.height * 0.3, width: ledge.width * 0.28, height: ledge.height * 0.3 };
  const start = ink.left + ink.width;
  // The free wall ends at the purple lamp.
  const b = measureBackdrop(section, origin);
  const lamp = b ? backdropPoint(b, 0.43, 0.3).x : ledge.width * (ledge.phone ? 0.43 : 0.62);
  if (ledge.phone) {
    // The picture is above the title here: it hangs on the empty wall, left of the lamp.
    const w = Math.min(148 * size, lamp - 26);
    const h = w / ASPECT;
    if (h < 50) return { body: snap(besideLogo(ledge, { aspect: ASPECT, phonePx: 72 }).rect), rows: 6, dusk: 0 };
    const top = clamp((ink.top - h) * 0.42, h * MARGIN.top + 6, Math.max(h * MARGIN.top + 6, ink.top - h * 1.15));
    return { body: snap({ left: (lamp - w) * 0.5, top, width: w, height: h }), rows: 6, dusk: 0 };
  }
  // Between the navbar and the tagline (its last words reach under the board on short windows).
  const [roof, foot] = [NAVBAR_PX + 8, ink.top + ink.height + ledge.height * 0.03];
  let h = clamp(ledge.height * 0.34 * size, 90, Math.max(90, Math.min(340, (foot - roof) / (1.06 + MARGIN.top))));
  const free = Math.max(150, Math.min(lamp, ledge.width - 24) - start);
  const w = Math.min(h * ASPECT, free * 0.86);
  h = w / ASPECT;
  const left = start + Math.min((free - w) / 2, w * 0.12);
  const top = clamp(ink.top + ink.height * 0.5 - h * 0.5, roof + h * MARGIN.top, Math.max(roof + h * MARGIN.top, foot - h * 1.06));
  return { body: snap({ left, top, width: w, height: h }), rows: 7, dusk: 0.4 };
}
const snap = (r: Rect): Rect => ({ left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });

export function runChalkboard({ layer, board, wood, chalk: view, eraser, stick, dust, params }: ChalkboardParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const swing: Spring = { x: 0, v: 0 };
    const hang = styleWriter(board, "transform");
    const moveStick = styleWriter(stick, "transform");
    const moveEraser = styleWriter(eraser, "transform");
    const motes: Mote[] = [];
    const at = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, a: { x: LYING, v: 0 } };
    const felt = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, a: { x: 0, v: 0 } };
    let scribe: Scribe | null = null;
    let chalk: Chalk | null = null;
    let air: CanvasRenderingContext2D | null = null;
    let rubbed: Pen | null = null;
    let hadDust = false;
    let touched = 0;
    let line = params.line;
    let settled = false;

    const u = (s: Scene) => s.body.height / 180;
    const slate = (s: Scene) => slateOf(s.body.width, s.body.height);
    const stickHome = (s: Scene): Pen => ({ x: s.body.width * 0.79, y: s.body.height * 0.971 });
    const eraserSize = (s: Scene) => ({ w: s.body.height * 0.19, h: s.body.height * 0.082 });
    const eraserHome = (s: Scene): Pen => ({ x: s.body.width * 0.58, y: s.body.height * 0.985 - eraserSize(s).h * 0.5 });
    const thick = (s: Scene, row: number) => clamp((scribe?.rows[row].height ?? 12) * 0.145, 1.1, s.body.height * 0.018);

    const put = (s: Scene) => {
      const e = eraserSize(s);
      moveStick(`translate3d(${at.x.x.toFixed(2)}px,${at.y.x.toFixed(2)}px,0) rotate(${at.a.x.toFixed(3)}rad) translate(-2px,-50%)`);
      moveEraser(`translate3d(${felt.x.x.toFixed(2)}px,${felt.y.x.toFixed(2)}px,0) rotate(${felt.a.x.toFixed(3)}rad) translate(${(-e.w / 2 - 2).toFixed(1)}px,${(-e.h / 2 - 2).toFixed(1)}px)`);
      hang(Math.abs(swing.x) < 0.0004 ? "none" : `rotate(${swing.x.toFixed(4)}rad)`);
    };
    const reset = (s: Scene) => {
      const [h, e] = [stickHome(s), eraserHome(s)];
      Object.assign(at, { x: { x: h.x, v: 0 }, y: { x: h.y, v: 0 }, a: { x: LYING, v: 0 } });
      Object.assign(felt, { x: { x: e.x, v: 0 }, y: { x: e.y, v: 0 }, a: { x: 0, v: 0 } });
    };
    const inkDone = (s: Scene) => {
      if (!scribe || !chalk) return;
      chalk.clear();
      scribe.rows.forEach((r, i) => trace(r, 0, scribe?.done[i] ?? 0, (a, b) => chalk?.write(a, b, thick(s, i))));
      chalk.flush();
    };

    return {
      id: "chalkboard",
      place: (ledge, section, origin) => placeClear(ledge, section, origin, params.size),
      paint: (s, dpr) => {
        const { width: w, height: h } = s.body;
        Object.assign(board.style, { left: `${s.body.left}px`, top: `${s.body.top}px`, width: `${w}px`, height: `${h}px`, transformOrigin: `${w / 2}px ${-h * 0.145}px` });
        const m = { l: h * MARGIN.left, t: h * MARGIN.top };
        const still = sizeCanvas(wood, w + h * (MARGIN.left + MARGIN.right), h * (1 + MARGIN.top + MARGIN.bottom), dpr);
        Object.assign(wood.style, { left: `${-m.l}px`, top: `${-m.t}px` });
        if (still) {
          still.ctx.save();
          still.ctx.translate(m.l, m.t);
          paintBoard(still.ctx, w, h);
          paintDusk(still.ctx, w, h, s.dusk);
          still.ctx.restore();
        }
        chalk = createChalk(view, slate(s), dpr, s.dusk);
        const l = h * 0.125;
        const d = h * 0.036;
        const st = sizeCanvas(stick, l + 4, d + 4, Math.max(2, dpr));
        st?.ctx.translate(2, d / 2 + 2);
        if (st) paintChalk(st.ctx, l, d);
        const e = eraserSize(s);
        const er = sizeCanvas(eraser, e.w + 4, e.h + 4, Math.max(2, dpr));
        er?.ctx.translate(2, 2);
        if (er) paintEraser(er.ctx, e.w, e.h);
        const cloud = sizeCanvas(dust, w * 1.16, h * 1.2, 1);
        Object.assign(dust.style, { left: `${-w * 0.08}px`, top: `${-h * 0.1}px` });
        cloud?.ctx.translate(w * 0.08, h * 0.1);
        air = cloud?.ctx ?? null;
        scribe = createScribe(slate(s), s.rows, line, createRng(456 + line));
        rubbed = null;
        inkDone(s);
        reset(s);
        put(s);
      },
      still: (s) => {
        if (!scribe) return;
        scribe.done = scribe.rows.map((r) => r.length);
        inkDone(s);
        put(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !scribe || !chalk) return false;
        const k = u(s);
        const area = slate(s);
        const busy = stepScribe(scribe, dt, area, s.rows, rng, {
          ink: (row, a, b) => {
            chalk?.write(a, b, thick(s, row) * (0.9 + 0.2 * rng()));
            if (rng() < 0.12) crumb(motes, rng, b.x, b.y, k);
          },
          wiped: () => {
            chalk?.fade(0.3);
            rubbed = null;
          },
        });
        line = scribe.line;

        // The eraser: up from the tray, side to side, back to the tray.
        const home = eraserHome(s);
        if (scribe.wipe >= 0) {
          const e = eraserAt(scribe.wipe);
          const r = area.height * 0.145;
          const p = { x: lerp(area.left + r * 0.5, area.left + area.width - r * 0.5, e.x), y: lerp(area.top + r * 0.7, area.top + area.height - r * 0.7, e.y) };
          const up = clamp(scribe.wipe / LIFT_SECONDS, 0, 1);
          const before = felt.x.x;
          felt.x.x = lerp(felt.x.x, p.x, up);
          felt.y.x = lerp(felt.y.x, p.y, up);
          felt.a.x = lerp(felt.a.x, -1.32 + 0.16 * Math.sin(scribe.wipe * 17), up);
          if (up >= 1) {
            const pen = { x: felt.x.x, y: felt.y.x };
            if (rubbed) chalk.rub(rubbed, pen, r);
            rubbed = pen;
            const vx = dt > 0 ? (felt.x.x - before) / dt : 0;
            if (rng() < 0.5) puff(motes, rng, pen.x, pen.y + r * (rng() - 0.3), vx, k);
            if (rng() < 0.4) crumb(motes, rng, pen.x, pen.y + r, k);
            swing.v += clamp(vx * 0.00001, -0.012, 0.012);
          }
        } else {
          stepSpring(felt.x, home.x, dt, 2.6, 0.82);
          stepSpring(felt.y, home.y, dt, 2.9, 0.9);
          stepSpring(felt.a, 0, dt, 2.4, 0.7);
        }

        // The stick: at the tip while it writes, back on the ledge when it has nothing to do.
        const job = scribe.jobs[0];
        const writing = scribe.wipe < 0 && job !== undefined && scribe.hold < 0.34;
        if (writing) {
          const row = scribe.rows[job.row];
          const tip = scribe.tip && scribe.hold <= 0 ? scribe.tip : trace(row, scribe.done[job.row], scribe.done[job.row] + 0.05, () => undefined);
          const g = 1 - Math.exp(-dt * (scribe.hold > 0 ? 15 : 60));
          at.x.x += (tip.x - at.x.x) * g;
          at.y.x += (tip.y - at.y.x) * g;
          at.x.v = at.y.v = 0;
          stepSpring(at.a, HELD + 0.14 * Math.sin(now / 47), dt, 4, 0.8);
        } else {
          const rest = stickHome(s);
          stepSpring(at.x, rest.x, dt, 2.2, 0.9);
          stepSpring(at.y, rest.y, dt, 2.6, 0.82);
          stepSpring(at.a, LYING, dt, 2.4, 0.75);
        }

        if (scribe.wipe < 0 && touched && now - touched > 1300) {
          touched = 0;
          mend(scribe);
        }
        stepSpring(swing, 0, dt, 0.95, 0.16);
        stepDust(motes, dt, 620 * k, s.body.height * 0.985);
        if (air && (motes.length || hadDust)) {
          air.clearRect(-s.body.width, -s.body.height, s.body.width * 3, s.body.height * 3);
          paintDust(air, motes);
          hadDust = motes.length > 0;
        }
        chalk.flush();
        put(s);
        const lying = Math.abs(at.y.x - stickHome(s).y) < 0.3 && Math.abs(at.y.v) < 3 && Math.abs(felt.y.x - home.y) < 0.3 && Math.abs(felt.y.v) < 3;
        const still = motes.length === 0 && Math.abs(swing.x) < 0.0005 && Math.abs(swing.v) < 0.003;
        settled = lying && still && !writing && scribe.wipe < 0;
        if (settled) {
          swing.x = swing.v = 0;
          put(s);
          const waits = [touched ? 1320 - (now - touched) : 0, scribe.jobs.length && scribe.hold > 0.3 ? (scribe.hold - 0.3) * 1000 : 0].filter((ms) => ms > 0);
          if (waits.length) {
            const ms = Math.min(...waits);
            if (scribe.hold > 0) scribe.hold = Math.max(0.3, scribe.hold - ms / 1000);
            api.wakeIn(ms);
          }
          return !waits.length && busy;
        }
        return true;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.body.left, top: s.body.top, width: s.body.width, height: s.body.height * 1.05 };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !scribe || !chalk || scribe.wipe >= 0) return false;
        const area = slate(s);
        const [x, y] = [p.x - s.body.left, p.y - s.body.top];
        if (x < area.left || y < area.top || x > area.left + area.width || y > area.top + area.height) return false;
        const speed = Math.hypot(p.vx, p.vy);
        if (speed < 30) return false;
        const pull = clamp(speed / 260, 0.6, 4) * u(s);
        chalk.smear({ x, y }, (p.vx / speed) * pull, (p.vy / speed) * pull, 9 * u(s));
        smudge(scribe, y, 0.09);
        touched = performance.now();
        if (rng() < 0.25) crumb(motes, rng, x, y, u(s));
        swing.v += clamp(p.vx * 0.000012, -0.01, 0.01);
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !scribe) return false;
        const b = s.body;
        if (x < b.left - 10 || x > b.left + b.width + 10 || y < b.top - 14 || y > b.top + b.height * 1.08) return false;
        touched = 0;
        rubbed = null;
        return wipeAll(scribe);
      },
      onScroll: (dy) => {
        swing.v += clamp(dy * 0.0011, -0.09, 0.09);
      },
    };
  });
}
