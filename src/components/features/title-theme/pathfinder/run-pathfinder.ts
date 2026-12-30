import { clamp, createGlProp, createRng, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, stepSpring, styleWriter, type GlProp, type Rect, type Spring } from "../kit";
import { HEAD_FRAGMENT, HEAD_VIEW } from "./head.glsl";
import { LANDER, LANDER_FRAGMENT } from "./lander.glsl";
import { paintCard, paintSand, paintSandMask, paintWisp, shadow, type Card } from "./paint";
import type { PathfinderParams } from "./params";
import { answer, axisBusy, createAxis, lookAt, stepAxis, type Beat, type Look } from "./servo";

interface Scene {
  /** px of one lander unit. */
  unit: number;
  /** The lander's middle and the sand's surface, layer px. */
  cx: number;
  floor: number;
  /** The camera head's centre, and px of one of its units. */
  hx: number;
  hy: number;
  hu: number;
  body: Rect;
  ground: Rect;
  yes: Card;
  no: Card;
  phone: boolean;
}
export interface PathfinderParts {
  layer: HTMLElement;
  /** Cards and shadows, painted once. */
  ground: HTMLCanvasElement;
  body: HTMLCanvasElement;
  head: HTMLCanvasElement;
  /** The sand in front, painted once. */
  sand: HTMLCanvasElement;
  wisp: HTMLCanvasElement;
  params: PathfinderParams;
}
const PITCH = 0.2;
/** The sun of the still: up on the left, a little in front. */
const LIGHT = {
  uKeyDir: normalize3([-0.62, 0.6, 0.52]),
  uKey: [1.0, 0.87, 0.71],
  uFill: [0.2, 0.155, 0.13],
  uRim: [0.42, 0.33, 0.25],
};
const YOU: Look = { yaw: -0.16, tilt: 0.02 };

