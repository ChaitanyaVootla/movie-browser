import { backdropPoint, between, clamp, createGlProp, createRng, measureBackdrop, randomSeed, relRect, runProp, sizeCanvas, sizeGlCanvas, smoothstep, stepSpring, type LogoLedge, type Rect, type Spring } from "../kit";
import { createDusk } from "../studio-light/dusk";
import { BURP_AT, createDrips, DONE_AT, OPEN_AT, poseAt, stepDrips, stepDrops, type Drop } from "./motion";
import type { PortalParams } from "./params";
import { ASPECT, DRIPS, PORTAL_FRAGMENT } from "./shader";
import { makeSprites, THINGS, type Sprites, type Thing } from "./things";

export interface Spot {
  x: number;
  y: number;
  /** Half height, px. */
  u: number;
}
interface Scene {
  spots: Spot[];
  /** Where slime and things fly. */
  stage: Rect;
  thing: number;
  phone: boolean;
}
export interface PortalParts {
  layer: HTMLElement;
  portal: HTMLCanvasElement;
  bits: HTMLCanvasElement;
  params: PortalParams;
}
/** The portal's canvas in half-heights: left/right, above, below its centre. */
const ROOM = { side: 1.72, up: 1.7, down: 1.95 };

/** Where Rick's hand with the portal gun begins in the picture, as a share of its width: it opens in front of him, never over him. */
export const HIM = 0.4;

/** Pure: the first spot is home; the others are where it may turn up next. All right of the title and left of `himX`, or over the picture's dark side on phones. */
export function placeSpots(l: LogoLedge, clearLeft: number, himX: number, size: number): Spot[] {
  const ink = l.ink ?? { left: l.width * 0.05, top: l.height * 0.35, width: l.width * 0.32, height: l.height * 0.25 };
  if (l.phone) {
    const u = 41 * size;
    const floor = Math.max(130, ink.top - 6);
    return [
      { x: 76, y: floor * 0.52, u },
      { x: 113, y: floor * 0.38, u: u * 0.86 },
      { x: 46, y: floor * 0.62, u: u * 0.94 },
    ];
  }
  const u = clamp(l.height * 0.186, 74, 132) * size;
  const right = ink.left + ink.width;
  const x = Math.max(right + u * (ASPECT + 0.7), clearLeft + u * (ASPECT + 0.12));
  const y = clamp(ink.top + ink.height * 0.5, u * 1.25, l.height - u * 1.9);
  return [
    { x, y, u },
    { x: x + u * 1.46, y: y - u * 0.36, u: u * 0.9 },
    { x: x + u * 0.78, y: Math.min(y + u * 0.72, l.height - u * 1.35), u: u * 0.94 },
    // No room to the side: it comes back a little higher or lower.
    { x: x + u * 0.08, y: y - u * 0.3, u: u * 0.9 },
    { x: x - u * 0.02, y: y + u * 0.42, u: u * 0.92 },
  ]
    .filter((s) => s.x + s.u * ASPECT < himX)
    .slice(0, 3);
}

