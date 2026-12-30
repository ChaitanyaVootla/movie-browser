import { besideLogo, clamp, createGlProp, createRng, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp, type Point, type Rect } from "../kit";
import { createCable, shove, stepCable, type Cable } from "./cable";
import { createFloat, drift, glowAt, HOME, inkOf, nudge, SONG_SECONDS, songAt, stepFloat } from "./motion";
import { paintBud, paintCable, type CableLook } from "./paint-cable";
import type { ZuneParams } from "./params";
import { ZUNE_FRAGMENT } from "./zune.glsl";

interface Scene {
  body: Rect;
  /** Side of the square GL canvas. */
  side: number;
  /** The cable's canvas. */
  air: Rect;
  /** The layer's right edge, less a margin. */
  room: number;
}
export interface ZuneParts {
  layer: HTMLElement;
  player: HTMLCanvasElement;
  cable: HTMLCanvasElement;
  params: ZuneParams;
}
/** Shader units per body height, and the camera's zoom. */
const TALL = 1.84;
const ZOOM = 0.72;
/** The cable leaves the plug here (shader units). */
const PLUG = [-0.266, 1.165, -0.01] as const;
/** The display ticks this often while a song plays quietly. */
const TICK_MS = 360;
/** A slow drift needs no more than thirty steps a second. */
const CALM_STEP = 0.031;

