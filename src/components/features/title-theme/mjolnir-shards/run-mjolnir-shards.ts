import { clamp, createRng, faceCircles, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, standClear, type FaceSpot, type Point, type Rect } from "../kit";
import { addArc, addSparks, paintArcs, paintBloom, stepArcs, stepSparks, type Arc, type Spark } from "./arcs";
import { createShards, idleArc, jolt, states, stepShards, strike, type Strike } from "./motion";
import type { ShardsParams } from "./params";
import { BODY, type Vec3 } from "./pieces";
import { createPiecesGl, type PiecesGl } from "./pieces-gl";
import { CAM, project } from "./pose";
import { ALL, centre, drawList } from "./scene";
import { GRIP_FRAGMENT, HEAD_FRAGMENT, SPLINTER_FRAGMENT } from "./shards.glsl";

interface Scene {
  body: Rect;
  /** Side and top left of the square GL canvas. */
  side: number;
  x: number;
  y: number;
  /** The lightning canvas: from the top of the hero to under the hammer. */
  sky: Rect;
}
export interface ShardsParts {
  layer: HTMLElement;
  /** Holds both canvases; sways in CSS. */
  hang: HTMLElement;
  metal: HTMLCanvasElement;
  arcs: HTMLCanvasElement;
  params: ShardsParams;
}
/** Thor's head in the still. */
const FACES: readonly FaceSpot[] = [[0.465, 0.2, 0.07]];
const ZOOM = 0.64;
/** The broken hammer's share of the canvas, and its middle there. */
const FILL = 0.8;
const MID = { x: 0.545, y: 0.515 };
const BASE = rotation(-0.55, 0.3, -0.3);

