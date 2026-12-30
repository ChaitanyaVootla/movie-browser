import { PAINTED_ONCE, backdropPoint, createRng, faceCircles, measureBackdrop, randomSeed, runProp, sizeCanvas, styleWriter, type FaceSpot, type Point } from "../kit";
import { chuteBox, chuteFlight, paintChute } from "./chute";
import { CHUTE_AT, placeArrows, type ArrowScene } from "./layout";
import { brushShaft, createVolley, dropOpacity, FLY_FROM, pluck, shoot, stepVolley, type Shaft } from "./motion";
import { arrowSprite, drawBent, HALF_HEIGHT, HEAD } from "./paint-arrow";
import { burst, paintChips, SCAR_REACH, scarSprites, stepChips, type Chip } from "./paint-scar";
import type { ArrowParams } from "./params";

export interface ArrowParts {
  layer: HTMLElement;
  /** The arrows standing in the title, with their holes and chips. */
  stuck: HTMLCanvasElement;
  /** One per arrow: while it is in the air it is rigid and only moves. */
  loose: readonly HTMLCanvasElement[];
  chute: HTMLCanvasElement;
  params: ArrowParams;
}
const CHUTE_MS = 19000;
/** Katniss in the still. */
const FACES: readonly FaceSpot[] = [[0.68, 0.23, 0.062]];

