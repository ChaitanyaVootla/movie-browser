/**
 * The raven on the title: the canvas, the light, the snow and the page's rules
 * (`runProp`). What he does is `director.ts`, how he stands `stand.ts` and `acts.ts`,
 * how he flies `flight.ts`, what he is made of `rig.ts`, `wing.ts`, `plumage.ts`.
 *
 * Cost: standing, only a small canvas round him is drawn, and only while something moves;
 * between two glances nothing runs. In the air it is the whole hero at 1x.
 */
import { exposed } from "./dev";
import { bladeShape, PHOTO, PHOTO_SIZE } from "./blades";
import { createDirector } from "./director";
import type { Frame } from "./flight";
import { createFlock } from "./flock";
import { createRavenGl, POINT_FLOATS, type View } from "./gl-raven";
import { FAR, layStage, seen, type Stage } from "./layout";
import type { RavenParams } from "./params";
import { buildRig, createRig } from "./rig";
import { createSnow } from "./snow";
import { createThrone } from "./throne";
import { at, basis } from "./vec";
import { createRng, randomSeed, fromPicture, rasterMask, runProp, sizeGlCanvas, viewPicture, type LogoLedge, type PropDef, type Rect } from "../kit";

interface Parts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  params: RavenParams;
  seed?: number;
}

const HOLD_MS = 240;
/** Every so many goes the third eye opens instead. */
const OMEN_EVERY = 4;
const OMEN_FIRST = 3;
const NO_RED = [0, 0, 0, 0] as const;
const MASK = { width: 720, height: 405 } as const;

