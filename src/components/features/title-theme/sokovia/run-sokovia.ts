import { between, clamp, createRng, faceCircles, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, standClear, styleWriter, type FaceSpot, type Point, type Rect } from "../kit";
import { createPiecesGl, type PiecesGl } from "../mjolnir-shards/pieces-gl";
import { apply, project } from "../mjolnir-shards/pose";
import { createIsland, jolt, leanTo, lurch, shedRate, stepIsland, tremble } from "./motion";
import type { SokoviaParams } from "./params";
import { drawRubble, paintBand, paintSprites, puffOf, rootDepth, shedRock, stepRubble, type Puff, type Rock } from "./rubble";
import { CITY_FRAGMENT, ROCK_FRAGMENT } from "./sokovia.glsl";

interface Scene {
  body: Rect;
  /** The square GL canvas. */
  side: number;
  x: number;
  y: number;
  /** Where things fall: the canvas behind the ground. */
  fall: Rect;
  band: Rect;
}
export interface SokoviaParts {
  layer: HTMLElement;
  /** Holds the ground; lifted by the runner (a slow sway inside it is CSS). */
  rise: HTMLElement;
  ground: HTMLCanvasElement;
  rubble: HTMLCanvasElement;
  band: HTMLCanvasElement;
  /** The crumbs that always fall: painted once, moved by CSS. */
  crumbs: readonly HTMLCanvasElement[];
  params: SokoviaParams;
}
const ZOOM = 0.76;
const SHIFT = 0.16;
/** The island in its canvas: height share, width / height, middle. */
const FILL = 0.7;
const ASPECT = 1.07;
/** Ultron in the still: the head, the jaw. */
const FACES: readonly FaceSpot[] = [
  [0.44, 0.22, 0.105],
  [0.4, 0.35, 0.06],
];
const MID = { x: 0.52, y: 0.44 };
const TILT = { yaw: 0, pitch: 0.42, roll: 0.04 };
/** Shader units: height of the streets, depth of the root, reach of the ground. */
const [TOP, DEEP, REACH] = [0.16, 1.05, 0.72];

