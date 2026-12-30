/** Runs the sunrise: puts the lit canvas into the backdrop, keeps the sun in the hand, lights the letters. */
import { canvasSize, clamp, createPictureCanvas, devQuery, heroLogoElement, loadReadableCopy, measureBackdrop, relRect, runProp, smoothstep } from "../kit";
import { BEAST, BEASTS, BIRD, BIRDS, type Flock, flying, newFlock, writeBirds, writeHerd } from "./flock";
import { createLand, type Land } from "./land";
import { placeSunrise, type SunriseScene } from "./layout";
import { createLetters, type Letters } from "./letters";
import { PICTURE } from "./outline";
import type { PrideSunriseParams } from "./params";
import { newShow, nextTurn } from "./show";
import { atRest, click, FREE, heave, letGo, newSun, press, pull, REST, step, TOP } from "./sun";

interface Parts {
  layer: HTMLElement;
  letters: HTMLCanvasElement;
  params: PrideSunriseParams;
}

/** Cartoons are drawn on twos; at rest the hot air moves only twelve times a second. */
const TWOS_MS = 1000 / 12;
/** Nobody there: the air stands still after this many seconds. */
const PEACE_S = 45;
const MAX_PIXELS = 1_400_000;
/** The sun goes up faster than the hand: a whole sunrise fits a short pull. */
const GAIN = 1.3;