export function runRaven({ layer, canvas, params, seed }: Parts): () => void {
  return runProp<Stage>(layer, (api): PropDef<Stage> => {
    const rng = createRng(seed ?? randomSeed());
    const gl = createRavenGl(canvas, () => {
      const s = api.scene();
      if (!s) return;
      setMask(s);
      if (api.reducedMotion) def.still(s);
      else api.wake();
    });
    const snow = createSnow(rng);
    const throne = createThrone();
    const flock = createFlock(rng);
    const rig = createRig();
    let tops: LogoLedge["tops"] = null;
    let dpr = 1;
    let rect: Rect = { left: 0, top: 0, width: 1, height: 1 };
    let sized = "";
    let view: View | null = null;
    let last: Frame | null = null;
    let pressed: { x: number; y: number; at: number } | null = null;
    let held = false;
    let letGo = -1e9;
    let rounds = 0;
    /** Last frame in the air. */
    let aloft = -1e9;
    let landedAt = -1e9;
    let ready = Infinity;
    let passed = false;

    const director = createDirector(rng, params.restless, {
      leap: (from) => {
        const s = api.scene();
        if (!s) return;
        const places = topsNear(s, from.x, s.unit * 1.5, s.phone ? 34 : 56);
        snow.burst(places, from, 1);
      },
      land: (p) => {
        const s = api.scene();
        landedAt = performance.now();
        if (p.on === "throne") throne.wave(landedAt, 0.8);
        if (s) snow.burst(topsNear(s, p.x, s.unit * 0.5, p.on === "letter" ? 14 : 0), p, 0.55);
      },
      croak: () => {
        const s = api.scene();
        if (!s || !last) return;
        const q = last.pose;
        const b = basis(q.hyaw, q.hpitch, q.hroll);
        const m = at(b, [q.hx, q.hy, q.hz], 0.32, -0.02, 0);
        snow.breath({ x: last.x + m[0] * s.unit, y: last.y - m[1] * s.unit, z: last.z + m[2] * s.unit }, Math.sign(b.f[0]) || 1, s.unit);
      },
    });

    /** Snow lies on the tops of the letters. */
    const topsNear = (s: Stage, x: number, reach: number, count: number): { x: number; y: number }[] => {
      const out: { x: number; y: number }[] = [];
      if (!s.ink) return out;
      for (let i = 0; i < count; i++) {
        const px = x + (rng() * 2 - 1) * reach;
        const col = tops ? Math.floor(((px - s.ink.left) / s.ink.width) * tops.length) : -1;
        const y = tops && col >= 0 && col < tops.length ? tops[col] : Infinity;
        if (tops && !Number.isFinite(y)) continue;
        if (px < s.ink.left || px > s.ink.left + s.ink.width) continue;
        out.push({ x: px, y: s.ink.top + (tops ? y * (s.ink.width / tops.length) : 0) });
      }
      return out;
    };
    function setMask(s: Stage): void {
      if (!s.view || !gl) return;
      const shape = rasterMask(MASK.width, MASK.height, PHOTO_SIZE, [{ shapes: [bladeShape()] }]);
      if (!shape) return;
      gl.mask(shape, MASK.width, MASK.height);
    }

    /** The part of the hero to draw: round him while he stands, all of it in the air. */
    const frameRect = (s: Stage, f: Frame, wide: boolean): Rect => {
      if (wide) return { left: 0, top: 0, width: s.width, height: s.height };
      const u = s.unit;
      return { left: Math.round(f.x - u * 1.75), top: Math.round(f.y - u * 1.8), width: Math.round(u * 3.5), height: Math.round(u * 2.6) };
    };
    const place = (r: Rect, wide: boolean) => {
      const key = [r.left, r.top, r.width, r.height, wide, dpr].join();
      if (key === sized) return;
      sized = key;
      rect = r;
      view = null;
      sizeGlCanvas(canvas, r.width, r.height, wide ? Math.min(dpr, 1.25) : dpr, wide ? 1_000_000 : 900_000);
      canvas.style.transform = `translate(${r.left}px,${r.top}px)`;
    };
    const shade = new Float32Array(4 * POINT_FLOATS);

    const draw = (s: Stage, f: Frame, wide: boolean, now = 0) => {
      if (!gl?.ready) return;
      const flying = flock.flying(now);
      place(frameRect(s, f, wide), wide);
      const u = s.unit;
      view ??= { rect, cx: s.width / 2, cy: s.height / 2, far: FAR, width: s.width, height: s.height, picture: s.view ? { x: s.view.x, y: s.view.y, width: PHOTO_SIZE.width * s.view.scale, height: PHOTO_SIZE.height * s.view.scale } : null };
      gl.begin(view);
      const p = f.pose;
      // His shadow on the letters: under the feet and along the tail, away from the snow light.
      const ground = director.perch();
      const down = director.mode() === "stand" && ground.on === "letter" ? 1 : 0;
      if (down) {
        const back = -Math.cos(p.yaw);
        shade.set([f.x + u * 0.03, f.y + u * 0.05, 0, u * 0.42, 0.7, 1, f.x + back * u * 0.2 + u * 0.05, f.y + u * 0.16, 0, u * 0.5, 0.5, 1, f.x + back * u * 0.36 + u * 0.06, f.y + u * 0.32, 0, u * 0.42, 0.34, 1]);
        gl.points(shade, 3, true);
      }
      buildRig(p, rig);
      gl.bird({
        rig, x: f.x, y: f.y, z: f.z, unit: u, ruffle: p.ruffle, hackle: p.hackle, blink: p.blink, white: p.white, gape: p.gape, dim: 1,
        red: throne.glow(f.x),
      });
      if (flying) {
        let sent = -1;
        for (const b of flock.birds(now)) {
          gl.bird({ rig: flock.rig(b.phase), x: b.x, y: b.y, z: b.z, unit: b.unit, ruffle: 0, hackle: 0, blink: 0, white: 0, gape: 0, dim: b.dim, red: NO_RED, flock: { turn: b.turn, same: b.phase === sent } });
          sent = b.phase;
        }
      }
      const bits = snow.fill();
      gl.points(bits.data, bits.count, false);
      if (!canvas.dataset.on) canvas.dataset.on = "1";
    };

    /** His eyes go white, the picture turns cold, and they come out from behind the throne. */
    const omen = (s: Stage, now: number) => {
      director.act(now, "omen");
      throne.freeze(now + 120, 3300);
      flock.start(now + 520, s);
      const mid = s.view ? fromPicture(s.view, 640, 330) : { x: s.width * 0.62, y: s.height * 0.5 };
      for (let i = -3; i <= 3; i++) snow.stir({ x: mid.x + i * s.unit * 0.55, y: mid.y - Math.abs(3 - Math.abs(i)) * s.unit * 0.2, z: -120 }, s.unit, 6, i * 70);
    };

    /** The dragon in the throne sees him go by, or sit on its head. */
    const watchedBy = (s: Stage, f: Frame, now: number, dt: number): boolean => {
      if (!s.view) return false;
      ready = Math.min(ready, now);
      if (now - ready > 700) throne.prepare();
      const c = seen(s, { x: f.x, y: f.y - s.unit * 0.45, z: f.z });
      const [left, right] = [fromPicture(s.view, 300, 0).x, fromPicture(s.view, 980, 0).x];
      const flying = director.mode() !== "stand";
      const by = c.x > left && c.x < right;
      if (flying && by && !passed) throne.wave(now, director.rounding() ? 1 : 0.55);
      passed = flying && by;
      const sat = !flying && director.perch().on === "throne" && now - landedAt < 2600;
      return throne.step(now, dt, (flying && c.x > left - s.unit * 2) || sat ? c : null, by ? (director.rounding() ? 1 : 0.7) : sat ? 0.6 : 0.25);
    };

    const def: PropDef<Stage> = {
      id: "raven",
      place: (ledge, section, origin) => {
        tops = ledge.tops;
        const photo = viewPicture(section, origin, PHOTO, PHOTO_SIZE);
        throne.follow(photo?.img ?? null, photo?.view ?? null);
        return layStage(ledge, photo?.view ?? null, params.perch, params.size);
      },
      paint: (s, ratio) => {
        dpr = ratio;
        sized = "";
        director.enter(s);
        throne.paint(ratio);
        if (gl?.ready) setMask(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !gl || gl.lost || !gl.ready) return false;
        if (pressed && !held && now - pressed.at > HOLD_MS) {
          held = true;
          director.hold(now, pressed.x, pressed.y);
        }
        const f = director.step(now, dt);
        const mode = director.mode();
        if (mode !== "stand" && f.press > 0.35) snow.press(f, s.unit, f.press * Math.min(1, dt * 60));
        const loose = snow.step(dt);
        last = f;
        const watched = watchedBy(s, f, now, dt);
        if (mode !== "stand" || flock.flying(now)) aloft = now;
        draw(s, f, mode !== "stand" || flock.flying(now) || (loose && now - aloft < 1600), now);
        const busy = director.busy(now) || loose || watched || pressed !== null || flock.flying(now);
        if (!busy) api.wakeIn(director.nextIn(now));
        return busy;
      },
      still: (s) => {
        if (!gl?.ready) return;
        const f = director.step(0, 0);
        last = f;
        draw(s, f, false);
      },
      box: () => {
        const s = api.scene();
        if (!s || !last) return null;
        const c = seen(s, last);
        const u = s.unit * c.scale;
        return { left: c.x - u * 0.6, top: c.y - u * 0.95, width: u * 1.2, height: u * 1.25 };
      },
      onPointer: (p) => {
        director.watch(performance.now(), p);
        return director.mode() === "stand";
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s || !last || director.mode() !== "stand") return null;
        return Math.abs(x - last.x) < s.unit * 0.65 && y > last.y - s.unit * 1.05 && y < last.y + s.unit * 0.3 ? "pointer" : null;
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        // The words keep their own hand.
        if (s.ink && y > s.ink.top + s.ink.height + 4 && x < Math.max(s.width * 0.42, s.ink.left + s.ink.width)) return false;
        pressed = { x, y, at: performance.now() };
        held = false;
        return true;
      },
      onDrag: (p) => {
        if (pressed) pressed = { ...pressed, x: p.x, y: p.y };
        director.drag(p.x, p.y);
      },
      onRelease: (p) => {
        if (held) {
          letGo = performance.now();
          director.release(letGo, p?.x ?? pressed?.x ?? null, p?.y ?? pressed?.y ?? null);
        }
        pressed = null;
        held = false;
      },
      onClick: (x, y) => {
        const s = api.scene();
        const now = performance.now();
        if (!s || now - letGo < 400) return false;
        if (director.mode() !== "stand") return true;
        const p = director.perch();
        const onHim = Math.hypot(x - p.x, y - (p.y - s.unit * 0.45)) < s.unit * 0.8;
        if (!onHim && director.goTo(now, x, y)) return true;
        rounds++;
        if (rounds % OMEN_EVERY === OMEN_FIRST % OMEN_EVERY) omen(s, now);
        else director.round(now);
        return true;
      },
      clickAt: () => {
        const s = api.scene();
        const p = director.perch();
        return s && { x: p.x, y: p.y - s.unit * 0.45 };
      },
      force: {
        ...exposed(director, api, api.scene),
        third: () => {
          const s = api.scene();
          if (s) omen(s, performance.now());
          api.wake();
        },
      },
      maxDpr: 2,
      dispose: () => {
        gl?.dispose();
        throne.dispose();
      },
    };
    return def;
  });
}
