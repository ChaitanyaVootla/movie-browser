/** Mounts the ink on the title: measures the page, reads the logo's letters, feeds input and time to `ink.ts` and draws. */
import { backdropPoint, createRng, fadeIn, heroLogoElement, loadReadableCopy, measureBackdrop, NAVBAR_PX, randomSeed, readAlpha, relRect, runProp, sizeGlCanvas, styleWriter } from "../kit";
import { piecemeal } from "../beast-case/piecemeal";
import { climbMap } from "./climb";
import { createInk, type Ink } from "./ink";
import { createInkGl } from "./ink-gl";
import { FIGURE, onHer, roomFor, type InkRoom } from "./layout";
import { packLevels } from "./levels";
import type { InkParams } from "./params";
import { FOOT, LOGO, type Vec } from "./space";

export interface InkOptions {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  glow: HTMLElement;
  params: InkParams;
}

export function runLivingInk({ layer, canvas, glow, params }: InkOptions): () => void {
  return runProp<InkRoom>(layer, (api) => {
    const random = createRng(randomSeed());
    let ink: Ink | null = null;
    let logoSrc = "";
    let stopReading = () => {};
    let disposed = false;
    let begun = false;
    let nextWhim = 0;
    let nextStorm = 0;
    let far = false;
    const glowAlpha = styleWriter(glow, "opacity");

    const gl = createInkGl(canvas, () => {
      if (disposed || !ink) return;
      if (!begun) fadeIn(canvas);
      if (api.reducedMotion) still();
      else if (!begun) {
        begun = true;
        ink.begin();
        nextWhim = performance.now() + 3000;
        nextStorm = performance.now() + params.storm * 500;
      }
      api.wake();
    });

    /** Reads the letters once per logo; everything after works in its units. */
    function read(section: HTMLElement): void {
      const shown = heroLogoElement(section);
      if (!(shown instanceof HTMLImageElement) || shown.naturalWidth < 8) return;
      const src = shown.currentSrc || shown.src;
      if (src === logoSrc) return;
      logoSrc = src;
      stopReading();
      void loadReadableCopy(shown, "living-ink").then((copy) => {
        const alpha = copy && !disposed && logoSrc === src ? readAlpha(copy, LOGO.w, LOGO.h) : null;
        if (!copy || !alpha) return;
        stopReading = piecemeal(climbMap(alpha), (map) => {
          if (disposed || !map.letters.length) return;
          ink = createInk(map, params.depth, random);
          const room = api.scene();
          if (room) ink.setRoom(room);
          gl.picture(map.field, copy);
        }, 5);
      });
    }

    function render(room: InkRoom): void {
      if (!ink || !gl.ready) return;
      gl.draw({ view: room.view, time: ink.time % 600, flash: ink.flash, pull: ink.pull, levels: packLevels(ink.levels), pen: ink.pen });
      glowAlpha(ink.flash > 0.01 ? (ink.flash * 0.9).toFixed(3) : "0");
    }
    function still(): void {
      const room = api.scene();
      if (!room || !ink) return;
      ink.settle();
      render(room);
    }
    const toUnits = (room: InkRoom, x: number, y: number): Vec => ({ x: (x - room.ink.left) / room.scale, y: (y - room.ink.top) / room.scale });
    const inReach = (room: InkRoom, p: Vec, pad: number) => p.x > -pad && p.x < LOGO.w + pad && p.y > -pad && p.y < FOOT + 24;
    /** A line may begin anywhere in the ink's own dark, but not on her. On a phone it stays by the letters, the rest is for scrolling. */
    const canWrite = (room: InkRoom, p: Vec) => inReach(room, p, 46) || (!room.phone && p.x > -46 && p.x < LOGO.w + 46 && p.y > room.view.y0 + 10 && p.y < 0 && !onHer(room, p.x, p.y));
    let pressed: Vec | null = null;
    const soon = () => performance.now() + params.every * 1000 * (0.62 + random() * 0.76);

    return {
      id: "living-ink",
      place: (l, section, origin) => {
        read(section);
        if (!l.ink || !(heroLogoElement(section) instanceof HTMLImageElement)) return null;
        if (Math.abs(l.ink.width / l.ink.height / (LOGO.w / LOGO.h) - 1) > 0.06) return null;
        const b = measureBackdrop(section, origin);
        const [a, z] = b ? [backdropPoint(b, FIGURE.u0, FIGURE.v0), backdropPoint(b, FIGURE.u1, 1)] : [null, null];
        const tag = section.querySelector("blockquote")?.getBoundingClientRect();
        // On a phone the picture has faded out under her knees.
        const hem = b && z ? (l.phone ? backdropPoint(b, 0.5, 0.74).y : z.y) : 0;
        return roomFor({
          ink: l.ink,
          width: l.width,
          figure: a && z ? { left: a.x, right: z.x, top: a.y, bottom: hem } : null,
          top: l.phone ? 0 : NAVBAR_PX + 2,
          bottom: tag ? relRect(tag, origin).top - 2 : l.ink.top + l.ink.height * 1.2,
          phone: l.phone,
        });
      },
      paint: (room, dpr) => {
        const { view: v, scale, ink: at, glow: g } = room;
        sizeGlCanvas(canvas, (v.x1 - v.x0) * scale, (v.y1 - v.y0) * scale, Math.max(1.5, dpr), 950_000);
        canvas.style.transform = `translate(${at.left + v.x0 * scale}px, ${at.top + v.y0 * scale}px)`;
        glow.style.background = `radial-gradient(${g.rx.toFixed(0)}px ${g.ry.toFixed(0)}px at ${g.x.toFixed(0)}px ${g.y.toFixed(0)}px, rgb(190 184 246 / 0.42), rgb(122 110 206 / 0.17) 48%, transparent 100%)`;
        ink?.setRoom(room);
      },
      still,
      frame: (now, dt) => {
        const room = api.scene();
        if (!room || !ink || !gl.ready) return false;
        if (dt > 0 && now >= nextWhim) {
          if (now >= nextStorm) {
            ink.whim("flash");
            nextStorm = now + params.storm * 1000 * (0.7 + random() * 0.6);
          }
          ink.whim();
          nextWhim = Infinity;
        }
        const busy = ink.step(dt);
        render(room);
        if (busy) return true;
        if (nextWhim === Infinity || nextWhim <= now) nextWhim = soon();
        api.wakeIn(nextWhim - now);
        return false;
      },
      box: () => {
        const room = api.scene();
        return room && { left: room.ink.left, top: room.ink.top, width: room.ink.width, height: room.ink.height };
      },
      clickAt: () => {
        const room = api.scene();
        return room && { x: room.ink.left + 225 * room.scale, y: room.ink.top + 62 * room.scale };
      },
      cursor: (x, y) => {
        const room = api.scene();
        if (!room || !ink) return null;
        const p = toUnits(room, x, y);
        if (ink.letterAt(p.x, p.y) >= 0) return "pointer";
        return canWrite(room, p) ? "crosshair" : null;
      },
      onPointer: (s) => {
        const room = api.scene();
        if (!room || !ink) return false;
        const p = toUnits(room, s.x, s.y);
        const close = p.x > -110 && p.x < 640 && p.y > -120 && p.y < 200;
        if (!close && !far) {
          far = true;
          ink.pointer(null);
          return false;
        }
        if (!close) return false;
        far = false;
        ink.pointer({ ...p, vx: s.vx, speed: Math.hypot(s.vx, s.vy) / room.scale });
        return true;
      },
      onPress: (x, y) => {
        const room = api.scene();
        if (!room || !ink) return false;
        const p = toUnits(room, x, y);
        pressed = { x, y };
        if (!canWrite(room, p)) return false;
        ink.press(p);
        return true;
      },
      onDrag: (s) => {
        const room = api.scene();
        if (room && ink) ink.drag(toUnits(room, s.x, s.y));
      },
      onRelease: () => ink?.lift(),
      onClick: (x, y) => {
        const room = api.scene();
        if (!room || !ink) return false;
        const p = toUnits(room, x, y);
        // A press that travelled was a stroke, wherever it began.
        if (pressed && Math.hypot(x - pressed.x, y - pressed.y) > 9) return false;
        if (!inReach(room, p, 26)) return false;
        nextWhim = Infinity;
        return ink.strike(p);
      },
      force: {
        climb: () => ink?.whim("climb") && api.wake(),
        drip: () => ink?.whim("drip") && api.wake(),
        reach: () => ink?.whim("reach") && api.wake(),
        flash: () => ink?.whim("flash") && api.wake(),
        bell: () => (ink?.force(0), api.wake()),
        peal: () => (ink?.force(1), api.wake()),
        write: () => (ink?.force(2), api.wake()),
      },
      dispose: () => {
        disposed = true;
        stopReading();
        gl.dispose();
      },
    };
  });
}