export function runPortal({ layer, portal, bits, params }: PortalParts): () => void {
  const rng = createRng(randomSeed());
  const gl = createGlProp(portal, PORTAL_FRAGMENT);
  const dusk = createDusk(0.95);
  return runProp<Scene>(layer, (api) => {
    let at = 0;
    let next = 0;
    let time = 0;
    let spin = 0;
    let rush = 0;
    let click: number | null = null;
    let burped = false;
    let splatted = false;
    let last = 0;
    let handUntil = 0;
    let dirty = false;
    let bag: Thing[] = [];
    let thing: { kind: Thing; x: number; y: number; vx: number; vy: number; a: number; va: number; t: number } | null = null;
    let drops: Drop[] = [];
    let sprites: Sprites | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let ratio = 1;
    const drips = createDrips(rng);
    const bulge: Spring = { x: 0, v: 0 };
    const wob: Spring[] = [
      { x: 0, v: 0 },
      { x: 0, v: 0 },
    ];
    const toward = { x: 1, y: 0 };
    const lean = { x: 0, y: 0 };

    const spot = (s: Scene): Spot => s.spots[Math.min(at, s.spots.length - 1)];
    const paintPortal = (s: Scene) => {
      const { x, y, u } = spot(s);
      const pose = poseAt(click);
      portal.style.transform = `translate(${x - ROOM.side * u}px, ${y - ROOM.up * u}px)`;
      if (pose.sx <= 0.01) {
        portal.style.visibility = "hidden";
        return;
      }
      portal.style.visibility = "visible";
      const k = (portal.width / (ROOM.side * 2 * s.spots[0].u)) * (u / s.spots[0].u);
      const uniforms: Record<string, number | number[]> = {
        // The canvas is sized for the first spot; smaller ones use less of it.
        uCentre: [ROOM.side * u * (portal.width / (ROOM.side * 2 * s.spots[0].u)), portal.height - ROOM.up * u * (portal.width / (ROOM.side * 2 * s.spots[0].u))],
        uPx: k * s.spots[0].u,
        uInk: (s.phone ? 1.7 : 2.4) * ratio,
        uScale: [Math.max(0.02, pose.sx), Math.max(0.02, pose.sy)],
        uWob: [wob[0].x, wob[1].x],
        uLean: [lean.x, lean.y],
        uBulge: [toward.x, toward.y, bulge.x],
        uT: time,
        uSpin: spin,
        uSplat: pose.splat,
        uGape: pose.gape,
        uGlow: pose.glow,
      };
      const open = click === null ? 1 : smoothstep(OPEN_AT + 0.25, OPEN_AT + 0.7, click);
      for (let i = 0; i < DRIPS; i++) uniforms[`uDrip[${i}]`] = [drips[i].x, drips[i].len * open, drips[i].r];
      gl?.draw(uniforms);
    };
    const paintBits = (s: Scene) => {
      if (!ctx || !sprites || (!drops.length && !thing && !dirty)) return;
      dirty = drops.length > 0 || thing !== null;
      const { stage } = s;
      ctx.clearRect(0, 0, stage.width, stage.height);
      const fade = (y: number) => smoothstep(stage.top + stage.height, stage.top + stage.height * 0.86, y);
      ctx.save();
      ctx.translate(-stage.left, -stage.top);
      for (const d of drops) {
        const v = Math.hypot(d.vx, d.vy);
        const long = 1 + Math.min(0.9, v / 700);
        ctx.save();
        ctx.translate(d.x, d.y);
        if (v > 20) ctx.rotate(Math.atan2(d.vy, d.vx) - Math.PI / 2);
        ctx.globalAlpha = fade(d.y);
        // The drawing is a hanging drop: its thin end trails.
        ctx.drawImage(sprites.drop, -d.r * 1.35, -d.r * 1.35 * long, d.r * 2.7, d.r * 2.7 * long);
        ctx.restore();
      }
      if (thing) {
        // Out of the throat toward us: small and far first.
        const size = s.thing * (0.3 + 0.7 * smoothstep(0, 0.26, thing.t) + 0.35 * smoothstep(0.2, 1.1, thing.t));
        ctx.save();
        ctx.translate(thing.x, thing.y);
        ctx.rotate(thing.a);
        ctx.globalAlpha = fade(thing.y);
        ctx.drawImage(sprites.things[thing.kind], -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.restore();
    };
    const spray = (s: Scene, n: number, speed: number, up: number) => {
      const { x, y, u } = spot(s);
      for (let i = 0; i < n; i++) {
        const a = ((i + rng() * 0.8) / n) * Math.PI * 2;
        const v = speed * between(rng, 0.45, 1.1);
        drops.push({ x: x + Math.cos(a) * u * ASPECT * 0.86, y: y + Math.sin(a) * u * 0.86, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, r: u * between(rng, 0.03, 0.085) });
      }
    };
    const burp = (s: Scene) => {
      const { x, y, u } = spot(s);
      if (!bag.length) bag = [...THINGS].sort(() => rng() - 0.5);
      const kind = bag.pop() ?? "crystal";
      // Always away from the title.
      const vx = u * between(rng, 0.55, 1.25) * (at === 1 && rng() < 0.5 ? -0.5 : 1);
      thing = { kind, x, y: y + u * 0.08, vx, vy: -u * between(rng, 3.9, 4.5), a: between(rng, -0.6, 0.6), va: between(rng, 3, 6.5) * (rng() < 0.5 ? -1 : 1), t: 0 };
      for (let i = 0; i < 7; i++) drops.push({ x: x + between(rng, -0.2, 0.2) * u, y, vx: vx + u * between(rng, -1.4, 1.4), vy: -u * between(rng, 2, 4.6), r: u * between(rng, 0.03, 0.065) });
      wob[0].v += 1.2;
    };
    const step = (s: Scene, dt: number, now: number) => {
      time += dt;
      spin += dt * params.swirl * (0.2 + 2.6 * rush);
      rush *= Math.exp(-dt * 1.9);
      const { x, y, u } = spot(s);
      const p = api.pointer();
      const hand = p !== null && now < handUntil && click === null;
      let [want, lx, ly] = [0, 0, 0];
      if (hand) {
        const [dx, dy] = [(p.x - x) / u, -(p.y - y) / u];
        const d = Math.hypot(dx / ASPECT, dy) || 1;
        const k = 1 - Math.exp(-dt * 9);
        const l = Math.hypot(dx, dy) || 1;
        toward.x += (dx / l - toward.x) * k;
        toward.y += (dy / l - toward.y) * k;
        const n = Math.hypot(toward.x, toward.y) || 1;
        [toward.x, toward.y] = [toward.x / n, toward.y / n];
        // Outside, the rim reaches for it; inside, the whole swirl gathers under it.
        want = d > 0.8 ? 0.5 * smoothstep(2.5, 1.15, d) : 0.15;
        if (d < 1) [lx, ly] = [clamp(dx, -0.4, 0.4), clamp(dy, -0.4, 0.4)];
      }
      stepSpring(bulge, want, dt, 1.9, 0.26);
      stepSpring(wob[0], 0, dt, 2.3, 0.14);
      stepSpring(wob[1], 0, dt, 3.1, 0.14);
      const q = 1 - Math.exp(-dt * 3.4);
      lean.x += (lx - lean.x) * q;
      lean.y += (ly - lean.y) * q;
      const gravity = u * 11;
      if (click === null || click > OPEN_AT + 0.7)
        for (const d of stepDrips(drips, dt, rng, 1 + rush * 3)) drops.push({ x: x + d.x * u, y: y - d.y * u, vx: 0, vy: u * 0.3, r: d.r * u });
      drops = stepDrops(drops, dt, gravity, s.stage.top + s.stage.height);
      if (thing) {
        thing.t += dt;
        thing.vy += gravity * 0.92 * dt;
        thing.x += thing.vx * dt;
        thing.y += thing.vy * dt;
        thing.a += thing.va * dt;
        if (thing.y > s.stage.top + s.stage.height + s.thing) thing = null;
      }
      if (click === null) return;
      click += dt;
      if (click > 0.21 && click < OPEN_AT) at = next;
      if (click > OPEN_AT && !splatted) {
        splatted = true;
        spray(s, s.phone ? 9 : 15, u * 3.6, u * 1.1);
        wob[1].v = 1.6;
      }
      if (click > BURP_AT && !burped) {
        burped = true;
        burp(s);
      }
      if (click > DONE_AT) click = null;
    };

    return {
      id: "portal",
      place: (ledge, section, origin) => {
        const quote = section.querySelector("blockquote")?.getBoundingClientRect();
        const picture = measureBackdrop(section, origin);
        const words = Math.max(quote ? relRect(quote, origin).left + quote.width : 0, ledge.ink ? ledge.ink.left + ledge.ink.width : 0);
        dusk.place(ledge.phone ? null : picture, ledge.width, words);
        const himX = picture ? backdropPoint(picture, HIM, 0.5).x : ledge.width * 0.74;
        const spots = placeSpots(ledge, quote && !ledge.phone ? relRect(quote, origin).left + quote.width : 0, himX, params.size);
        if (!spots.length) return null;
        const far = Math.max(...spots.map((p) => p.x + p.u * ASPECT));
        if (far > ledge.width - 10) return null;
        const left = Math.min(...spots.map((p) => p.x - p.u * 1.5));
        const bottom = ledge.phone ? (ledge.ink?.top ?? 190) + 2 : ledge.height;
        return { spots, stage: { left: Math.max(0, left), top: 0, width: Math.min(ledge.width, far + spots[0].u * 1.5) - Math.max(0, left), height: bottom }, thing: spots[0].u * 0.62, phone: ledge.phone };
      },
      paint: (s, dpr) => {
        const u = s.spots[0].u;
        ratio = sizeGlCanvas(portal, ROOM.side * 2 * u, (ROOM.up + ROOM.down) * u, dpr);
        ctx = sizeCanvas(bits, s.stage.width, s.stage.height, dpr)?.ctx ?? null;
        bits.style.left = `${s.stage.left}px`;
        bits.style.top = `${s.stage.top}px`;
        sprites = makeSprites(s.thing, dpr);
        dirty = true;
        paintPortal(s);
        paintBits(s);
      },
      still: (s) => paintPortal(s),
      frame: (now) => {
        const s = api.scene();
        if (!s) return false;
        const dt = last ? clamp((now - last) / 1000, 0, 0.1) : 1 / 60;
        last = now;
        // In steps short enough for the slap and the arcs.
        for (let left = dt; left > 0; left -= 1 / 40) step(s, Math.min(left, 1 / 40), now);
        paintPortal(s);
        paintBits(s);
        const wobbling = [bulge, ...wob].some((w) => Math.abs(w.v) > 0.03);
        if (click !== null || thing || drops.length || now < handUntil || wobbling || rush > 0.03) return true;
        api.wakeIn(50);
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const { x, y, u } = spot(s);
        return { left: x - u * ASPECT, top: y - u, width: u * 2 * ASPECT, height: u * 2 };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || click !== null) return false;
        const { x, y, u } = spot(s);
        if (Math.hypot((p.x - x) / ASPECT, p.y - y) > u * 2.5) return false;
        handUntil = performance.now() + 2200;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || click !== null) return false;
        const o = spot(s);
        if (Math.hypot((x - o.x) / ASPECT, y - o.y) > o.u * 1.3) return false;
        click = 0;
        burped = splatted = false;
        next = (at + 1 + Math.floor(rng() * (s.spots.length - 1))) % s.spots.length;
        spray(s, s.phone ? 4 : 7, o.u * 1.1, 0);
        return true;
      },
      onScroll: (dy) => {
        rush = Math.min(1, rush + Math.abs(dy) / 260);
        wob[0].v += clamp(dy * 0.006, -0.7, 0.7);
      },
      dispose: () => {
        dusk.remove();
        gl?.dispose();
      },
    };
  });
}
