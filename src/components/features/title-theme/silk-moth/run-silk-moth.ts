import { createRng, heroLogoElement, loadReadableCopy, PAINTED_ONCE, randomSeed, readAlpha, runProp, sizeGlCanvas, stepPendulum, styleWriter, type PointerSample, type Spring } from "../kit";
import { COCOON, paintCocoon } from "./cocoon";
import { sendDust } from "./dust";
import { groundOf, type Ground } from "./ground";
import { placeMoth, type MothScene } from "./layout";
import { LIGHT } from "./light";
import { createMoth, type Hand, type Moth } from "./moth";
import type { SilkMothParams } from "./params";
import { piecemeal } from "./piecemeal";
import { newBones, poseBones, poseWings } from "./pose";
import { createStage, MAX_WINGS, WING_ROW } from "./stage";
import { drawWave, newWave, type Wave } from "./swarm";
import type { V3 } from "./vec";

export interface MothParts {
  layer: HTMLElement;
  cocoon: HTMLCanvasElement;
  canvas: HTMLCanvasElement;
  params: SilkMothParams;
}
/** It comes out of its cocoon once per visit. */
let hatched = false;
const INK = 110;

export function runSilkMoth({ layer, cocoon, canvas, params }: MothParts): () => void {
  return runProp<MothScene>(layer, (api) => {
    const rng = createRng(randomSeed());
    const hovers = window.matchMedia("(hover: hover)").matches;
    const swing: Spring = { x: 0, v: 0 };
    const hang = styleWriter(cocoon, "transform");
    const bones = newBones();
    const wings = new Float32Array(MAX_WINGS * WING_ROW);
    const blobs = new Float32Array(20);
    const darks = new Float32Array(5);
    let moth: Moth | null = null;
    let ground: Ground | null = null;
    let wave: Wave | null = null;
    let px = 1;
    let dpr = 1;
    let sleptAt = 0;
    let shown = false;
    let gone = false;
    let inkFor = "";
    let stopCocoon = () => {};
    let cocoonFor = "";
    let pressed: { x: number; y: number; moved: boolean; touch: boolean } | null = null;
    // Which hand presses: heard before the kit hears the same press.
    let finger = false;
    const onDown = (e: PointerEvent) => {
      finger = e.pointerType === "touch";
    };
    window.addEventListener("pointerdown", onDown, { passive: true, capture: true });

    const stage = createStage(canvas, window.innerWidth < 768 ? 0.7 : 1, () => {
      const s = api.scene();
      if (gone || !s) return;
      draw(s);
      if (!shown) for (const c of [canvas, cocoon]) c.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
      shown = true;
      api.wake();
    });

    const draw = (s: MothScene, m: Moth | null = moth) => {
      if (!m || !stage.ready) return;
      const p = m.posture();
      poseBones(p, bones);
      const others = wave ? drawWave(wave, wings) : 0;
      poseWings(p, s.eye, wings, others);
      for (let i = 0; i < 4; i++) wings[(others + i) * WING_ROW + 22] = m.glow * 0.5;
      // Its shade falls away from the lamp onto the letters, softer the higher it is.
      const { dir } = LIGHT;
      const fall = (k: number, x: number, y: number, z: number, r: number, dark: number) => {
        const t = Math.max(0, z) / dir[2];
        const soft = 1 + Math.max(0, z) / (0.9 * m.size);
        blobs.set([x - dir[0] * t, -(y - dir[1] * t), r * soft, r * soft], k * 4);
        darks[k] = z < -6 ? 0 : dark / (soft * soft);
      };
      fall(0, p.at[0] - 0.05 * m.size, p.at[1] - 0.2 * m.size, p.at[2] + 0.1 * m.size, 0.17 * m.size, 0.62);
      for (let i = 0; i < 4; i++) {
        const w = (others + i) * WING_ROW;
        const at = (j: number) => wings[w + j * 4 + 3] + wings[w + j * 4] * 0.45;
        fall(i + 1, at(0), at(1), at(2), 0.3 * m.size, 0.42 * p.fill);
      }
      const v = m.flying ? 0.55 / m.size : 0.2 / m.size;
      const wind: V3 = [clamp1(-m.v[0] * v * 0.35), clamp1(-m.v[1] * v * 0.35), clamp1(-m.v[2] * v * 0.35)];
      sendDust(m.dust, stage.setDust);
      stage.draw({
        win: s.win, px, eye: s.eye, size: m.size, light: LIGHT, time: m.clock, ink: s.world.ink, beam: s.beam, keep: s.keep + 1,
        air: wind, bones, body: true, wings, count: others + 4, others, blobs, darks, dust: m.clock < m.dust.until,
      });
    };
    const moveCocoon = () => hang(`rotate(${(swing.x * 57.3).toFixed(2)}deg)`);

    /** The letters' own pixels: ground for its feet, and what hides it when it flies behind them. */
    const readLetters = (s: MothScene, section: HTMLElement, tops: Float32Array | null) => {
      const { ink, size } = s.world;
      const w = Math.round(ink.width);
      const h = Math.round(ink.height);
      ground = groundOf(ink, tops && tops.length === w ? tops : new Float32Array(w).fill(h * 0.12), size);
      const logo = heroLogoElement(section);
      if (!(logo instanceof HTMLImageElement)) return;
      const key = `${logo.currentSrc || logo.src}|${w}|${dpr}`;
      const mine = ground;
      void loadReadableCopy(logo, "silk-moth").then((copy) => {
        if (!copy || gone || ground !== mine) return;
        const alpha = readAlpha(copy, w, h);
        if (alpha) mine.solid = (x, y) => {
          const i = Math.round(x - ink.left);
          const j = Math.round(y - ink.top);
          return i >= 0 && j >= 0 && i < w && j < h && alpha[j * w + i] > INK;
        };
        if (key === inkFor) return;
        const c = document.createElement("canvas");
        c.width = Math.round(ink.width * dpr);
        c.height = Math.round(ink.height * dpr);
        const g = c.getContext("2d", PAINTED_ONCE);
        if (!g) return;
        g.drawImage(copy, 0, 0, c.width, c.height);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = "destination-over";
        g.fillStyle = "#000";
        g.fillRect(0, 0, c.width, c.height);
        stage.setInk(c);
        inkFor = key;
        const now = api.scene();
        if (now) draw(now);
      });
    };
    const handOf = (p: PointerSample | null, now: number): Hand | null => {
      if (!p) return null;
      const touch = pressed?.touch ?? false;
      if (!hovers && !touch) return null;
      // A hand that rests keeps its last reading: it is not fast. A finger would hide it: it sits above.
      const still = now - p.movedAt > 70;
      return { x: p.x, y: p.y - (touch ? 30 : 0), vx: still ? 0 : p.vx, vy: still ? 0 : p.vy };
    };

    return {
      id: "silk-moth",
      place: (ledge, section, origin) => {
        const s = placeMoth(ledge, section, layer, origin, params);
        if (s) readLetters(s, section, ledge.tops);
        return s;
      },
      paint: (s, ratio) => {
        dpr = ratio;
        if (!ground) return;
        if (!moth) {
          moth = createMoth(s.world, ground, rng, hatched || api.reducedMotion);
          moth.onWave((from) => {
            const now = api.scene();
            if (now) wave = newWave(now.swarm, from, now.world.size, rng);
          });
        } else moth.move(s.world, ground);
        Object.assign(canvas.style, { left: `${s.win.left}px`, top: `${s.win.top}px` });
        px = sizeGlCanvas(canvas, s.win.width, s.win.height, ratio, 1_300_000);
        const c = s.cocoon;
        Object.assign(cocoon.style, { left: `${c.left}px`, top: `${c.top}px`, width: `${c.width}px`, height: `${c.height}px`, transformOrigin: `${(c.side > 0 ? COCOON.hang.x : COCOON.width - COCOON.hang.x) * s.world.size}px ${COCOON.hang.y * s.world.size}px` });
        const key = `${s.world.size}|${ratio}|${c.side}`;
        if (key !== cocoonFor) {
          cocoonFor = key;
          stopCocoon();
          stopCocoon = piecemeal(paintCocoon(cocoon, s.world.size, ratio, c.side), () => undefined);
        }
        draw(s);
      },
      still: (s) => draw(s),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !moth || !stage.ready) {
          api.wakeIn(300);
          return false;
        }
        // The frames slept: that time has passed for it too.
        if (sleptAt) moth.nap((now - sleptAt) / 1000);
        sleptAt = 0;
        const p = api.pointer();
        let live = moth.step(dt, handOf(p, now), !!p && now - p.movedAt < 120);
        if (moth.mode !== "hatch") hatched = true;
        if (wave) {
          wave.t += dt;
          live = true;
          if (wave.t > wave.long) wave = null;
        }
        if (Math.abs(swing.x) > 0.002 || Math.abs(swing.v) > 0.02) {
          stepPendulum(swing, dt, 0.6 * s.world.size, 2600, 2.4);
          moveCocoon();
          live = true;
        }
        draw(s);
        if (!live) {
          sleptAt = now;
          api.wakeIn(moth.rest * 1000);
        }
        return live;
      },
      box: () => {
        const s = api.scene();
        if (!s || !moth) return null;
        const r = 0.95 * moth.size;
        return { left: moth.at[0] - r, top: -moth.at[1] - 0.6 * moth.size, width: 2 * r, height: 1.1 * moth.size };
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s || !moth) return null;
        return moth.over(x, y) ? "grab" : onTitle(s, x, y) ? "pointer" : null;
      },
      onPointer: (p) => {
        if (!moth || !hovers) return false;
        if (moth.mode !== "sit") return;
        if (Math.hypot(p.x - moth.at[0], p.y + moth.at[1]) > 3.4 * moth.size) return false;
      },
      onPress: (x, y) => {
        if (!moth?.grip(x, y)) return false;
        pressed = { x, y, moved: false, touch: finger };
        return true;
      },
      onDrag: (p) => {
        if (pressed && Math.hypot(p.x - pressed.x, p.y - pressed.y) > 8) pressed.moved = true;
      },
      onRelease: () => {
        moth?.letGo(!!pressed?.moved && pressed.touch);
        pressed = null;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !moth || !stage.ready) return false;
        if (!moth.over(x, y) && !onTitle(s, x, y)) return false;
        if (wave) return true;
        moth.knock();
        swing.v += (rng() < 0.5 ? -1 : 1) * 1.5;
        return true;
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.world.ink.left + s.world.ink.width * 0.5, y: s.world.ink.top + s.world.ink.height * 0.6 };
      },
      force: Object.fromEntries(["hatch", "walk", "pump", "show", "shiver", "comb", "breathe", "wait", "next"].map((k) => [k, () => {
        moth?.jumpTo(k);
        api.wake();
      }])),
      dispose: () => {
        gone = true;
        window.removeEventListener("pointerdown", onDown, { capture: true });
        stopCocoon();
        stage.dispose();
      },
    };
  });
}

const clamp1 = (x: number): number => Math.max(-1, Math.min(1, x));
const onTitle = (s: MothScene, x: number, y: number): boolean => {
  const { ink } = s.world;
  return x > ink.left - 6 && x < ink.left + ink.width + 6 && y > ink.top - 6 && y < ink.top + ink.height + 6;
};