export function runPathfinder({ layer, ground, body, head, sand, wisp, params }: PathfinderParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const yaw = createAxis(-0.55);
    const tilt = createAxis(0.06);
    const shake: Spring = { x: 0, v: 0 };
    const iris: Spring = { x: 0.4, v: 0 };
    const moveHead = styleWriter(head, "transform");
    let glHead: GlProp | null = null;
    let glBody: GlProp | null = null;
    let target: Look = { yaw: yaw.x, tilt: tilt.x };
    let beats: Beat[] = [];
    let holdFor = 0;
    let asked = 0;
    let wide = 0.4;
    let drawn = "";
    let nextGlance = performance.now() + 2200;
    let nextGust = performance.now() + 1500;
    /** The pointer has its attention until then. */
    let watching = 0;

    const pose = () => {
      const key = `${yaw.x.toFixed(3)}|${tilt.x.toFixed(3)}|${iris.x.toFixed(2)}`;
      if (key === drawn) return;
      drawn = key;
      glHead?.draw({ uRot: rotation(yaw.x, PITCH), uTilt: tilt.x, uIris: iris.x, uFine: 1 });
    };
    const put = (s: Scene) => {
      const half = (HEAD_VIEW * s.hu) / 2;
      moveHead(`translate3d(${(s.hx - half + shake.x).toFixed(2)}px,${(s.hy - half).toFixed(2)}px,0) rotate(${(shake.x * 0.004).toFixed(4)}rad)`);
    };
    const cardLook = (s: Scene, c: Card): Look => {
      const l = lookAt(c.x - s.hx, c.y - c.pole - c.w * 0.36 - s.hy, s.unit * 0.62);
      return { yaw: l.yaw, tilt: l.tilt };
    };
    const glances = (s: Scene): Look[] => [YOU, { yaw: -0.95, tilt: 0.05 }, { yaw: 0.85, tilt: 0.16 }, { yaw: -0.4, tilt: -0.34 }, cardLook(s, rng() < 0.5 ? s.yes : s.no), { yaw: 0.35, tilt: -0.08 }];
    const blow = (s: Scene) => {
      const run = s.unit * 2.4;
      wisp.animate(
        [
          { transform: `translate3d(${run}px,0,0)`, opacity: 0 },
          { transform: `translate3d(${run * 0.45}px,-2px,0)`, opacity: 0.9, offset: 0.35 },
          { transform: `translate3d(${-run * 0.5}px,1px,0)`, opacity: 0.75, offset: 0.7 },
          { transform: `translate3d(${-run * 1.15}px,-3px,0)`, opacity: 0 },
        ],
        { duration: 4200 + 1800 * rng(), easing: "linear" }
      );
    };

    return {
      id: "pathfinder",
      place: (ledge) => {
        const ink = ledge.ink ?? { left: ledge.width * 0.05, top: ledge.height * 0.4, width: ledge.width * 0.34, height: 70 };
        const phone = ledge.phone;
        const unit = (phone ? 44 : clamp(ledge.height * 0.158, 66, 100)) * params.size;
        // Desktop: on the picture's sand, right of the title. Phones: on the plain in the picture, above the title.
        const cx = phone ? ledge.width * 0.3 : ink.left + ink.width + unit * 2.06;
        const floor = phone ? ink.top - unit * 0.28 : ink.top + ink.height + unit * 0.32;
        const { view, pivot, sand: at } = LANDER;
        const top = floor - (view.h / 2 - at) * unit;
        const hu = unit * 0.56;
        const cw = unit * 0.6;
        return {
          unit,
          cx,
          floor,
          phone,
          hu,
          hx: cx + pivot.x * unit,
          hy: floor - (pivot.y - at) * unit - hu * 0.36,
          body: { left: cx - (view.w * unit) / 2, top, width: view.w * unit, height: view.h * unit },
          ground: { left: cx - unit * 1.9, top: floor - unit * 1.3, width: unit * 3.8, height: unit * 1.75 },
          yes: { text: "YES", x: cx - unit * 1.08, y: floor + unit * 0.03, w: cw, pole: unit * 0.3, turn: 0.75, lean: -0.05, seed: 11 },
          no: { text: "NO", x: cx + unit * 1.16, y: floor + unit * 0.02, w: cw * 0.94, pole: unit * 0.34, turn: -0.75, lean: 0.07, seed: 23 },
        };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(body, s.body.width, s.body.height, dpr, 420_000);
        body.style.left = `${s.body.left}px`;
        body.style.top = `${s.body.top}px`;
        glBody ??= createGlProp(body, LANDER_FRAGMENT, { ...LIGHT, uCam: 7, uZoom: 2 / LANDER.view.h });
        glBody?.draw({ uRot: rotation(-0.12, PITCH) });
        const mask = document.createElement("canvas");
        const m = sizeCanvas(mask, s.body.width, s.body.height, dpr);
        if (m) {
          paintSandMask(m.ctx, s.body.width, s.body.height, s.floor - s.body.top, s.unit);
          body.style.maskImage = `url(${mask.toDataURL()})`;
          body.style.maskSize = "100% 100%";
        }
        const g = sizeCanvas(ground, s.ground.width, s.ground.height, dpr);
        ground.style.left = sand.style.left = `${s.ground.left}px`;
        ground.style.top = sand.style.top = `${s.ground.top}px`;
        if (g) {
          g.ctx.translate(-s.ground.left, -s.ground.top);
          shadow(g.ctx, s.cx + s.unit * 0.46, s.floor + s.unit * 0.02, s.unit * 1.15, 0.62);
          paintCard(g.ctx, s.yes);
          paintCard(g.ctx, s.no);
        }
        const f = sizeCanvas(sand, s.ground.width, s.ground.height, dpr);
        if (f) {
          f.ctx.translate(s.body.left - s.ground.left, 0);
          paintSand(f.ctx, s.body.width, s.floor - s.ground.top, s.unit);
        }
        const [ww, wh] = [s.unit * 3.4, s.unit * 0.42];
        const d = sizeCanvas(wisp, ww, wh, 1);
        wisp.style.left = `${s.cx - ww / 2}px`;
        wisp.style.top = `${s.floor - wh * 0.62}px`;
        if (d) paintWisp(d.ctx, ww, wh);
        const side = HEAD_VIEW * s.hu;
        sizeGlCanvas(head, side, side, dpr);
        glHead ??= createGlProp(head, HEAD_FRAGMENT, { ...LIGHT, uCam: 7, uZoom: 2 / HEAD_VIEW });
        drawn = "";
        pose();
        put(s);
      },
      still: (s) => {
        yaw.x = YOU.yaw - 0.3;
        tilt.x = 0.06;
        pose();
        put(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (now > nextGust) {
          blow(s);
          nextGust = now + 9000 + rng() * 9000;
        }
        const p = api.pointer();
        const settled = !axisBusy(yaw, target.yaw) && !axisBusy(tilt, target.tilt);
        if (beats.length) {
          if (settled) {
            holdFor -= dt;
            if (holdFor <= 0) {
              const b = beats.shift();
              if (b) {
                target = { yaw: b.yaw, tilt: b.tilt };
                holdFor = b.hold;
              }
            }
          }
        } else if (p && now < watching) {
          // It looks again only once it has stopped: that is what makes it a machine, and curious.
          if (settled) target = lookAt(p.x - s.hx, p.y - s.hy, s.unit * 1.5);
        } else if (now > nextGlance) {
          const all = glances(s);
          target = all[Math.floor(rng() * all.length)];
          wide = 0.15 + 0.7 * rng();
          nextGlance = now + params.glance * (550 + 900 * rng());
        }
        // Yaw first, then tilt: one motor at a time, unless an answer needs both.
        const turning = axisBusy(yaw, target.yaw) && Math.abs(target.yaw - yaw.x) >= 0.3;
        const from = yaw.v;
        if (stepAxis(yaw, target.yaw, dt, rng)) shake.v += Math.sign(from) * 9;
        if ((!turning || beats.length > 0) && stepAxis(tilt, target.tilt, dt, rng)) shake.v += (rng() - 0.5) * 6;
        stepSpring(shake, 0, dt, 6.5, 0.16);
        stepSpring(iris, wide, dt, 1.4, 0.9);
        pose();
        put(s);
        const live = beats.length > 0 || holdFor > 0 || axisBusy(yaw, target.yaw) || axisBusy(tilt, target.tilt) || Math.abs(shake.v) > 0.6 || Math.abs(shake.x) > 0.05 || Math.abs(iris.x - wide) > 0.02;
        if (!beats.length && holdFor > 0) holdFor = Math.max(0, holdFor - dt);
        if (live) return true;
        api.wakeIn(Math.max(16, Math.min(nextGlance, nextGust) - now));
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const top = s.hy - s.hu * 0.72;
        const left = s.yes.x - s.yes.w * 0.42;
        return { left, top, width: s.no.x + s.no.w * 0.42 - left, height: s.floor + s.unit * 0.12 - top };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.hx, y: s.hy };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const d = Math.hypot(p.x - s.hx, p.y - s.hy) / s.unit;
        if (d > 4.2) return false;
        watching = performance.now() + 2600;
        nextGlance = Math.max(nextGlance, watching + 1200);
        wide = d < 1.6 ? 0.95 : 0.6;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || beats.length) return false;
        if (x < s.yes.x - s.yes.w * 0.6 || x > s.no.x + s.no.w * 0.6 || y < s.hy - s.hu * 0.95 || y > s.floor + s.unit * 0.3) return false;
        const p = api.pointer();
        const you = p ? lookAt(p.x - s.hx, p.y - s.hy, s.unit * 1.5) : YOU;
        // Ask at a card and it answers with that card; else yes, no, and a nod by turns.
        const kind = Math.abs(x - s.yes.x) < s.yes.w * 0.55 ? 0 : Math.abs(x - s.no.x) < s.no.w * 0.55 ? 1 : asked++ % 3;
        beats = answer(kind, you, cardLook(s, s.yes), cardLook(s, s.no));
        holdFor = 0;
        wide = 1;
        nextGlance = performance.now() + 9000;
        return true;
      },
      onScroll: (dy) => {
        if (beats.length || Math.abs(dy) < 8) return false;
        target = { yaw: target.yaw, tilt: clamp(dy * 0.012, -0.3, 0.45) };
        shake.v += clamp(dy * 0.12, -7, 7);
        nextGlance = performance.now() + 2500;
      },
      force: {
        yes: () => {
          const s = api.scene();
          if (s) beats = answer(0, YOU, cardLook(s, s.yes), cardLook(s, s.no));
          api.wake();
        },
      },
      dispose: () => {
        glHead?.dispose();
        glBody?.dispose();
      },
    };
  });
}
