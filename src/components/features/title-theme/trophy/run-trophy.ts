import { clamp, createGlProp, createRng, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp } from "../kit";
import { DROP, SPAN, VIEW, placeCup, tipped, type CupScene } from "./layout";
import { chatter, createCup, knock, policeAt, stepCup } from "./motion";
import type { TrophyParams } from "./params";
import { paintPool } from "./pool";
import { TROPHY_FRAGMENT } from "./trophy.glsl";

export interface TrophyParts {
  layer: HTMLElement;
  /** Two sheets of pool light on the wall. */
  water: readonly HTMLCanvasElement[];
  /** The police light on it, inside a mask that keeps it off the faces. */
  beam: HTMLElement;
  /** The photographer's flash on the same wall. */
  flash: HTMLElement;
  shade: HTMLElement;
  /** The cup again, upside down in the polished floor. */
  mirror: HTMLCanvasElement;
  cup: HTMLCanvasElement;
  params: TrophyParams;
}

export function runTrophy({ layer, water, beam, flash, shade, mirror, cup, params }: TrophyParts): () => void {
  const rng = createRng(randomSeed());
  water.forEach((c, i) => paintPool(c, 4.1 + i * 2.7));
  return runProp<CupScene>(layer, (api) => {
    const state = createCup();
    const move = styleWriter(cup, "transform");
    const moveMirror = styleWriter(mirror, "transform");
    const moveBeam = styleWriter(beam, "transform");
    const showBeam = styleWriter(beam, "opacity");
    const showFlash = styleWriter(flash, "opacity");
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let fade: CanvasGradient | null = null;
    let deep = 0;
    // The mirror starts this far above the floor line: tipped, the edge it stands on dips below its own floor.
    let above = 0;
    let timer = 0;
    let drawn = "";
    let nextPolice = performance.now() + 3200;

    /** Copies the cup into the floor. */
    const reflect = (s: CupScene) => {
      if (!ctx || !fade || !gl?.ready) return;
      const w = s.side;
      ctx.clearRect(0, 0, w, deep);
      ctx.save();
      ctx.scale(1, -1);
      ctx.drawImage(cup, 0, -(s.floor - s.top) - above, w, w);
      ctx.restore();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, deep);
      ctx.globalCompositeOperation = "source-over";
    };
    /** The shader links off the main thread: the floor gets its picture once the cup has one. */
    const develop = () => {
      const s = api.scene();
      if (!gl || gl.lost || !s) return;
      if (gl.ready) reflect(s);
      else timer = window.setTimeout(develop, 200);
    };
    /** Only a cup beside the title has a floor to be seen in. */
    const onFloor = (s: CupScene) => !s.phone && !s.perched;
    let skip = false;
    const pose = (s: CupScene, fine: boolean) => {
      const police = policeAt(state.police);
      // Under reduced motion the blue stands in the gold and on the wall, faint.
      const [az, on, across] = api.reducedMotion ? [0.75, 0.4, 0.72] : [police.az, police.on, police.across];
      const yaw = VIEW.yaw + 0.16 * state.slide.x + 0.3 * state.lean;
      const key = [yaw, state.lean, state.slide.x, state.flash, az * Math.sign(on), on].map((v) => v.toFixed(3)).join() + fine;
      // Light going round is slow: every other frame will do, and the floor keeps its picture.
      const onlyLight = !fine && !state.lean && !state.flash && Math.abs(state.slide.v) < 0.01;
      skip = onlyLight && !skip;
      if (key !== drawn && gl && !skip) {
        drawn = key;
        gl.draw({ uRot: rotation(yaw, VIEW.pitch, -state.lean), uSlide: state.slide.x, uFlash: state.flash, uWater: state.water, uSweep: [az, on], uFine: fine ? 1 : 0 });
        if (onFloor(s) && !onlyLight) reflect(s);
      }
      const at = tipped(state.lean);
      const [x, y] = [at.x * s.unit, at.y * s.unit * Math.cos(VIEW.pitch)];
      move(`translate3d(${(s.left + x).toFixed(2)}px,${(s.top + y).toFixed(2)}px,0)`);
      moveMirror(`translate3d(${(s.left + x).toFixed(2)}px,${(s.floor - above - y).toFixed(2)}px,0)`);
      showBeam(on < 0.01 ? "0" : on.toFixed(2));
      if (on >= 0.01) moveBeam(`translate3d(${(across * 185 - 60).toFixed(1)}%,0,0)`);
      showFlash(state.flash < 0.01 ? "0" : Math.min(1, state.flash).toFixed(2));
    };

    return {
      id: "trophy",
      place: (ledge) => (ledge.settled ? placeCup(ledge, params.size) : null),
      paint: (s, dpr) => {
        sizeGlCanvas(cup, s.side, s.side, dpr);
        gl ??= createGlProp(cup, TROPHY_FRAGMENT, {
          uKeyDir: normalize3([-0.6, 0.6, 0.6]),
          uKey: [0.5, 0.45, 0.36],
          uFill: [0.02, 0.026, 0.036],
          uRim: [0.05, 0.08, 0.12],
          uExposure: 1.4,
          uZoom: 1 / SPAN,
          uShift: [0, DROP],
        });
        above = Math.round(s.unit * 0.12);
        deep = above + Math.round(s.unit * 0.62);
        ctx = !onFloor(s) ? null : (sizeCanvas(mirror, s.side, deep, Math.min(dpr, 1.5))?.ctx ?? null);
        fade = ctx?.createLinearGradient(0, 0, 0, deep) ?? null;
        fade?.addColorStop(0.16, "rgba(0,0,0,.42)");
        fade?.addColorStop(0.46, "rgba(0,0,0,.2)");
        fade?.addColorStop(1, "rgba(0,0,0,0)");
        mirror.style.display = onFloor(s) ? "" : "none";
        Object.assign(shade.style, { left: `${s.body.left + s.body.width * 0.14}px`, top: `${s.floor - s.unit * 0.05}px`, width: `${s.body.width * 0.72}px`, height: `${s.unit * 0.24}px`, opacity: onFloor(s) ? "0" : "1" });
        Object.assign(flash.style, { left: `${s.body.left + s.body.width / 2}px`, top: `${s.body.top + s.body.height * 0.35}px` });
        drawn = "";
        pose(s, true);
        window.clearTimeout(timer);
        if (onFloor(s)) develop();
      },
      still: (s) => pose(s, true),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (state.police < 0 && now > nextPolice) {
          state.police = 0;
          nextPolice = now + params.police * (700 + 600 * rng());
        }
        const moving = stepCup(state, dt);
        pose(s, !moving);
        if (moving) return true;
        api.wakeIn(Math.max(100, nextPolice - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const b = api.scene()?.body;
        if (!b) return false;
        const dx = (p.x - b.left - b.width / 2) / b.width;
        const dy = (p.y - b.top - b.height / 2) / b.height;
        const to = Math.hypot(dx * 0.7, dy) < 0.95 ? clamp(dx, -1, 1) * 0.95 : 0;
        if (Math.abs(to - state.slideTo) < 0.01) return false;
        state.slideTo = to;
      },
      onClick: (x, y) => {
        const b = api.scene()?.body;
        if (!b || x < b.left - 8 || x > b.left + b.width + 8 || y < b.top - 8 || y > b.top + b.height + 8) return false;
        // Without room on its right it falls towards the title.
        const s = api.scene();
        return knock(state, s && onFloor(s) ? 1 : -1);
      },
      onScroll: (dy) => {
        if (state.t >= 0) return false;
        chatter(state, dy * 0.02);
      },
      force: {
        police: () => {
          state.police = 0.95;
          api.wake();
        },
      },
      dispose: () => {
        window.clearTimeout(timer);
        gl?.dispose();
      },
    };
  });
}
