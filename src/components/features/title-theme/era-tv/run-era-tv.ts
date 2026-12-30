import { backdropPoint, clamp, createGlProp, createRng, measureBackdrop, randomSeed, relRect, runProp, sizeCanvas, sizeGlCanvas, smoothstep, stepSpring, styleWriter, type LogoLedge, type Rect, type Spring } from "../kit";
import { bakeSet, makeSnow, type Baked } from "./bake";
import type { EraTvParams } from "./params";
import { drawPicture, lumaOf, PIC, programme } from "./pictures";
import { SCREEN_FRAGMENT } from "./screen.glsl";
import { BREAK_S, CHANGE_S, drawSeam, SEAM_S, seamAt, withSnow } from "./seam";
import { CAMERA, onTube, project, SETS, tubeOutline, VIEW } from "./sets";

interface Scene {
  /** The square all four sets are drawn in, hero px. */
  square: Rect;
  /** Px per shader unit. */
  u: number;
  phone: boolean;
}
export interface EraTvParts {
  layer: HTMLElement;
  wall: HTMLCanvasElement;
  halo: HTMLCanvasElement;
  set: HTMLCanvasElement;
  glass: HTMLCanvasElement;
  params: EraTvParams;
}

/** Where she begins in the picture, as a share of its width: the set stays on the wall left of her. */
export const HER = 0.385;

/** Pure: right of the title on its own feet, a little below the letters; in the picture's left corner on phones. Smaller when `herX` is near. */
export function placeSet(l: LogoLedge, clearLeft: number, herX: number, size: number): Scene | null {
  const ink = l.ink ?? { left: l.width * 0.05, top: l.height * 0.4, width: l.width * 0.32, height: l.height * 0.2 };
  const from = Math.max(ink.left + ink.width, clearLeft);
  const u = l.phone ? 45 * size : Math.min(clamp(l.height * 0.196, 84, 138) * size, (herX - from) / 2.35);
  const side = u * 2 * VIEW.half;
  const feet = project(0, -0.95, 0.2);
  const x = l.phone ? 78 : from + u * 1.3;
  const floor = l.phone ? Math.max(140, ink.top - 12) : Math.min(l.height * 0.86, ink.top + ink.height + u * 1.3);
  if (u < 45 * Math.min(1, size) || x + u * 1.15 > l.width - 8) return null;
  return { square: { left: x - side / 2, top: floor - feet.y * side, width: side, height: side }, u, phone: l.phone };
}

