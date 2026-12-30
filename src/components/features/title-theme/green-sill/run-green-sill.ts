/** Green sill: loads the pictures, listens to the hand and keeps the clock around the plant (plant.ts) and its picture (stage.ts). */
import { createRng, devQuery, heroOf, randomSeed, runProp, type Point } from "../kit";
import { fadeIn } from "../kit/link";
import { loadReadableCopy } from "../kit/logo-pixels";
import { piecemeal, reliefTile } from "../kit/surface/bake";
import { listenToHand } from "../kit/surface/controls";
import { Alone, goOf } from "../kit/surface/events";
import { bitmapOf, heroContent, heroLogo, readScene } from "../kit/surface/measure";
import { FACE, PICTURE, placeSill, type SillScene } from "./layout";
import { Plant } from "./plant";
import { createStage, type Mote } from "./stage";

export function runGreenSill(layer: HTMLElement, look: string): () => void {
  const hero = heroOf(layer)?.section;
  const home = hero && heroContent(hero);
  if (!home) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  canvas.style.visibility = "hidden";
  home.append(canvas);
  const stop = runProp<SillScene>(layer, (api) => {
    const seed = Number(devQuery()?.get("seed")) || randomSeed();
    const rng = createRng(seed);
    const alone = new Alone(rng, [0.5, 17, 29]);
    let plant: Plant | null = null;
    let [linked, loaded, shown, clicks, clock, last] = [false, false, false, 0, 0, 0];
    let picturesOf = "";
    let stopWork = () => {};
    let hidden: HTMLImageElement | null = null;
    let hideTimer = 0;
    let motes: (Mote & { vx: number; vy: number; seed: number })[] = [];

    const giveBack = () => {
      window.clearTimeout(hideTimer);
      if (hidden) hidden.style.opacity = hidden.style.transition = "";
      hidden = null;
      canvas.style.visibility = "hidden";
      shown = false;
    };
    const visible: Mote[] = [];
    const draw = () => {
      if (!plant || !linked || !loaded) return;
      const s = api.scene();
      visible.length = 0;
      if (s) for (const m of motes) visible.push({ ...m, a: m.a * plant.dust * (0.45 + 0.4 * Math.sin(clock * 1.7 + m.seed * 9)) });
      if (!stage.draw(plant, visible) || shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      const logo = heroLogo(hero);
      const hide = () => {
        if (!logo) return;
        hidden = logo;
        if (!api.reducedMotion) logo.style.transition = "opacity .25s";
        logo.style.opacity = "0";
      };
      if (api.reducedMotion) hide();
      else {
        fadeIn(canvas);
        hideTimer = window.setTimeout(hide, 240);
        alone.restart(clock);
      }
    };
    const stage = createStage(canvas, () => {
      linked = true;
      draw();
      api.wake();
    });
    const lost = () => {
      linked = false;
      giveBack();
    };
    canvas.addEventListener("webglcontextlost", lost);

    const load = (still: HTMLImageElement, logo: HTMLImageElement) => {
      const key = `${still.currentSrc || still.src} ${logo.currentSrc || logo.src}`;
      if (key === picturesOf) return;
      picturesOf = key;
      loaded = false;
      stopWork();
      void (async () => {
        const [a, b] = await Promise.all([loadReadableCopy(still), loadReadableCopy(logo)]);
        if (!a || !b || picturesOf !== key) return;
        const [stillMap, logoMap] = await Promise.all([bitmapOf(a, 1920, false), bitmapOf(b, 1200, true)]);
        if (!stillMap || !logoMap || picturesOf !== key) return;
        stopWork = piecemeal(reliefTile(), (relief) => {
          stage.pictures({ still: stillMap, logo: logoMap, relief });
          loaded = true;
          draw();
          api.wake();
        });
      })();
    };
    /** Dust hangs in the light between window and wall. */
    const hang = (s: SillScene) => {
      const [x0, x1] = [s.patch.left - s.patch.width * 0.7, s.foot.x + 60 * s.k];
      motes = Array.from({ length: s.phone ? 26 : 58 }, () => ({
        x: x0 + (x1 - x0) * rng(), y: s.foot.y * (0.06 + 0.8 * rng()), vx: 0, vy: 0, r: 0.8 + 1.5 * rng() ** 2, a: 0.35 + 0.65 * rng(), seed: rng(),
      }));
    };
    const click = (x: number, _y: number, go: number) => {
      if (!plant) return;
      if (go === 1) plant.water(x);
      else if (go === 2) plant.open();
      else plant.wholeDay();
      alone.touched(clock);
      api.wake();
    };
    const controls = listenToHand(hero, layer, () => plant !== null && api.running(), (steps) => {
      for (const step of steps) {
        plant?.stroke(step.from, step.to, step.speed);
        for (const m of motes) {
          const near = Math.exp(-(((m.x - step.to.x) ** 2 + (m.y - step.to.y) ** 2) / 8000));
          m.vx += (step.to.x - step.from.x) * near * 2.4;
          m.vy += (step.to.y - step.from.y) * near * 2.4 - 6 * near;
        }
      }
      alone.touched(clock);
      api.wake();
    });
    const force = (go: number) => () => {
      const s = api.scene();
      if (s) click(s.ink.left + s.ink.width / 2, s.ink.top, go);
    };
    return {
      id: "green-sill",
      maxDpr: 2,
      place(ledge, section, origin) {
        const read = readScene(section, origin, ledge, PICTURE, FACE);
        const logo = heroLogo(section);
        if (!read || !logo) {
          giveBack();
          return null;
        }
        load(read.img, logo);
        canvas.style.left = `${read.scene.corner.x}px`;
        canvas.style.top = `${read.scene.corner.y}px`;
        return placeSill(read.scene);
      },
      paint(s, dpr) {
        stage.resize(s, dpr);
        plant = new Plant(s, seed, s.jamb < -900 ? 210 : (s.foot.x - s.ink.left - s.ink.width * 0.12) / s.k);
        hang(s);
        draw();
      },
      still: draw,
      frame(now, dt) {
        if (!plant || !linked || !loaded) return false;
        const gap = last ? Math.min(60, (now - last) / 1000) : 0;
        last = now;
        clock += gap;
        plant.held = controls.stroking();
        if (alone.ready(clock) && !plant.busy) plant.breath(alone.turn === 1 ? 1.25 : 0.8, alone.turn === 1 ? 2.6 : 2);
        const moves = plant.step(Math.min(dt, 0.05));
        for (const m of motes) {
          m.vx = m.vx * Math.exp(-dt * 1.8) - 3 * dt;
          m.vy = m.vy * Math.exp(-dt * 1.8) + 2 * Math.sin(clock + m.seed * 30) * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
        }
        draw();
        if (moves || controls.stroking()) return true;
        const wait = alone.in(clock);
        if (wait < 1e6) api.wakeIn(wait * 1000);
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && shown ? { left: s.foot.x - 130 * s.k, top: s.foot.y - 330 * s.k, width: 260 * s.k, height: 330 * s.k } : null;
      },
      cursor: () => null,
      onPointer: (p) => plant?.brush(p.x, p.y, p.vx, p.vy) ?? false,
      onClick(x, y) {
        if (controls.justStroked() || !plant) return true;
        // While the day goes by, a click is water: it never goes unseen.
        click(x, y, plant.busy ? 1 : goOf(++clicks));
        return true;
      },
      clickAt: (): Point | null => {
        const s = api.scene();
        return s && { x: s.foot.x - 10 * s.k, y: s.foot.y - 190 * s.k };
      },
      force: { calm: () => alone.calm(), alone: () => { plant?.breath(1.1, 2.4); api.wake(); }, click1: force(1), click2: force(2), click3: force(3) },
      dispose: () => {
        picturesOf = "";
        stopWork();
        controls.dispose();
        canvas.removeEventListener("webglcontextlost", lost);
        stage.dispose();
        giveBack();
      },
    };
  });
  return () => {
    stop();
    canvas.remove();
  };
}