export function runMjolnirShards({ layer, hang, metal, arcs: sky, params }: ShardsParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const shards = createShards();
    const arcs: Arc[] = [];
    const sparks: Spark[] = [];
    let gl: PiecesGl | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let bloom = 0;
    let nextArc = performance.now() + 1400;
    let drawnAt = 0;
    let settled = false;
    let dirty = true;
    let saved = 0;
    let pose = states(shards);

    const view = (s: Scene) => ({ side: s.side, zoom: ZOOM });
    /** Middle of body piece `i` in layer px. */
    const spot = (s: Scene, i: number): Point => {
      const p = project(view(s), centre(BASE, ALL[i], pose[i]));
      return { x: s.x + p.x, y: s.y + p.y };
    };
    const show = (s: Scene, st: Strike) => {
      const { from } = st;
      addArc(
        arcs,
        () => {
          const b = spot(s, st.to);
          if (from === "sky") return [{ x: b.x + s.side * 0.42, y: -20 }, b];
          const a = spot(s, from);
          // From skin to skin, not from middle to middle.
          return [{ x: a.x + (b.x - a.x) * 0.2, y: a.y + (b.y - a.y) * 0.2 }, { x: b.x + (a.x - b.x) * 0.2, y: b.y + (a.y - b.y) * 0.2 }];
        },
        st.power
      );
    };
    const drawMetal = (s: Scene, fine: boolean, light: number, at: Point | null) => {
      if (!gl?.ready) return;
      const k = (s.side * ZOOM) / 2;
      const lamp: Vec3 = at ? [(at.x - s.x - s.side / 2) / k, (s.side / 2 - at.y + s.y) / k, 0.62] : [0, 0, CAM];
      const px = metal.width / s.side;
      const list = drawList(BASE, view(s), pose, at ? { at: lamp, power: light * 0.42 } : null);
      gl.draw({ uGlow: shards.glow, uFine: fine ? 1 : 0 }, list.map((d) => ({ ...d, box: [d.box[0] * px, d.box[1] * px, d.box[2] * px, d.box[3] * px] })));
    };
    const drawSky = (s: Scene) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, s.sky.width, s.sky.height);
      ctx.save();
      ctx.translate(-s.sky.left, -s.sky.top);
      if (bloom > 0.01) paintBloom(ctx, s.x + s.side * 0.5, s.y + s.side * 0.38, s.side * 0.62, bloom);
      paintArcs(ctx, arcs, sparks);
      ctx.restore();
    };
    const arrived = () => {
      metal.style.opacity = "1";
      const s = api.scene();
      dirty = true;
      if (!s) return;
      if (api.reducedMotion) still(s);
      else {
        nextArc = performance.now() + 900;
        api.wake();
      }
    };
    /** One quiet moment: the pieces apart, one arc caught between two of them. */
    const still = (s: Scene) => {
      if (!gl?.ready) return;
      const fixed = createRng(2017);
      arcs.length = 0;
      shards.glow = 0.3;
      show(s, { from: 3, to: 5, power: 0.55 });
      const lit = stepArcs(arcs, 0.001, fixed);
      drawMetal(s, true, lit.light, lit.at);
      drawSky(s);
    };

    return {
      id: "mjolnir-shards",
      place: (ledge, section, origin) => {
        const at = standClear(ledge, { aspect: 0.82, share: 0.36 * params.size, phonePx: 88 * params.size, gap: 0.1, lift: -0.1 }, faceCircles(section, origin, FACES));
        if (!at) return null;
        if (at.mode === "on-logo") at.rect.top -= at.rect.height * 0.16; // only the loop of the strap touches the letters
        const side = Math.round(at.rect.height / FILL);
        const cx = at.rect.left + at.rect.width / 2;
        const cy = at.rect.top + at.rect.height / 2;
        const [x, y] = [Math.round(cx - side * MID.x), Math.round(cy - side * MID.y)];
        const left = Math.round(x - side * 0.2);
        const width = Math.min(ledge.width - left, Math.round(side * 1.55));
        return { body: at.rect, side, x, y, sky: { left, top: 0, width, height: Math.round(Math.min(ledge.height, y + side * 1.12)) } };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(metal, s.side, s.side, dpr);
        metal.style.left = `${s.x}px`;
        metal.style.top = `${s.y}px`;
        gl ??= createPiecesGl(
          metal,
          { head: HEAD_FRAGMENT, grip: GRIP_FRAGMENT, splinter: SPLINTER_FRAGMENT },
          {
            uKeyDir: normalize3([0.72, 0.42, 0.55]), // the arena's gold light, from the right in the still
            uKey: [1.25, 0.96, 0.5],
            uFill: [0.04, 0.085, 0.05],
            uRim: [0.16, 0.44, 0.2], // the green smoke behind him
            uZoom: ZOOM,
          },
          arrived
        );
        ctx = sizeCanvas(sky, s.sky.width, s.sky.height, Math.min(dpr, 1.5), 1_200_000)?.ctx ?? null;
        sky.style.left = `${s.sky.left}px`;
        sky.style.top = `${s.sky.top}px`;
        dirty = true;
      },
      still,
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        // Quiet drifting runs at half the rate, smooth-edged; the click at the full rate with one sample.
        const calm = shards.act === "rest" ? shards.t > 2.4 : shards.act === "whole" && shards.t > 0.12;
        if (calm && !dirty && now - drawnAt < 30) {
          saved += dt;
          return true;
        }
        dt += saved;
        saved = 0;
        const out: Strike[] = [];
        if (now > nextArc && shards.act === "rest") {
          out.push(idleArc(shards, rng));
          nextArc = now + params.every * (500 + 1000 * rng());
        }
        const p = api.pointer();
        const k = (s.side * ZOOM) / 2;
        const moving = stepShards(
          shards,
          dt,
          rng,
          (i) => {
            if (!p) return [0, 0];
            const c = project(view(s), centre(BASE, ALL[i], { ...pose[i], push: [0, 0, 0] }));
            const dx = (s.x + c.x - p.x) / k;
            const dy = -(s.y + c.y - p.y) / k;
            const d = Math.hypot(dx, dy);
            const f = 0.46 * clamp(1 - d / 1.0, 0, 1) ** 1.2 * (i < BODY.length ? 1 : 1.6);
            return [(dx / (d + 0.08)) * f, (dy / (d + 0.08)) * f];
          },
          out
        );
        pose = states(shards);
        for (const st of out) show(s, st);
        if (out.length > 3 && shards.act === "rest") {
          bloom = 0.9;
          addSparks(sparks, rng, s.x + s.side * 0.52, s.y + s.side * 0.38, 44, s.side * 0.55);
          nextArc = now + 1500;
        } else if (out.some((o) => o.from === "sky")) bloom = Math.max(bloom, 0.75);
        const lit = stepArcs(arcs, dt, rng);
        stepSparks(sparks, dt, s.side * 1.3);
        bloom *= Math.exp(-dt * 4.2);
        const busy = arcs.length > 0 || sparks.length > 0 || bloom > 0.01;
        if (busy || dirty || !settled) drawSky(s);
        drawMetal(s, calm || !(moving || busy), lit.light, lit.at);
        drawnAt = now;
        dirty = false;
        settled = !moving && !busy;
        if (!settled) return true;
        api.wakeIn(nextArc - now);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const b = api.scene()?.body;
        return !!b && p.x > b.left - 70 && p.x < b.left + b.width + 70 && p.y > b.top - 70 && p.y < b.top + b.height + 70;
      },
      onClick: (x, y) => {
        const b = api.scene()?.body;
        if (!b || !gl?.ready || x < b.left - 16 || x > b.left + b.width + 16 || y < b.top - 16 || y > b.top + b.height + 16) return false;
        return strike(shards);
      },
      onScroll: (dy) => jolt(shards, dy),
      force: { strike: () => strike(shards) && api.wake() },
      dispose: () => {
        gl?.dispose();
        hang.style.removeProperty("transform");
      },
    };
  });
}