export function runEraTv({ layer, wall, halo, set, glass, params }: EraTvParts): () => void {
  const rng = createRng(randomSeed());
  const gl = createGlProp(glass, SCREEN_FRAGMENT, CAMERA);
  const pic = document.createElement("canvas");
  [pic.width, pic.height] = [PIC.w, PIC.h];
  const picCtx = pic.getContext("2d", { willReadFrequently: true });
  const snow = makeSnow();
  const move = [styleWriter(set, "transform"), styleWriter(glass, "transform")];
  const seen = styleWriter(glass, "visibility");
  const glow = styleWriter(halo, "opacity");
  let texture: WebGLTexture | null = null;
  const upload = () => {
    const g = glass.getContext("webgl2");
    if (!g || g.isContextLost()) return;
    if (!texture) {
      texture = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, texture);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    }
    g.bindTexture(g.TEXTURE_2D, texture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, pic);
  };

  const stop = runProp<Scene>(layer, (api) => {
    let era = params.era;
    let next = (era + 1) % SETS.length;
    const baked: (Baked | null | undefined)[] = [];
    let cancel: (() => void) | null = null;
    /** Bitmaps of another size: shown until the new ones are there. */
    const stale = new Set<number>();
    let bakedAt = "";
    let round = 0;
    let ratio = 1;
    let ctx: CanvasRenderingContext2D | null = null;
    let pair: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
    let view = { uZoom: 1, uShift: [0, 0] };
    let time = 0;
    let on = 0;
    let last = 0;
    let lastPic = -1;
    let shown = "";
    let change: number | null = null;
    let lastSeam = 0;
    let handUntil = 0;
    let tear = 0;
    let hex = 0;
    const spot = { x: 0, y: 0 };
    const roll: Spring = { x: 0, v: 0 };
    const thump: Spring = { x: 0, v: 0 };

    const setGlass = (s: Scene) => {
      // The live canvas covers only the glass.
      const side = s.square.width;
      const pts = tubeOutline(SETS[era].tube, 0.01, 40);
      const [xs, ys] = [pts.map((p) => p.x * side), pts.map((p) => p.y * side)];
      const [l, t] = [Math.floor(Math.min(...xs)) - 1, Math.floor(Math.min(...ys)) - 1];
      const [w, h] = [Math.ceil(Math.max(...xs)) + 1 - l, Math.ceil(Math.max(...ys)) + 1 - t];
      const dpr = sizeGlCanvas(glass, w, h, ratio);
      glass.style.left = `${s.square.left + l}px`;
      glass.style.top = `${s.square.top + t}px`;
      const small = Math.min(glass.width, glass.height);
      const px = (2 * VIEW.half) / side;
      view = { uZoom: (side * dpr) / (small * VIEW.half), uShift: [-(l + w / 2 - side / 2) * px, -VIEW.midY + (t + h / 2 - side / 2) * px] };
    };
    const paintWall = (s: Scene) => {
      const b = baked[era];
      const side = s.square.width;
      const c = sizeCanvas(wall, side * 1.5, side * 1.3, 1)?.ctx;
      wall.style.left = `${s.square.left - side * 0.32}px`;
      wall.style.top = `${s.square.top - side * 0.08}px`;
      if (c && b) {
        c.clearRect(0, 0, side * 1.5, side * 1.3);
        c.globalAlpha = 0.62;
        c.drawImage(b.shadow, side * 0.2, side * 0.12, side, side);
        const foot = project(0, SETS[era].body.bottom, 0);
        c.globalAlpha = 1;
        c.save();
        c.translate(side * (0.32 + foot.x), side * (0.08 + foot.y));
        c.scale(1, 0.13);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, side * 0.46);
        g.addColorStop(0, "rgba(0,0,0,0.8)");
        g.addColorStop(0.6, "rgba(0,0,0,0.42)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(-side / 2, -side / 2, side, side);
        c.restore();
      }
      // Broadcast light on the paper behind.
      const r = side * 0.95;
      const h = sizeCanvas(halo, r * 2, r * 2, 0.5)?.ctx;
      const at = project(SETS[era].tube.x, SETS[era].tube.y, 0.3);
      halo.style.left = `${s.square.left + at.x * side - r}px`;
      halo.style.top = `${s.square.top + at.y * side - r}px`;
      if (!h) return;
      const tint = SETS[era].light.map((v) => Math.round(v * 255)).join(",");
      const g = h.createRadialGradient(r, r, r * 0.12, r, r, r);
      for (const [k, a] of [[0, 0.46], [0.28, 0.28], [0.6, 0.09], [1, 0]]) g.addColorStop(k, `rgba(${tint},${a})`);
      h.clearRect(0, 0, r * 2, r * 2);
      h.fillStyle = g;
      h.fillRect(0, 0, r * 2, r * 2);
    };
    const paintSet = (s: Scene, light: number, red: number) => {
      const b = baked[era];
      if (!ctx || !b) return;
      const side = s.square.width;
      ctx.clearRect(0, 0, side, side);
      ctx.drawImage(b.body, 0, 0, side, side);
      ctx.globalAlpha = clamp(light * (1 - red * 0.6), 0, 1);
      ctx.drawImage(b.beam, 0, 0, side, side);
      if (red > 0.02) {
        ctx.globalAlpha = clamp(red * 0.68, 0, 1);
        ctx.drawImage(b.red, 0, 0, side, side);
      }
      ctx.globalAlpha = 1;
    };
    /** The picture, the glass and what they light. `warm` 0..1 = the tube coming up. */
    const paintGlass = (s: Scene, noise: number, warm: number, still = false) => {
      const tube = SETS[era].tube;
      const p = programme(on);
      // A film's twelve pictures a second; a card only once.
      const key = p.card ? `card${era}` : `${era}:${Math.floor(on * 12.5)}`;
      if (picCtx && key !== shown) {
        shown = key;
        drawPicture(picCtx, era, on);
        upload();
      }
      const cut = still ? 0 : smoothstep(0.3, 0.05, p.since) * (on > 0.5 ? 1 : 0);
      const blink = still ? 1 : 0.965 + 0.035 * Math.sin(time * 31) * Math.sin(time * 7.3);
      const luma = (0.96 + 0.04 * Math.sin(time * 2.1)) * blink;
      const jump = hex > 0.02 ? hex * (0.35 + 0.65 * Number(Math.sin(time * 47) + Math.sin(time * 29.3) > -0.5)) : 0;
      gl?.draw({
        ...view,
        uTube: [tube.x, tube.y, tube.z],
        uHalf: [tube.w, tube.h],
        uBow: tube.bow,
        uCorner: tube.r,
        uT: time,
        uSeed: era * 13,
        uTear: Math.max(tear, cut * 0.6),
        uTearY: spot.y,
        uNoise: Math.max(noise, cut * 0.8, SETS[era].colour ? 0.03 : 0.06),
        uRoll: roll.x,
        uWarm: warm,
        uLuma: luma,
        uColour: SETS[era].colour ? 1 : 0,
        uLine: (s.phone ? 2 : 2.6) * ratio,
        uHex: [(spot.x * tube.w) / tube.h, spot.y, jump],
      });
      const lit = lumaOf(era, p.card) * blink * Math.min(1, warm * 1.2) * (0.9 + 0.1 * noise);
      paintSet(s, lit, jump);
      glow((lit * (1 - 0.5 * jump)).toFixed(2));
    };
    const show = (s: Scene) => {
      setGlass(s);
      paintWall(s);
      shown = "";
    };
    /** Cabinets one at a time, the one on show first, then the one after it. */
    const bakeNext = (s: Scene) => {
      const order = [0, 1, 2, 3].map((i) => (era + i) % SETS.length);
      const want = order.find((i) => baked[i] === undefined || stale.has(i));
      if (want === undefined || cancel) return;
      const mine = round;
      if (gl && !gl.lost && !gl.ready) {
        // The glass first, drawn once: asking a program for its uniforms while another one compiles holds up the page.
        window.setTimeout(() => mine === round && bakeNext(s), 60);
        return;
      }
      if (!baked.length) {
        setGlass(s);
        paintGlass(s, 1, 1);
      }
      cancel = bakeSet(want, s.square.width, ratio, (b) => {
        cancel = null;
        if (mine !== round) return;
        const first = !baked[want];
        baked[want] = b;
        stale.delete(want);
        const live = api.scene() ?? s;
        if (want === era && b) {
          show(live);
          seen("visible");
          if (first) layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
          paintGlass(live, 0, 1, api.reducedMotion);
          api.wake();
        }
        if (!api.reducedMotion) window.setTimeout(() => mine === round && bakeNext(live), want === era ? 900 : 250);
      });
    };
    const begin = () => {
      change = 0;
      lastSeam = 0;
      roll.v = 0.8;
      next = (era + 1) % SETS.length;
      while (baked[next] === null && next !== era) next = (next + 1) % SETS.length;
    };
    const stepChange = (s: Scene, dt: number, now: number) => {
      if (change === null) return;
      const before = change;
      change += dt;
      const [a, b] = [baked[era], baked[next]];
      // Its next cabinet is still being built: it keeps breaking up until then.
      if (!b && change > BREAK_S * 0.9 && before <= BREAK_S) change = before > 0.2 ? before : change;
      if (change < BREAK_S || !b || !a) {
        tear = 1;
        hex = Math.max(hex, 0.9);
        paintGlass(s, 0.25 + 0.6 * smoothstep(0.05, BREAK_S, change), 1);
        return;
      }
      if (change < BREAK_S + SEAM_S) {
        seen("hidden");
        if (now - lastSeam < 30 || !ctx) return;
        lastSeam = now;
        const px = set.width;
        pair ??= [document.createElement("canvas"), document.createElement("canvas")];
        const [ca, cb] = pair.map((el) => {
          if (el.width !== px) el.width = el.height = px;
          return el.getContext("2d");
        });
        if (!ca || !cb) return;
        withSnow(ca, px, a, snow, rng, ratio);
        withSnow(cb, px, b, snow, rng, ratio);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawSeam(ctx, px, ratio * (s.phone ? 0.6 : 1), pair[0], pair[1], seamAt(change), px * 0.02, px * 0.93, rng);
        ctx.restore();
        glow((0.5 + rng() * 0.5).toFixed(2));
        return;
      }
      if (before < BREAK_S + SEAM_S) {
        era = next;
        on = 0;
        show(s);
        seen("visible");
        // It drops onto its feet.
        thump.v = -26;
        roll.x = 0.72;
        roll.v = 0;
      }
      const k = (change - BREAK_S - SEAM_S) / (CHANGE_S - BREAK_S - SEAM_S);
      hex = Math.max(0, hex - dt * 3);
      paintGlass(s, 1 - smoothstep(0.25, 0.95, k), 1);
      if (k >= 1) change = null;
    };

    return {
      id: "era-tv",
      place: (ledge, section, origin) => {
        const quote = section.querySelector("blockquote")?.getBoundingClientRect();
        const picture = measureBackdrop(section, origin);
        const herX = picture ? backdropPoint(picture, HER, 0.6).x : ledge.width * 0.58;
        return placeSet(ledge, quote && !ledge.phone ? relRect(quote, origin).left + quote.width : 0, herX, params.size);
      },
      paint: (s, dpr) => {
        const { left, top, width } = s.square;
        change = null;
        ratio = dpr;
        seen(baked[era] ? "visible" : "hidden");
        ctx = sizeCanvas(set, width, width, dpr)?.ctx ?? null;
        set.style.left = `${left}px`;
        set.style.top = `${top}px`;
        if (baked[era]) {
          show(s);
          paintGlass(s, 0, 1, api.reducedMotion);
        }
        // The title settling moves the set but does not change it: keep what is drawn.
        const now = `${width}x${dpr}`;
        if (now === bakedAt) return;
        bakedAt = now;
        round++;
        cancel?.();
        cancel = null;
        baked.forEach((b, i) => b && stale.add(i));
        bakeNext(s);
      },
      still: (s) => {
        on = 1.35;
        paintGlass(s, 0, 1, true);
      },
      frame: (now) => {
        const s = api.scene();
        if (!s || !baked[era]) return false;
        const dt = last ? clamp((now - last) / 1000, 0, 0.12) : 1 / 60;
        last = now;
        time += dt;
        on += dt;
        const p = api.pointer();
        const side = s.square.width;
        const near = p !== null && now < handUntil;
        if (near) {
          const q = onTube(SETS[era].tube, (p.x - s.square.left) / side, (p.y - s.square.top) / side);
          const k = 1 - Math.exp(-dt * 10);
          spot.x += (clamp(q.x, -0.62, 0.62) - spot.x) * k;
          spot.y += (clamp(q.y, -0.5, 0.5) - spot.y) * k;
        }
        const ease = 1 - Math.exp(-dt * (near ? 9 : 5));
        tear += ((near ? 0.62 : 0) - tear) * ease;
        hex += ((near ? 1 : 0) - hex) * ease;
        stepSpring(roll, Math.round(roll.x), dt, 1.5, 0.75);
        stepSpring(thump, 0, dt, 7, 0.34);
        const drop = `translateY(${(-thump.x * (s.phone ? 0.5 : 1)).toFixed(2)}px)`;
        for (const write of move) write(drop);
        if (change === null && on > params.every) begin();
        if (change !== null) stepChange(s, dt, now);
        else {
          const lively = near || tear > 0.02 || Math.abs(roll.v) > 0.02;
          if (lively || now - lastPic > 74) {
            lastPic = now;
            paintGlass(s, 0, 1);
          }
        }
        if (change !== null || near || tear > 0.02 || hex > 0.02 || Math.abs(roll.v) > 0.02 || Math.abs(thump.v) > 0.5) return true;
        api.wakeIn(80);
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const { left, right, top, bottom } = SETS[era].body;
        const pts = [left, right].flatMap((x) => [top, bottom].flatMap((y) => [project(x, y, 0.35), project(x, y, -0.35)]));
        const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
        const side = s.square.width;
        const [l, t] = [Math.min(...xs) * side, Math.min(...ys) * side];
        return { left: s.square.left + l, top: s.square.top + t, width: Math.max(...xs) * side - l, height: Math.max(...ys) * side - t };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !baked[era]) return false;
        const [cx, cy] = [s.square.left + s.square.width / 2, s.square.top + s.square.height * 0.52];
        if (Math.hypot(p.x - cx, p.y - cy) > s.u * 1.75) return false;
        handUntil = performance.now() + 1800;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || change !== null || !baked[era]) return false;
        const [cx, cy] = [s.square.left + s.square.width / 2, s.square.top + s.square.height * 0.55];
        if (Math.abs(x - cx) > s.u * 1.15 || Math.abs(y - cy) > s.u * 1.15) return false;
        begin();
        thump.v = 14;
        return true;
      },
      onScroll: (dy) => {
        // Vertical hold: the picture slips and catches again.
        roll.v += clamp(dy * 0.03, -2.4, 2.4);
      },
      dispose: () => {
        round++;
        cancel?.();
        gl?.dispose();
      },
    };
  });
  return stop;
}
