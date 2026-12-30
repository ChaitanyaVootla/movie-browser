/** Runs the sunken place: puts the cup on the page, listens for the stirring hand, and hands the hero over to the dark and back. */
import { canvasSize, devQuery, endWithHero, heroLogoElement, loadReadableCopy, measureBackdrop, relRect, runProp, styleWriter, viewPicture, whenPainted, type Rect } from "../kit";
import { createCupStage, type CupStage, type CupState } from "./cup-stage";
import { createFallStage, type FallStage } from "./fall-stage";
import { bodyBox, canvasBox, PICTURE, seat, SIZE, wayRound, type Hero, type Seat } from "./layout";
import { LOGO, lettersOf, stepLetters, type Letter } from "./letters";
import type { SunkenPlaceParams } from "./params";
import { busy, call, eyeOf, flashNow, knock, letGo, newPlay, point, REST_ANGLE, smooth, step, strike, stunned } from "./play";
import { measureVeil, type Veil } from "./veil";
import { unit, type Vec } from "./view";
import { manAt, windowAt } from "./window";

interface Parts {
  layer: HTMLElement;
  cup: HTMLCanvasElement;
  params: SunkenPlaceParams;
}
interface Scene {
  hero: Hero;
  seat: Seat;
  logo: Rect | null;
  veil: Veil;
}

/** Between two drawings of the tea while nothing else moves (ms). */
const IDLE_MS = 105;
/** The invitation again, smaller, when nobody has played for so long (s). */
const AGAIN = 13;
/** How near the cup a hand without a button pressed stirs it (rim radii). */
const NEAR = 1.95;