export function runPrideSunrise({ layer, letters, params }: Parts): () => void {
  return runProp<SunriseScene>(layer, (api) => {
    const picture = createPictureCanvas();
    const canvas = picture.el;
    const sun = newSun();
    const show = newShow(params.first);
    const frozen = devQuery()?.get("c");
    const birds = new Float32Array(BIRDS * BIRD);
    const herd = new Float32Array(BEASTS * BEAST);
    let land: Land | null = null;
    let title: Letters | null = null;
    let wantedPicture = "";
    let wantedLogo = "";
    let disposed = false;
    let live = false;
    let clock = 3;
    let before = 0;
    let quiet = 0;
    let flash = 0;
    let swell = 0;
    let flock: Flock | null = null;
    let way = 0;
    let seen = 0;
    let elephants = false;
    let touched = false;
    let hover = false;
    let grabbed = { x: 0, y: 0, c: 0, moved: false, since: 0 };
    let base: [number, number, number] = [0.05, 0.02, 0.01];

    const load = (img: HTMLImageElement, phone: boolean) => {
      const src = img.currentSrc || img.src;
      if (wantedPicture === src) return;
      wantedPicture = src;
      const ready = () => {
        const s = api.scene();
        if (disposed || !s) return;
        fit(s);
        if (api.reducedMotion) compose(s);
        else api.wake();
      };
      void loadReadableCopy(img, "pride-sunrise").then(async (copy) => {
        if (disposed || land) return;
        const made = copy && (await createLand(canvas, copy, phone, ready));
        if (disposed || land) made?.dispose();
        else land = made;
        // Not readable, or no WebGL2: the untouched photograph is the fallback.
        if (!land) picture.remove();
      });
    };
    const loadLogo = (section: HTMLElement) => {
      const logo = heroLogoElement(section);
      if (!(logo instanceof HTMLImageElement)) return;
      const src = logo.currentSrc || logo.src;
      if (!src || src === wantedLogo) return;
      wantedLogo = src;
      void loadReadableCopy(logo, "pride-sunrise").then((copy) => {
        const s = api.scene();
        if (disposed || !copy) return;
        title = createLetters(letters, copy);
        if (!s) return;
        fitTitle(s);
        if (api.reducedMotion) compose(s);
        else api.wake();
      });
    };
    const fitTitle = (s: SunriseScene) => {
      if (s.ink) title?.place(s.ink, Math.min(2, window.devicePixelRatio || 1), s.phone);
    };
    const fit = (s: SunriseScene, dpr = Math.min(2, window.devicePixelRatio || 1)) => {
      const size = canvasSize(s.width, s.height, dpr, MAX_PIXELS);
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
      land?.place(s, canvas.width / s.width, base);
      fitTitle(s);
    };
    const centre = (s: SunriseScene) => ({ x: s.sunX + sun.x * s.radius, y: s.horizon - sun.c * s.radius });

    const draw = (s: SunriseScene) => {
      if (!land?.ready || land.lost) return;
      const at = centre(s);
      const day = smoothstep(0.7, 1, sun.level);
      // An ear flicks now and then.
      const twitch = clock % 7.3;
      land.draw({
        time: clock,
        x: at.x,
        y: at.y,
        c: sun.c,
        jolt: sun.free && sun.since < 1.4 ? 0.085 * Math.exp(-sun.since * 3.4) * Math.cos(sun.since * 15) : 0,
        swell: 1 + 0.03 * swell,
        front: sun.front,
        level: sun.level,
        open: 0.1 + 0.25 * smoothstep(0.2, 0.7, sun.level) + 0.4 * day,
        flash: flash + 0.35 * swell,
        // It boils where it clings.
        heat: (s.radius / 100) * (5 + (sun.free ? 0 : 4 * smoothstep(0.7, 1.1, sun.c))),
        ear: twitch < 0.42 ? 0.42 * Math.sin((twitch / 0.42) * Math.PI * 3) * (1 - twitch / 0.42) : 0,
        breath: 0.5 + 0.5 * Math.sin(clock * 1.5),
        birds,
        birdCount: flock && flying(flock) ? writeBirds(flock, birds) : 0,
        herd,
        herdCount: writeHerd(s, way, elephants, seen, herd),
      });
      if (!live) {
        live = true;
        picture.show(api.reducedMotion ? 0 : 900);
        if (!api.reducedMotion) letters.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "ease-in-out" });
      }
      title?.draw({ lit: smoothstep(1.06, 1.62, sun.front), edge: clamp(0.5 + 0.5 * sun.level, 0.12, 1), high: smoothstep(0.55, 1, sun.level), flash });
    };
    const compose = (s: SunriseScene) => {
      sun.c = 0.32;
      sun.front = 1.15;
      sun.level = 0.62;
      way = 9;
      seen = 1;
      draw(s);
    };
    /** Holds the sun at one height, for looking at. */
    const freeze = (c: number) => {
      for (let i = 0; i < 300; i++) {
        sun.c = c;
        sun.v = 0;
        sun.mode = "day";
        sun.t = 0;
        sun.free = c >= FREE;
        step(sun, 0.02);
      }
      sun.c = c;
      seen = c > 0.1 ? 1 : 0;
      if (way < 9) way = 9;
    };

    /** One step of the morning; returns whether anything but the air still moves. */
    const live1 = (s: SunriseScene, dt: number): boolean => {
      clock += dt;
      const turn = touched ? null : nextTurn(show, sun, dt);
      if (turn?.kind === "rise") click(sun);
      else if (turn) {
        heave(sun, turn.peak);
        if (turn.peak > 0.5) flock = newFlock(s, 41 + show.turn, 1, true);
      }
      if (sun.mode === "held" && s.phone && !grabbed.moved && (grabbed.since += dt) > 0.25) pull(sun, Math.min(1.7, sun.want + dt * 0.75), 0);
      if (step(sun, dt)) {
        flash = 1;
        flock = newFlock(s, 100 + sun.goes * 7, sun.goes % 3 === 2 ? 1 : -1);
      }
      flash *= Math.exp(-dt * 2.1);
      swell += ((sun.mode === "held" ? 1 : hover ? 0.55 : 0) - swell) * (1 - Math.exp(-dt * 14));
      if (flock) {
        flock.t += dt;
        if (!flying(flock)) flock = null;
      }
      // The herd sets out when the sun is up a little, and is gone with the light.
      const out = sun.c > 0.02 && sun.level > 0.2;
      if (out && seen < 0.12) {
        way = 0;
        elephants = sun.goes % 2 === 1 && !sun.free;
      }
      seen += ((out ? 1 : 0) - seen) * (1 - Math.exp(-dt * (out ? 3 : 2.8)));
      if (seen > 0.01) way += dt;
      return !atRest(sun) || flash > 0.01 || (swell > 0.02 && Math.abs(swell - 0.55) > 0.02) || flock !== null || seen > 0.01;
    };
    const reach = (x: number, y: number) => {
      const s = api.scene();
      if (!s || !live) return false;
      const at = centre(s);
      // At rest only its brow is out: a thumb still needs 64 px there.
      const r = Math.max(s.radius * 1.15, s.phone ? 66 : 42);
      return Math.hypot(x - at.x, y - at.y) < r && y < s.horizon + Math.max(s.phone ? 24 : 12, s.radius * 0.3);
    };
    /** The sky it will climb: people tap where the light goes, not only the brow. */
    const sky = (x: number, y: number) => {
      const s = api.scene();
      return !!s && live && y > 0 && y < s.horizon && Math.abs(x - s.sunX) < s.radius * 2.4;
    };
    return {
      id: "pride-sunrise",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const b = measureBackdrop(section, origin);
        if (!b || !(b.img.currentSrc || b.img.src).includes(PICTURE)) return null;
        // On wide screens it lies over the whole hero, not only the picture: the light also reaches the title's side.
        const block = b.img.closest("[data-hero-art]");
        if (ledge.phone) {
          if (block && canvas.parentElement !== block) block.append(canvas);
        } else if (block && block.nextElementSibling !== canvas) block.after(canvas);
        const triplet = getComputedStyle(section).getPropertyValue("--hero-base-rgb").match(/[\d.]+/g);
        if (triplet && triplet.length >= 3) base = [Number(triplet[0]) / 255, Number(triplet[1]) / 255, Number(triplet[2]) / 255];
        load(b.img, ledge.phone);
        loadLogo(section);
        const quote = section.querySelector("blockquote")?.getBoundingClientRect();
        return placeSunrise({
          width: ledge.width,
          height: ledge.phone ? b.rect.height : ledge.height,
          pic: b.rect,
          top: TOP,
          phone: ledge.phone,
          size: params.size,
          ink: ledge.ink,
          text: quote && quote.width > 2 ? relRect(quote, origin) : null,
        });
      },
      paint: (s, dpr) => fit(s, dpr),
      still: (s) => compose(s),
      frame: (now) => {
        const s = api.scene();
        if (!s || !land || land.lost) return false;
        if (!land.ready) {
          api.wakeIn(60);
          return false;
        }
        // Real time, not the loop's: between two naps at rest a twelfth of a second goes by.
        const dt = clamp((now - before) / 1000, 0, 0.14);
        before = now;
        if (frozen) {
          freeze(Number(frozen));
          clock += dt;
          draw(s);
          return true;
        }
        const moving = live1(s, dt);
        draw(s);
        if (moving) {
          quiet = 0;
          return true;
        }
        quiet += dt;
        if (quiet < PEACE_S || !(show.over || touched)) api.wakeIn(TWOS_MS);
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.sunX - s.radius, top: s.horizon - s.radius * (1 + TOP), width: s.radius * 2, height: s.radius * (1 + TOP) };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.sunX, y: s.horizon - (1 + REST) * s.radius * 0.5 };
      },
      cursor: (x, y) => (reach(x, y) ? "grab" : sky(x, y) ? "pointer" : null),
      onPointer: (p) => {
        const over = reach(p.x, p.y);
        const wake = over !== hover || quiet >= PEACE_S;
        hover = over;
        if (!wake) return false;
        quiet = 0;
      },
      onPress: (x, y) => {
        if (!reach(x, y)) return false;
        touched = true;
        press(sun);
        grabbed = { x, y, c: sun.c, moved: false, since: 0 };
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        if (!s) return;
        const dx = p.x - grabbed.x;
        const up = grabbed.y - p.y;
        if (Math.hypot(dx, up) < 4 && !grabbed.moved) return;
        grabbed.moved = true;
        pull(sun, grabbed.c + ((s.phone ? Math.max(up, Math.abs(dx) * 0.8) : up) * GAIN) / s.radius, dx / s.radius);
      },
      onRelease: () => letGo(sun),
      onClick: (x, y) => {
        if (!reach(x, y) && !sky(x, y)) return false;
        touched = true;
        click(sun);
        return true;
      },
      force: { rise: () => click(sun), heave: () => heave(sun, 0.6) },
      dispose: () => {
        disposed = true;
        land?.dispose();
        picture.remove();
      },
    };
  });
}