export function runZune({ layer, player, cable: cableCanvas, params }: ZuneParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const float = createFloat();
    const move = styleWriter(player, "transform");
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let cable: Cable | null = null;
    let look: CableLook | null = null;
    let drawn = "";
    let track = 0;
    let songStart = -1;
    let wheel = 0;
    let wheelV = 0;
    let listing = 0;
    let nextDrift = performance.now() + 2600;
    let clock = 0;
    /** Px the cable has crept since it was painted. */
    let airMoved = 0;
    /** Seconds not stepped yet, and until when a hand counts as being here. */
    let owed = 0;
    let handUntil = 0;
    let drawnAt = 0;

    const centre = (s: Scene): Point => ({ x: s.body.left + s.body.width / 2 + float.pose.x.x * s.body.height, y: s.body.top + s.body.height / 2 + float.pose.y.x * s.body.height });
    const turned = () => rotation(float.pose.yaw.x, float.pose.pitch.x, -float.pose.roll.x);
    const plugAt = (s: Scene): Point => {
      const m = turned();
      const [x, y, z] = [0, 3, 6].map((r) => m[r] * PLUG[0] + m[r + 1] * PLUG[1] + m[r + 2] * PLUG[2]);
      const k = ((5 / (5 - z)) * s.body.height) / TALL;
      const c = centre(s);
      return { x: c.x + x * k, y: c.y - y * k };
    };
    const draw = (fine: boolean, t: number) => {
      if (!gl) return;
      const p = float.pose;
      const song = songAt(songStart < 0 ? 9 : t);
      const key = [p.yaw.x, p.pitch.x, p.roll.x].map((v) => v.toFixed(3)).join() + `|${fine}|${clock.toFixed(2)}|${wheel.toFixed(3)}|${listing.toFixed(2)}|${song.wipe.toFixed(3)}`;
      if (key === drawn) return;
      drawn = key;
      const changing = songStart >= 0;
      gl.draw({
        uRot: turned(),
        uFine: fine ? 1 : 0,
        uTime: clock,
        uTrack: changing ? track - 1 : track,
        uInk: inkOf(changing ? track - 1 : track),
        uInkNext: inkOf(track),
        uWipe: changing ? song.wipe : 0,
        uPress: changing ? song.press : 0,
        uWheel: wheel,
        uList: listing,
        uGlow: changing ? glowAt(t) : 0,
      });
    };
    const put = (s: Scene) => {
      const c = centre(s);
      move(`translate3d(${(c.x - s.side / 2).toFixed(1)}px,${(c.y - s.side / 2).toFixed(1)}px,0)`);
    };
    const paintAir = (s: Scene, pulse: number | null) => {
      if (!ctx || !cable || !look) return;
      ctx.clearRect(0, 0, s.air.width, s.air.height);
      paintCable(ctx, cable, look, s.air.left, s.air.top, pulse, track);
    };

    return {
      id: "zune",
      place: (ledge) => {
        const at = besideLogo(ledge, { aspect: 0.58, share: 0.29 * params.size, phonePx: 78 * params.size, gap: 0.3, lift: ledge.phone ? 0.16 : 0.12 });
        const { left, top, width: w, height: h } = at.rect;
        const x = at.mode === "on-logo" ? left - h * 0.42 : left; // leave the cable its room
        return { body: { ...at.rect, left: x }, side: Math.round((2 * h) / TALL / ZOOM), air: { left: x - h * 0.2, top: top - h * 0.55, width: w + h * 1.1, height: h * 2 }, room: ledge.width - 14 };
      },
      paint: (s, dpr) => {
        const h = s.body.height;
        sizeGlCanvas(player, s.side, s.side, dpr);
        gl ??= createGlProp(player, ZUNE_FRAGMENT, {
          uKeyDir: normalize3([0.86, 0.42, 0.3]), // the nova burns on the right
          uKey: [1.12, 0.74, 0.46],
          uFill: [0.075, 0.075, 0.17],
          uRim: [0.22, 0.25, 0.13], // the olive layer, lit through
          uZoom: ZOOM,
          uPlay: 1,
        });
        ctx = sizeCanvas(cableCanvas, s.air.width, s.air.height, dpr)?.ctx ?? null;
        cableCanvas.style.left = `${s.air.left}px`;
        cableCanvas.style.top = `${s.air.top}px`;
        const r = h * 0.056;
        look = { h, buds: [paintBud(r, dpr, 21), paintBud(r, dpr, 22)], budSize: Math.ceil(r * 5) };
        const p = plugAt(s);
        cable = createCable(p.x, p.y, h, s.room - p.x);
        stepCable(cable, 0, p.x, p.y, h, float.pose.roll.x);
        drawn = "";
        put(s);
        draw(true, 9);
        paintAir(s, null);
      },
      still: (s) => {
        put(s);
        draw(true, 9);
        paintAir(s, null);
      },
      frame: (now, since) => {
        const s = api.scene();
        if (!s || !cable) return false;
        owed += since;
        const calm = songStart < 0 && now > handUntil && Math.abs(wheelV) < 0.05 && listing === 0;
        if (calm && owed < CALM_STEP && since > 0) return true;
        const dt = Math.min(owed, 0.05);
        owed = 0;
        clock = Math.floor(now / 80) * 0.08;
        if (now > nextDrift) {
          drift(float, rng);
          nextDrift = now + (params.drift + 10 + 7 * rng()) * 1000;
        }
        const floating = stepFloat(float, dt);
        wheel += wheelV * dt;
        wheelV *= Math.exp(-dt * 2.6);
        const spinning = Math.abs(wheelV) > 0.05;
        listing = clamp(listing + (Math.abs(wheelV) > 0.6 ? 5 : -1.6) * dt, 0, 1);
        const t = songStart < 0 ? 0 : (now - songStart) / 1000;
        const song = songStart < 0 ? null : songAt(t);
        if (song && t > SONG_SECONDS) songStart = -1;
        if (song?.pulse && song.pulse > 0.86 && song.pulse < 0.9) {
          for (const [i, f] of cable.forks.entries()) shove(f[f.length - 1], s.body.height * 0.5, s.body.height * (i ? 0.7 : -0.9));
        }
        const p = plugAt(s);
        const cableSpeed = stepCable(cable, dt, p.x, p.y, s.body.height, float.pose.roll.x - HOME.roll);
        const trailing = cableSpeed > 3;
        const busy = floating || spinning || songStart >= 0 || (listing > 0 && listing < 1);
        put(s);
        // The body is moved by its transform every step; a slow turn needs a new picture only thirty times a second.
        const turning = Math.abs(float.pose.yaw.v) + Math.abs(float.pose.pitch.v) + Math.abs(float.pose.roll.v);
        if (!busy || turning > 0.9 || now - drawnAt > 30) {
          drawnAt = now;
          draw(!busy || (Math.abs(float.pose.yaw.v) < 0.25 && !spinning && songStart < 0), t); // slow drifts keep their smooth edge
        }
        airMoved += cableSpeed * dt;
        if (song || airMoved > 0.35 || (!busy && !trailing && airMoved > 0)) {
          airMoved = 0;
          paintAir(s, song?.pulse ?? null);
        }
        if (busy || trailing) return true;
        api.wakeIn(Math.min(TICK_MS, Math.max(16, nextDrift - now)));
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const c = centre(s);
        return { left: c.x - s.body.width / 2, top: c.y - s.body.height / 2, width: s.body.width, height: s.body.height };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const c = centre(s);
        const h = s.body.height;
        const [dx, dy] = [(c.x - p.x) / h, (c.y - p.y) / h];
        const near = 1 - Math.hypot(dx, dy) / 0.8;
        if (near <= 0) return false;
        handUntil = performance.now() + 2500;
        nudge(float, dx, dy, near, Math.hypot(p.vx, p.vy) / h);
        nextDrift = Math.max(nextDrift, performance.now() + 2500);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const c = centre(s);
        if (Math.abs(x - c.x) > s.body.width * 0.62 || Math.abs(y - c.y) > s.body.height * 0.62) return false;
        track += 1;
        songStart = performance.now();
        float.pose.pitch.v -= 1.1;
        float.pose.yaw.v += float.pose.yaw.x > 0.5 ? -2.4 : 2.6;
        float.pose.roll.v += 0.35;
        float.pose.x.v += 0.1;
        if (cable) shove(cable.main[4], 0, -s.body.height * 1.6);
        return true;
      },
      onScroll: (dy) => {
        wheelV = clamp(wheelV + dy * 0.05, -9, 9);
        float.pose.pitch.v += clamp(dy * 0.0016, -0.2, 0.2);
      },
      force: { next: () => void (track += 1) },
      dispose: () => gl?.dispose(),
    };
  });
}
