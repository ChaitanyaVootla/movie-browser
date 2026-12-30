/** X-ray plate: loads the letters, listens to the hand and keeps the clock around the films (films.ts) and their picture (stage.ts). */
import { createRng, devQuery, heroOf, randomSeed, runProp, type Point } from "../kit";
import { fadeIn } from "../kit/link";
import { loadReadableCopy } from "../kit/logo-pixels";
import { listenToHand } from "../kit/surface/controls";
import { Alone, goOf } from "../kit/surface/events";
import { bitmapOf, heroContent, heroLogo, readScene } from "../kit/surface/measure";
import { Films } from "./films";
import { MAN, PICTURE, placeFilms, type PlateScene } from "./layout";
import { createStage } from "./stage";

export function runXrayPlate(layer: HTMLElement, look: string): () => void {
  const hero = heroOf(layer)?.section;
  const home = hero && heroContent(hero);
  if (!home) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  canvas.style.visibility = "hidden";
  home.append(canvas);
  const stop = runProp<PlateScene>(layer, (api) => {
    const alone = new Alone(createRng(Number(devQuery()?.get("seed")) || randomSeed()), [0.5, 17, 29]);
    let films: Films | null = null;
    let [linked, loaded, shown, clicks, clock, last] = [false, false, false, 0, 0, 0];
    let lettersOf = "";
    let hidden: HTMLImageElement | null = null;
    let hideTimer = 0;

    const giveBack = () => {
      window.clearTimeout(hideTimer);
      if (hidden) hidden.style.opacity = hidden.style.transition = "";
      hidden = null;
      canvas.style.visibility = "hidden";
      shown = false;
    };
    const draw = () => {
      if (!films || !linked || !loaded || !stage.draw(films, clock) || shown) return;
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

    const load = (logo: HTMLImageElement) => {
      const key = logo.currentSrc || logo.src;
      if (key === lettersOf) return;
      lettersOf = key;
      loaded = false;
      void (async () => {
        const copy = await loadReadableCopy(logo);
        const map = copy && (await bitmapOf(copy, 1200, true));
        if (!map || lettersOf !== key) return;
        stage.letters(map);
        loaded = true;
        draw();
        api.wake();
      })();
    };
    const click = (x: number, y: number, go: number) => {
      if (!films) return;
      films.flush();
      films.tap({ x, y });
      if (go === 2) films.hold();
      if (go === 3) films.wake();
      alone.touched(clock);
      api.wake();
    };
    const controls = listenToHand(hero, layer, () => films !== null && api.running(), (steps) => {
      for (const step of steps) films?.stroke(step.from, step.to, step.speed);
      alone.touched(clock);
      api.wake();
    });
    const force = (go: number) => () => {
      const s = api.scene();
      if (s) click(s.ink.left + s.ink.width / 2, s.ink.top, go);
    };
    const own = () => {
      films?.blink();
      films?.flush();
      api.wake();
    };
    return {
      id: "xray-plate",
      maxDpr: 2,
      place(ledge, section, origin) {
        const read = readScene(section, origin, ledge, PICTURE, MAN);
        const logo = heroLogo(section);
        if (!read || !logo) {
          giveBack();
          return null;
        }
        load(logo);
        canvas.style.left = `${read.scene.corner.x}px`;
        canvas.style.top = `${read.scene.corner.y}px`;
        return placeFilms(read.scene);
      },
      paint(s, dpr) {
        stage.resize(s, dpr);
        const show = s.films[0].x < -999 ? { x: s.films[1].x, y: s.films[1].y + 30 } : { x: s.phone ? s.width * 0.5 : s.ink.left + s.ink.width * 0.76, y: s.phone ? s.ink.top + 70 : Math.max(s.films[1].hy + 24, s.height * 0.46) };
        films = new Films(s.films, show);
        draw();
      },
      still: draw,
      frame(now, dt) {
        if (!films || !linked || !loaded) return false;
        clock += last ? Math.min(60, (now - last) / 1000) : 0;
        last = now;
        if (!controls.stroking()) films.held = -1;
        if (alone.ready(clock) && !films.busy) own();
        const moves = films.step(Math.min(dt, 0.04));
        draw();
        if (moves || controls.stroking()) return true;
        const wait = alone.in(clock);
        if (wait < 1e6) api.wakeIn(wait * 1000);
        return false;
      },
      box: () => {
        const f = api.scene()?.films[1];
        return f && shown ? { left: f.x - f.hx, top: f.y - f.hy, width: f.hx * 2, height: f.hy * 2 } : null;
      },
      cursor: () => null,
      onPointer: (p) => films?.brush(p.x, p.y, p.vx) ?? false,
      onClick(x, y) {
        if (controls.justStroked() || !films) return true;
        click(x, y, films.busy ? 1 : goOf(++clicks));
        return true;
      },
      clickAt: (): Point | null => {
        const s = api.scene();
        return s && (s.films[0].x < -999 ? { x: s.films[1].x, y: s.films[1].y } : { x: s.ink.left + s.ink.width * 0.4, y: s.ink.top - 24 });
      },
      force: { calm: () => alone.calm(), alone: own, click1: force(1), click2: force(2), click3: force(3) },
      dispose: () => {
        lettersOf = "";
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