export function runArrow({ layer, stuck, loose, chute, params }: ArrowParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<ArrowScene>(layer, (api) => {
    const volley = createVolley();
    const chips: Chip[] = [];
    const move = loose.map((el) => styleWriter(el, "transform"));
    const fade = loose.map((el) => styleWriter(el, "opacity"));
    let ctx: CanvasRenderingContext2D | null = null;
    let sprites: HTMLCanvasElement[] = [];
    let scars: [HTMLCanvasElement, HTMLCanvasElement][] = [];
    let greeted = false;
    let nextGust = 0;
    let nextGift = performance.now() + 7000;
    let flight: Animation | null = null;

    const drawStuck = (s: ArrowScene) => {
      if (!ctx) return;
      const c = ctx;
      c.clearRect(0, 0, s.region.width, s.region.height);
      c.save();
      c.translate(-s.region.left, -s.region.top);
      volley.scars.forEach((a, i) => {
        if (a <= 0) return;
        const slot = s.slots[i];
        const own = volley.shafts.findIndex((f) => f.phase === "stuck" && f.slot === i);
        const reach = SCAR_REACH * s.r;
        c.save();
        c.globalAlpha = a;
        c.translate(slot.x, slot.y);
        c.drawImage(scars[i][0], -reach, -reach, reach * 2, reach * 2);
        if (own >= 0) {
          c.save();
          c.rotate(slot.angle);
          drawBent(c, sprites[own], s, volley.shafts[own].flex.x);
          c.restore();
        }
        c.drawImage(scars[i][1], -reach, -reach, reach * 2, reach * 2);
        c.restore();
      });
      paintChips(c, chips);
      c.restore();
    };
    /** The rigid arrows: transforms only. `o` is the hole end. */
    const drawLoose = (s: ArrowScene) => {
      volley.shafts.forEach((f, i) => {
        if (f.phase !== "fly" && f.phase !== "drop") {
          fade[i]("0");
          return;
        }
        const slot = s.slots[f.slot];
        const o = f.phase === "fly" ? { x: slot.x + Math.cos(slot.angle) * f.gap * s.length, y: slot.y + Math.sin(slot.angle) * f.gap * s.length } : f;
        const rot = f.phase === "fly" ? slot.angle : f.rot;
        fade[i]((f.phase === "fly" ? Math.min(1, (FLY_FROM - f.gap) * 5 + 0.15) * 0.8 : dropOpacity(f, s)).toFixed(3));
        move[i](`translate3d(${(o.x - HEAD * s.length).toFixed(2)}px,${(o.y - s.r * HALF_HEIGHT).toFixed(2)}px,0) rotate(${rot.toFixed(4)}rad)`);
      });
    };
    const near = (s: ArrowScene, f: Shaft, p: Point) => {
      const slot = s.slots[f.slot];
      const dx = p.x - slot.x;
      const dy = p.y - slot.y;
      const along = (dx * Math.cos(slot.angle) + dy * Math.sin(slot.angle)) / s.length;
      return { along, off: Math.abs(-dx * Math.sin(slot.angle) + dy * Math.cos(slot.angle)) };
    };
    const standing = () => volley.shafts.filter((f) => f.phase === "stuck");
    const sendGift = () => {
      const s = api.scene();
      if (!s) return;
      flight?.cancel();
      flight = chute.animate(chuteFlight(s.chute.from, s.chute.to, s.chute.size, rng() < 0.5 ? -1 : 1), { duration: CHUTE_MS, easing: "linear" });
    };

    return {
      id: "arrow",
      place: (ledge, section, origin) => {
        const picture = measureBackdrop(section, origin);
        return placeArrows(ledge, params.size, picture ? Math.max(30, backdropPoint(picture, CHUTE_AT, 0.3).x) : undefined, faceCircles(section, origin, FACES));
      },
      paint: (s, dpr) => {
        const { region } = s;
        stuck.style.left = `${region.left}px`;
        stuck.style.top = `${region.top}px`;
        ctx = sizeCanvas(stuck, region.width, region.height, dpr)?.ctx ?? null;
        if (ctx) ctx.imageSmoothingQuality = "high";
        const wide = s.length * (1.01 + HEAD);
        const high = s.r * HALF_HEIGHT * 2;
        sprites = [12, 13, 47].map((seed) => arrowSprite(s, seed, dpr * 2.5));
        scars = [21, 34, 55].map((seed, i) => scarSprites(seed, s.r, s.slots[i].angle, dpr * 2));
        loose.forEach((el, i) => {
          el.getContext("2d", PAINTED_ONCE);
          sizeCanvas(el, wide, high, dpr)?.ctx.drawImage(sprites[i], 0, 0, wide, high);
          el.style.transformOrigin = `${HEAD * s.length}px ${high / 2}px`;
        });
        const box = chuteBox(s.chute.size);
        chute.getContext("2d", PAINTED_ONCE);
        const c = sizeCanvas(chute, box.width, box.height, Math.max(2, dpr));
        if (c) paintChute(c.ctx, s.chute.size);
        chute.style.left = `${s.chute.x - box.width / 2}px`;
        drawStuck(s);
        drawLoose(s);
      },
      still: (s) => {
        drawStuck(s);
        chute.style.transform = `translate3d(0,${s.chute.from + (s.chute.to - s.chute.from) * 0.5}px,0) rotate(0.07rad)`;
        chute.style.opacity = "0.7";
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (!greeted) {
          // It has only just hit.
          greeted = true;
          nextGust = now + 9000;
          pluck(volley.shafts[0], s.length * 0.05);
        }
        if (now > nextGust) {
          nextGust = now + 9000 + rng() * 8000;
          for (const f of standing()) pluck(f, s.length * (0.006 + rng() * 0.006));
        }
        if (now > nextGift) {
          nextGift = now + params.gift * (800 + 500 * rng());
          sendGift();
        }
        const { moving, hits } = stepVolley(volley, dt, s);
        for (const i of hits) burst(chips, rng, s.slots[i], s.slots[i].angle, s.r);
        const flying = stepChips(chips, dt, s.r);
        drawStuck(s);
        drawLoose(s);
        if (moving || flying) return true;
        api.wakeIn(Math.max(300, Math.min(nextGust, nextGift) - now));
        return false;
      },
      box: () => {
        const s = api.scene();
        const f = standing()[0];
        if (!s || !f) return null;
        const o = s.slots[f.slot];
        const n = { x: o.x + Math.cos(o.angle) * s.length, y: o.y + Math.sin(o.angle) * s.length };
        const half = s.r * 5;
        return { left: o.x - s.r * 2, top: n.y - half, width: n.x - o.x + s.r * 2, height: o.y - n.y + half + s.r * 3 };
      },
      clickAt: () => {
        const s = api.scene();
        const f = standing()[0];
        if (!s || !f) return null;
        const o = s.slots[f.slot];
        return { x: o.x + Math.cos(o.angle) * s.length * 0.62, y: o.y + Math.sin(o.angle) * s.length * 0.62 };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        let touched = false;
        for (const f of standing()) {
          const { along, off } = near(s, f, p);
          const close = 1 - off / (s.r * 9);
          if (along < 0.05 || along > 1.06 || close <= 0) continue;
          const { angle } = s.slots[f.slot];
          brushShaft(f, close, along, -p.vx * Math.sin(angle) + p.vy * Math.cos(angle), s.length);
          touched = true;
        }
        return touched;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const hit = standing().some((f) => {
          const { along, off } = near(s, f, { x, y });
          return along > -0.08 && along < 1.1 && off < Math.max(20, s.r * 9);
        });
        if (!hit) return false;
        if (!shoot(volley)) for (const f of standing()) pluck(f, s.length * 0.02);
        return true;
      },
      onScroll: (dy) => {
        const s = api.scene();
        if (!s || Math.abs(dy) < 4) return false;
        for (const f of standing()) f.flex.v += Math.max(-60, Math.min(60, dy)) * s.length * 0.006;
      },
      force: { gift: sendGift },
      dispose: () => flight?.cancel(),
    };
  });
}