export function runSokovia({ layer, rise, ground, rubble, band, crumbs, params }: SokoviaParts): () => void {
  const rng = createRng(randomSeed());
  const lift = styleWriter(rise, "transform");
  return runProp<Scene>(layer, (api) => {
    const island = createIsland();
    const rocks: Rock[] = [];
    const puffs: Puff[] = [];
    const sprites = paintSprites(createRng(1408));
    let gl: PiecesGl | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let owed = 0;
    let turn = false;
    let owing = 0;
    let pose = "";
    let fineShown = false;
    let wet = false;

    /** A point on the root's underside, `u` -1..1 across, in layer px. */
    const under = (s: Scene, u: number, front: number): Point => {
      const depth = TOP - 0.12 - DEEP * 0.8 * rootDepth(u) * front;
      const p = project({ side: s.side, zoom: ZOOM }, apply(rotation(island.yaw, TILT.pitch, TILT.roll + island.roll), [u * REACH, depth, 0.1]));
      return { x: s.x + p.x, y: s.y + p.y - (SHIFT * ZOOM * s.side) / 2 - island.lift * s.side };
    };
    const drawGround = (s: Scene, fine: boolean) => {
      if (!gl?.ready) return;
      const key = `${island.yaw.toFixed(3)},${island.pitch.toFixed(3)},${island.roll.toFixed(3)}`;
      if (key === pose && (fineShown || !fine)) return;
      pose = key;
      fineShown = fine;
      const px = ground.width;
      const whole = [0, 0, px, px] as const;
      gl.draw({ uRot: rotation(TILT.yaw + island.yaw, TILT.pitch + island.pitch, TILT.roll + island.roll), uFine: fine ? 1 : 0 }, [
        { kind: "rock", box: whole, uniforms: {} },
        { kind: "city", box: [0, 0, px, px * 0.72], uniforms: {} },
      ]);
    };
    const drawFall = (s: Scene) => {
      if (!ctx) return;
      const any = rocks.length + puffs.length > 0;
      if (!any && !wet) return;
      wet = any;
      ctx.clearRect(0, 0, s.fall.width, s.fall.height);
      ctx.save();
      ctx.translate(-s.fall.left, -s.fall.top);
      drawRubble(ctx, sprites, rocks, puffs, s.fall.top + s.fall.height, s.side);
      ctx.restore();
    };
    const still = (s: Scene) => {
      if (!gl?.ready) return;
      drawGround(s, true);
    };
    const arrived = () => {
      layer.dataset.ready = "";
      const s = api.scene();
      if (!s) return;
      pose = "";
      if (api.reducedMotion) still(s);
      else api.wake();
    };
    const near = (x: number, y: number, by: number) => {
      const b = api.scene()?.body;
      return !!b && x > b.left - by && x < b.left + b.width + by && y > b.top - by && y < b.top + b.height + by;
    };

    return {
      id: "sokovia",
      place: (ledge, section, origin) => {
        const at = standClear(ledge, { aspect: ASPECT, share: 0.38 * params.size, phonePx: 84 * params.size, gap: 0.03, lift: 0.08, reach: 1.2 }, faceCircles(section, origin, FACES));
        if (!at) return null;
        if (at.mode === "on-logo") at.rect.top -= at.rect.height * 0.14; // the root ends above the letters
        const side = Math.round(at.rect.height / FILL);
        const x = Math.round(at.rect.left + at.rect.width / 2 - side * MID.x);
        const y = Math.round(at.rect.top + at.rect.height / 2 - side * MID.y);
        const top = Math.round(y + side * 0.25);
        const left = Math.round(x - side * 0.1);
        const bandW = Math.round(side * 1.12);
        return {
          body: at.rect,
          side,
          x,
          y,
          fall: { left, top, width: Math.min(ledge.width - left, Math.round(side * 1.25)), height: Math.min(ledge.height - top, Math.round(side * 1.25)) },
          band: { left: Math.round(x + side * 0.5 - bandW / 2), top: Math.round(y + side * 0.71), width: bandW, height: Math.round(side * 0.24) },
        };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(ground, s.side, s.side, dpr);
        ground.style.left = `${s.x}px`;
        ground.style.top = `${s.y}px`;
        gl ??= createPiecesGl(
          ground,
          { rock: ROCK_FRAGMENT, city: CITY_FRAGMENT },
          {
            uKeyDir: normalize3([0.52, 0.6, 0.66]), // the cold light behind Ultron, from the right
            uKey: [1.0, 1.14, 1.24],
            uFill: [0.07, 0.108, 0.128],
            uRim: [0.3, 0.48, 0.55],
            uZoom: ZOOM,
            uShift: [0, SHIFT],
          },
          arrived
        );
        pose = "";
        ctx = sizeCanvas(rubble, s.fall.width, s.fall.height, Math.min(dpr, 1.5), 900_000)?.ctx ?? null;
        rubble.style.left = `${s.fall.left}px`;
        rubble.style.top = `${s.fall.top}px`;
        const dust = sizeCanvas(band, s.band.width, s.band.height, Math.min(dpr, 1.5), 400_000)?.ctx;
        band.style.left = `${s.band.left}px`;
        band.style.top = `${s.band.top}px`;
        band.style.setProperty("--dust", String(params.dust));
        const fixed = createRng(99);
        if (dust) {
          dust.clearRect(0, 0, s.band.width, s.band.height);
          paintBand(dust, sprites.puffs, fixed, s.band.width, s.band.height);
        }
        crumbs.forEach((c, i) => {
          const u = -0.8 + (1.6 * (i + 0.5)) / crumbs.length + between(fixed, -0.08, 0.08);
          const at = under(s, u, 0.85);
          const size = clamp(s.side * between(fixed, 0.011, 0.026), 1.6, 9);
          const d = sizeCanvas(c, size, size, 2)?.ctx;
          const look = sprites.rocks[i % sprites.rocks.length];
          if (d && look) d.drawImage(look, 0, 0, size, size);
          const set = (k: string, v: string) => c.style.setProperty(k, v);
          c.style.left = `${at.x}px`;
          c.style.top = `${at.y}px`;
          set("--fall", `${Math.round(s.side * between(fixed, 0.34, 0.5))}px`);
          set("--hung", `${Math.round(s.side * between(fixed, 0.05, 0.2))}px`); // where it hangs with reduced motion
          set("--every", `${between(fixed, 3.4, 7.2).toFixed(2)}s`);
          set("--wait", `${between(fixed, -7, 0).toFixed(2)}s`);
        });
      },
      still,
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        const p = api.pointer();
        const b = s.body;
        const lean = p && near(p.x, p.y, 110) ? leanTo((p.x - b.left - b.width / 2) / (b.width * 0.75), (p.y - b.top - b.height / 2) / (b.height * 0.75)) : null;
        const moving = stepIsland(island, dt, lean);
        const rate = shedRate(island.t);
        owed += rate * dt;
        for (; owed >= 1; owed--) {
          rocks.push(shedRock(rng, under(s, between(rng, -0.9, 0.9), between(rng, 0.4, 0.95)), s.side));
          if (rng() < 0.36) puffs.push(puffOf(rng, under(s, between(rng, -0.8, 0.8), between(rng, 0.5, 1)), s.side, between(rng, 0.8, 1.3)));
        }
        const busy = rocks.length + puffs.length > 0;
        lift(`translate3d(${(tremble(island.t) * s.side).toFixed(2)}px,${(-island.lift * s.side).toFixed(2)}px,0)`);
        // It is heavy and slow: the ground and what falls off it take turns, each on every other frame.
        turn = !turn;
        owing += dt;
        if (!moving || turn) drawGround(s, !moving || island.t < 0 || island.t > 3.2);
        if (!turn || !busy) {
          stepRubble(rocks, puffs, owing, s.side, s.fall.top + s.fall.height);
          owing = 0;
          drawFall(s);
        }
        return moving || busy;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => near(p.x, p.y, 130),
      onClick: (x, y) => near(x, y, 12) && !!gl?.ready && lurch(island, rng() < 0.5 ? -1 : 1),
      onScroll: (dy) => jolt(island, dy),
      force: { lurch: () => lurch(island, 1) && api.wake() },
      dispose: () => gl?.dispose(),
    };
  });
}