export function runSunkenPlace({ layer, cup, params }: Parts): () => void {
  const auto = devQuery()?.get("first") !== "off" && params.invite > 0;
  return runProp<Scene>(layer, (api) => {
    const play = newPlay();
    // Inside the hero, right under the page's words: the layer itself lies over them.
    const fall = document.createElement("canvas");
    fall.setAttribute("aria-hidden", "true");
    fall.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;opacity:0";
    const showFall = styleWriter(fall, "opacity");
    let disposed = false;
    let clock = 3;
    let last = 0;
    let fell = 0;
    let nextCall = Infinity;
    let calls = 0;
    let held = false;
    let letters: Letter[] | null = null;
    let logo: HTMLImageElement | null = null;
    let block: HTMLElement | null = null;
    let loading = false;
    let hidden = false;
    let fresh = true;

    let china: CupStage | null = null;
    let dark: FallStage | null = null;
    /** What the dark needs to know, kept until there is one: where it lies, and its pictures. */
    let lay = () => {};
    let show = () => {};
    // A WebGL context asked for while the page is still being drawn holds the page up.
    const waiting = whenPainted(() => {
      china = createCupStage(cup, () => {
        fresh = true;
        if (api.reducedMotion) china?.draw(cupNow());
        else api.wake();
      });
      dark = createFallStage(fall, () => api.wake());
      lay();
      show();
    });

    function load(section: HTMLElement, still: HTMLImageElement): void {
      if (loading || !dark) return;
      loading = true;
      const shown = heroLogoElement(section);
      const img = shown instanceof HTMLImageElement && (shown.currentSrc || shown.src).includes(LOGO) ? shown : null;
      void Promise.all([loadReadableCopy(still, "sunken-place"), img ? loadReadableCopy(img, "sunken-place") : null]).then(([a, b]) => {
        if (disposed || !a) return;
        dark?.pictures(a, b);
        logo = b && img;
        api.wake();
      });
    }

    /** The page's own title steps back while the canvas draws it. */
    function takeOver(on: boolean): void {
      if (on === hidden) return;
      hidden = on;
      showFall(on ? "1" : "0");
      if (logo) logo.style.opacity = on ? "0" : "";
    }

    /** The table under the cup ends with the hero: gone at its last row, whole 60 px above. */
    let foot: readonly [number, number] = [0, 1];

    function cupNow(): CupState {
      const s = api.scene();
      const w = s && windowAt(play.depth, clock, 0, s.hero.picture, s.hero);
      const far: Vec = s && w ? unit([(w.x - s.seat.x) / s.seat.r / 9, 0.55, -0.8]) : [0, 0.55, -0.8];
      const k = knock(play);
      return {
        spoon: { angle: play.angle, speed: play.speed, cocked: play.cocked, held: play.held },
        whirl: play.whirl,
        wind: play.wind,
        turned: play.turned % (Math.PI * 200),
        eye: eyeOf(play),
        ring: play.ring,
        sunk: smooth(0.04, 0.75, play.depth),
        foot,
        flash: flashNow(play) * 0.9,
        window: far,
        windowSize: 0.5 * (w?.scale ?? 1),
        sway: [0.006 * Math.abs(k), 0.006 * k, 0],
      };
    }

    function draw(s: Scene, letterMoving: boolean, down: boolean): void {
      const white = flashNow(play);
      const on = !!dark?.ready && !dark.lost && (down || letterMoving);
      if (on && dark) {
        dark.draw({
          window: windowAt(play.depth, clock, knock(play), s.hero.picture, s.hero),
          down: play.depth,
          fell,
          rush: Math.min(1, Math.abs(play.fall) * 0.9),
          twist: Math.sign(play.wind) * 0.5 * smooth(0.25, 1, play.whirl) * smooth(0, 0.12, play.depth) * (1 - smooth(0.2, 0.7, play.depth)),
          time: clock % 600,
          white,
          letters,
          man: manAt(play.depth, clock, s.hero),
        });
      }
      takeOver(on);
      china?.draw(cupNow());
    }

    const over = (x: number, y: number) => {
      const s = api.scene();
      return s && wayRound(s.seat, { x, y });
    };
    /** On the cup, the saucer or the spoon: there one can press. */
    const onCup = (x: number, y: number) => {
      const s = api.scene();
      if (!s) return false;
      const b = bodyBox(s.seat);
      const pad = s.hero.phone ? 10 : 4;
      return x > b.left - pad && x < b.left + b.width + pad && y > b.top - s.seat.r * 0.8 && y < b.top + b.height + pad;
    };

    return {
      id: "sunken-place",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const found = viewPicture(section, origin, PICTURE, SIZE);
        const b = measureBackdrop(section, origin);
        if (!found || !b) return null;
        show = () => load(section, found.img);
        show();
        const words: Rect[] = [];
        if (ledge.ink) words.push(ledge.ink);
        for (const el of Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-testid='watch-options']"))) {
          const r = el.getBoundingClientRect();
          if (r.width > 2) words.push(relRect(r, origin));
        }
        const { view } = found;
        const picture: Rect = { left: view.x, top: view.y, width: SIZE.width * view.scale, height: SIZE.height * view.scale };
        const hero: Hero = { width: ledge.width, height: ledge.height, phone: ledge.phone, aside: false, picture, words };
        const stand = seat(hero);
        if (!stand) return null;
        hero.aside = !hero.phone && stand.x > hero.width * 0.62;
        const el = heroLogoElement(section);
        const words_ = el?.closest<HTMLElement>(".hero-block-end") ?? null;
        if (block && block !== words_) block.style.backgroundColor = "";
        block = words_;
        if (block && fall.nextElementSibling !== block) block.before(fall);
        // On phones its ground is the colour that lies under it anyway; without it the letters can sink behind the words.
        if (block) block.style.backgroundColor = "transparent";
        return { hero, seat: stand, logo: el && relRect(el.getBoundingClientRect(), origin), veil: measureVeil(section, picture, ledge.phone) };
      },
      paint: (s, dpr) => {
        const box = canvasBox(s.seat);
        const size = canvasSize(box.width, box.height, Math.max(dpr, 1.75), 800_000);
        cup.width = size.width;
        cup.height = size.height;
        cup.style.width = `${box.width}px`;
        cup.style.height = `${box.height}px`;
        cup.style.transform = `translate(${box.left}px,${box.top}px)`;
        const below = box.top + box.height - s.hero.height;
        foot = [below, below + 60].map((v) => (v * size.height) / box.height) as [number, number];
        const all = canvasSize(s.hero.width, s.hero.height, dpr, 1_900_000);
        fall.width = all.width;
        fall.height = all.height;
        fall.style.width = `${s.hero.width}px`;
        fall.style.height = `${s.hero.height}px`;
        endWithHero(fall, s.hero.height);
        lay = () => dark?.place(s.hero, all.dpr, s.hero.picture, s.veil);
        lay();
        letters = s.logo && lettersOf(s.logo);
        fresh = true;
      },
      frame: (now) => {
        const s = api.scene();
        if (!s || !china?.ready || china.lost) return false;
        const ready = !!dark?.ready && !dark.lost && fall.isConnected;
        // Its own clock: between two drawings at rest the loop sleeps. A long sleep does not fast-forward anything.
        const d = last ? Math.min((now - last) / 1000, 0.1) : 0;
        last = now;
        clock += d;
        if (ready && nextCall === Infinity && auto) nextCall = clock + params.invite;
        if (clock > nextCall && call(play, calls ? 0.7 : 1)) {
          calls++;
          nextCall = clock + AGAIN;
        }
        const before = play.depth;
        step(play, d);
        if (!ready) play.depth = play.sink = play.fall = 0;
        if (play.depth > 0.1 || play.hand !== null) nextCall = clock + AGAIN;
        fell += Math.max(-0.03, (play.depth - before) * 1.1) + d * 0.05 * play.depth;
        const moving = !!letters && ready && stepLetters(letters, d, play.depth, play.flash, clock, s.hero);
        const lively = busy(play) || moving;
        draw(s, moving, play.depth > 0 || (play.flash >= 0 && play.flash < 1));
        if (fresh) {
          fresh = false;
          cup.style.opacity = "1";
        }
        if (lively) return true;
        api.wakeIn(IDLE_MS);
        return false;
      },
      still: () => china?.draw(cupNow()),
      box: () => {
        const s = api.scene();
        return s && bodyBox(s.seat);
      },
      cursor: (x, y) => (onCup(x, y) ? "grab" : null),
      onPointer: (p) => {
        if (held) return true;
        const w = over(p.x, p.y);
        if (!w || w.far > NEAR || stunned(play)) {
          if (play.hand === null) return false;
          letGo(play);
          return true;
        }
        point(play, w.angle);
        return true;
      },
      onPress: (x, y) => {
        if (!onCup(x, y) || stunned(play)) return false;
        held = true;
        return true;
      },
      onDrag: (p) => {
        const w = over(p.x, p.y);
        if (w) point(play, w.angle);
      },
      onRelease: () => {
        held = false;
        letGo(play);
      },
      onClick: (x, y) => onCup(x, y) && strike(play),
      force: {
        down: () => {
          play.sink = play.depth = 1;
          play.idle = -1e6;
        },
        again: () => {
          play.downs = 1;
        },
        rest: () => Object.assign(play, newPlay(), { angle: REST_ANGLE }),
      },
      dispose: () => {
        disposed = true;
        waiting();
        takeOver(false);
        if (block) block.style.backgroundColor = "";
        fall.remove();
        china?.dispose();
        dark?.dispose();
      },
    };
  });
}
