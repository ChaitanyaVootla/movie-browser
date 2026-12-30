import {
  backdropPoint, clamp, createRng, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, relRect, runProp, sizeGlCanvas, smoothstep, styleWriter,
  type Circle, type Point, type Rect,
} from "../kit";
import { createBubbles } from "./bubbles";
import { createScene, type Frame, type Scene3 } from "./gl-scene";
import { bodyBox, findSeat, fishLength, spotCircles, STILL_FISH, type Seat } from "./layout";
import { paintRays } from "./light";
import { paintMasks } from "./masks";
import { atRest, CALM, createLife, fishPose, FOCAL, nest, notice, project, setOff, stepLife, SURGE, windUp, type Lens } from "./motion";
import type { AnemoneParams } from "./params";
import { joyLoop, timed, titleLap } from "./path";
import { findWay, HOLE, makeWater, openWater, type Spot, type SpotId, type Stop, type Water } from "./places";

interface Stage {
  seat: Seat;
  width: number;
  height: number;
  phone: boolean;
  /** The whole still, cropped edges included. */
  picture: Rect;
  /** The canvas at rest, and while he is out. */
  home: Rect;
  wide: Rect;
  ink: Rect | null;
  /** Fish length at home, px. */
  length: number;
  fade: [number, number];
  lens: Lens;
  /** Both fish of the still. */
  bodies: Circle[];
  /** What must stay readable: tagline, ratings, buttons. */
  words: Rect[];
  water: Water;
}
export interface AnemoneParts {
  layer: HTMLElement;
  scene: HTMLCanvasElement;
  rays: readonly [HTMLCanvasElement, HTMLCanvasElement];
  params: AnemoneParams;
}
/** Found this often, he swims his lap round the title and goes home. */
const FINDS = 3;
/** Nobody plays: he comes home after so long in hiding, s; and shows the trick again after so long at home, ms. */
const [PATIENCE, PATIENCE_SHOWING] = [11, 5.2];
const AGAIN_MS = 34_000;

export function runAnemone({ layer, scene: canvas, rays, params }: AnemoneParts): () => void {
  const rnd = createRng(randomSeed());
  return runProp<Stage>(layer, (api) => {
    const life = createLife();
    const bubbles = createBubbles(rnd);
    const showRays = rays.map((r) => styleWriter(r, "opacity"));
    const moveRays = rays.map((r) => styleWriter(r, "transform"));
    const moveCanvas = styleWriter(canvas, "transform");
    let gl: Scene3 | null = null;
    let px = 1;
    let dpr = 1;
    let win: Rect | null = null;
    let raysPainted = false;
    let lettersFor = "";
    let reefFor = "";
    let press = 0;
    let stroking = false;
    let drawnAt = 0;
    let trail = 0;
    let hintAt = 0;
    /** When he shows his trick by himself (0 = never). */
    let showAt = 0;
    let showing = false;
    let finds = 0;
    let been: SpotId[] = [];

    const letters = (s: Stage, section: HTMLElement) => {
      const img = heroLogoElement(section);
      if (!(img instanceof HTMLImageElement) || !s.ink) return;
      const key = `${img.currentSrc || img.src}|${Math.round(s.ink.width)}`;
      if (key === lettersFor) return;
      const ink = s.ink;
      void loadReadableCopy(img, "anemone").then((copy) => {
        if (!copy || !gl || api.scene()?.ink?.width !== ink.width) return;
        const c = document.createElement("canvas");
        c.width = Math.round(ink.width * Math.min(2, dpr));
        c.height = Math.round(ink.height * Math.min(2, dpr));
        const ctx = c.getContext("2d");
        if (!ctx) return;
        // White letters on black: the red channel is where there is ink.
        ctx.drawImage(copy, 0, 0, c.width, c.height);
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, c.width, c.height);
        gl.setLetters(c);
        lettersFor = key;
      });
    };
    const openWindow = (s: Stage, to: Rect) => {
      if (win === to) return;
      win = to;
      // Capped: the wide sheet at 2x would be a lot of water for nothing.
      px = sizeGlCanvas(canvas, to.width, to.height, dpr, to === s.wide ? 1_300_000 : 700_000);
      moveCanvas(`translate3d(${to.left}px,${to.top}px,0)`);
      if (to !== s.wide) return;
      const width = Math.round(Math.min(1400, s.picture.width * px));
      if (reefFor === `${width}`) return;
      const masks = paintMasks(width, Math.round((width * s.picture.height) / s.picture.width));
      if (!masks) return;
      gl?.setReef(masks);
      reefFor = `${width}`;
    };
    const out = () => life.mode === "swim" || life.mode === "hide" || life.sun > 0.004 || bubbles.count() > 0;
    const draw = (s: Stage) => {
      if (!gl) return;
      openWindow(s, out() ? s.wide : s.home);
      if (!win) return;
      const { seat } = s;
      const pose = fishPose(life, s.length, s.lens);
      const swims = life.mode === "swim";
      const near = 1 - smoothstep(0.9, 1.9, Math.hypot(life.place.x - seat.x, life.place.y - seat.y) / seat.r);
      const p = api.pointer();
      const frame: Frame = {
        win,
        px,
        eye: [s.lens.x, s.lens.y, FOCAL],
        crown: [seat.x, seat.y, 0],
        r: seat.r,
        time: life.time,
        swell: [0.3, 0.05, 0.12, life.swell],
        lean: life.lean,
        pointer: p ? [p.x, p.y, seat.r * 0.5, press] : [0, 0, 0, 0],
        kick: life.kick,
        kickT: life.kickT,
        shut: life.shut,
        fish: pose,
        room: life.place.z < 0 ? 0 : s.length * (0.235 + 0.07 * clamp(life.peek, 0, 1)) * near,
        ripples: 0.5 + 0.5 * life.sun,
        sun: life.sun,
        fade: s.fade,
        ink: s.ink,
        picture: s.picture,
        masked: [lettersFor !== "", reefFor !== ""],
        lit: life.sun,
        cast: [life.place.x + 6, life.place.y + s.length * 0.3, s.length * life.place.s * 0.52, swims ? smoothstep(10, 70, life.place.z) * 0.55 : 0],
        castDir: norm2(life.fwd[0], life.fwd[1] * 0.6),
        bubbles: bubbles.data,
        bubbleCount: bubbles.count(),
      };
      gl.draw(frame);
      drawnAt = performance.now();
    };
    const shine = (s: Stage) => {
      // A phone's title is under the picture: its shafts cross the still, so they stay thin.
      const on = life.sun * (s.phone ? 0.42 : 1);
      if (on > 0.004 && !raysPainted) {
        raysPainted = true;
        rays.forEach((r, i) => paintRays(r, 21 + i * 7));
      }
      const t = life.time;
      showRays[0]((on * (0.8 + 0.2 * Math.sin(t * 1.7))).toFixed(3));
      showRays[1]((on * (0.55 + 0.35 * Math.sin(t * 1.1 + 2))).toFixed(3));
      if (on <= 0.004) return;
      const drift = s.width * 0.012;
      moveRays[0](`translate3d(${(Math.sin(t * 0.7) * drift).toFixed(1)}px,0,0) skewX(${(Math.sin(t * 0.5) * 1.6).toFixed(2)}deg)`);
      moveRays[1](`translate3d(${(Math.cos(t * 0.6) * drift - drift).toFixed(1)}px,0,0) skewX(${(-3 - Math.sin(t * 0.63) * 2).toFixed(2)}deg)`);
    };

    /** Somewhere he was not just now; his first dive is always into the tube sponge, his showing always close by. */
    const nextSpot = (s: Stage): Spot | null => {
      const { spots } = s.water;
      const wish = spots.find((q) => q.id === (showing ? "reef" : been.length ? "" : "tube"));
      const fresh = spots.filter((q) => !been.includes(q.id));
      const pick = wish ?? (fresh.length ? fresh : spots.filter((q) => q.id !== been[been.length - 1]))[Math.floor(rnd() * 0.999 * Math.max(1, fresh.length || spots.length - 1))] ?? spots[0];
      if (!pick) return null;
      if (!showing) been = [...been.slice(-(spots.length - 2)), pick.id];
      return pick;
    };
    const pace = (s: Stage) => s.picture.width * (s.phone ? 0.95 : 0.8);
    /** From where he is through the water to a hiding place. */
    const hideAway = (s: Stage, from: string, before: Stop[]) => {
      const spot = nextSpot(s);
      if (!spot) return goHome(s, from, before, false);
      const way = findWay(s.water, from, spot.gate, rnd);
      const slip: Stop = { ...spot.out, x: (spot.out.x + spot.hidden.x) / 2, y: (spot.out.y + spot.hidden.y) / 2, z: spot.out.z * 0.8 };
      setOff(life, timed([life.place, ...before, ...(before.length || from === "home" ? way.slice(1) : way), slip, spot.hidden], pace(s)), spot, false);
      hintAt = 0;
    };
    const goHome = (s: Stage, from: string, before: Stop[], lap: boolean) => {
      const w = nest(s.seat, 0);
      const home = project(s.lens, w, 1);
      const { ink } = s;
      let stops: Stop[];
      if (lap && ink) {
        const gate = home.x > ink.left + ink.width * HOLE.u ? "titleRight" : "titleLeft";
        const hole = { x: ink.left + ink.width * HOLE.u, y: ink.top + ink.height * HOLE.v, r: ink.width * HOLE.r };
        stops = [...findWay(s.water, from, gate, rnd), ...titleLap({ ink, hole, home, length: s.length, phone: s.phone })];
      } else stops = [...findWay(s.water, from, "home", rnd).slice(0, -1), home];
      setOff(life, timed([life.place, ...before, ...(before.length ? stops.slice(1) : stops)], pace(s) * (lap ? 1.05 : 0.8)), null, lap);
    };
    /** Out of the anemone: by a click, or once in a while by himself. */
    const start = (byHimself: boolean): boolean => {
      if (!api.scene() || !gl?.ready || life.mode !== "home") return false;
      showing = byHimself;
      finds = 0;
      if (!byHimself) showAt = 0;
      windUp(life);
      return true;
    };
    const found = (s: Stage) => {
      const spot = life.spot;
      if (!spot) return;
      showing = false;
      finds++;
      const scale = s.length / 88;
      bubbles.blow(life.place.x, life.place.y, 30, 12, s.length * 0.6, 6.5 * scale);
      life.spin = Math.PI * 2;
      const gate = s.water.nodes[spot.gate];
      const loop = joyLoop(openWater(gate, s.length, s.bodies, s.words, s.width, s.wide.height), s.length, rnd() < 0.5 ? 1 : -1);
      if (finds >= FINDS) goHome(s, spot.gate, loop, true);
      else hideAway(s, spot.gate, loop);
    };
    /** How close a click must be to be a catch. */
    const reach = (s: Stage) => Math.max(s.phone ? 36 : 40, s.length * life.place.s * 0.62);
    const onFish = (s: Stage, x: number, y: number) => Math.hypot(x - life.place.x, y - life.place.y) < reach(s);
    const inCrown = (s: Stage, x: number, y: number) => {
      const b = bodyBox(s.seat);
      return x > b.left - 8 && x < b.left + b.width + 8 && y > b.top - 8 && y < b.top + b.height;
    };

    return {
      id: "anemone",
      place: (ledge, section, origin) => {
        const still = measureBackdrop(section, origin);
        if (!still) return null;
        const words = Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta], button, a"))
          .filter((el) => !layer.contains(el) && !el.closest("[aria-hidden='true'], nav, header"))
          .map((el) => relRect(el.getBoundingClientRect(), origin))
          .filter((r) => r.width > 8 && r.height > 8 && r.width < ledge.width * 0.9);
        const { ink, width, height, phone } = ledge;
        const [a, b] = [backdropPoint(still, 0, 0), backdropPoint(still, 1, 1)];
        const picture: Rect = { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
        const bodies = spotCircles(picture, STILL_FISH);
        const seat = findSeat({ width, height, phone, picture, words: ink ? [...words, ink] : words, fish: bodies, size: params.size });
        if (!seat) return null;
        const body = bodyBox(seat);
        const room = seat.r * 0.5;
        const cut = (l: number, t: number, r: number, bottom: number): Rect => {
          const [x0, y0, x1, y1] = [Math.max(0, Math.floor(l)), Math.max(0, Math.floor(t)), Math.min(width, Math.ceil(r)), Math.min(height, Math.ceil(bottom))];
          return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
        };
        const home = cut(body.left - room, body.top - room, body.left + body.width + room, body.top + body.height + room * 0.4);
        const foot = phone ? picture.top + picture.height : height;
        const length = fishLength(seat);
        return {
          seat, width, height, phone, picture, home, ink, length, bodies, words,
          wide: cut(0, 0, width, Math.max(foot, ink ? ink.top + ink.height + 30 : 0, home.top + home.height)),
          fade: phone ? [foot - seat.r * 0.1, foot + seat.r * 0.55] : [foot - seat.r * 0.7, foot + seat.r * 0.02],
          lens: { x: width * 0.5, y: height * 0.42 },
          water: makeWater({ picture, ink, seat, phone, width, height, length, bodies }),
        };
      },
      paint: (s, ratio) => {
        dpr = ratio;
        win = null;
        gl ??= createScene(canvas, s.phone ? Math.round(params.tentacles * 0.62) : params.tentacles, s.phone, () => {
          if (params.first > 0 && window.scrollY < 40) showAt = performance.now() + params.first * 1000;
          const now = api.scene();
          if (!now) return;
          draw(now);
          canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
          api.wake();
        });
        const section = layer.closest("section");
        if (section) letters(s, section);
        // The page moved under him: his route no longer fits, so he is home again.
        if (life.mode !== "home") Object.assign(life, { mode: "home", t: 0, spot: null, wantSun: false });
        stepLife(life, 0, s.seat, s.lens, rnd);
        draw(s);
      },
      still: (s) => {
        life.peek = life.wantPeek = 0.85;
        life.swell = 1.2;
        stepLife(life, 0, s.seat, s.lens, rnd);
        life.fwd = [-0.72, -0.2, 0.66];
        draw(s);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        const p = api.pointer();
        const eyeOn = p && now - p.movedAt < 2500 ? p : null;
        // With a hand at his door he does not need to invite anybody.
        const visited = stroking || (eyeOn !== null && Math.hypot(eyeOn.x - s.seat.x, eyeOn.y - s.seat.y) < s.seat.r * 2);
        if (showAt && now > showAt) {
          if (visited) showAt = now + 2500;
          else if (start(true)) showAt = 0;
        }
        if (stroking && p) {
          // Stroked: the crown follows the hand, and lies flatter the faster it goes.
          life.combed[0] = clamp(p.vx / 700, -0.9, 0.9) * (now - p.movedAt < 90 ? 1 : 0.4);
          life.combed[1] = clamp(p.vy / 900, -0.6, 0.7) * (now - p.movedAt < 90 ? 1 : 0.4);
        } else life.combed = [0, 0];
        const event = stepLife(life, dt, s.seat, s.lens, rnd, eyeOn);
        const touching = p !== null && (stroking || (life.mode !== "wind" && now - p.movedAt < 1500));
        const hold = touching && p ? clamp(1.25 - Math.hypot(p.x - s.seat.x, p.y - s.seat.y) / (s.seat.r * 1.5), 0, 1) : 0;
        press += (hold * (stroking ? 1.05 : 0.8) - press) * (1 - Math.exp(-dt * (hold > press ? 9 : 2.6)));

        const scale = s.length / 88;
        const { place } = life;
        if (event === "burst") {
          bubbles.blow(place.x, place.y, 70, 11, s.length * 0.7, 6 * scale);
          hideAway(s, "home", []);
        } else if (event === "hid") bubbles.blow(place.x, place.y - 6, place.z, 4, s.length * 0.3, 4.4 * scale);
        else if (event === "home") {
          bubbles.blow(place.x, place.y, 70, 6, s.length * 0.5, 4.5 * scale);
          showAt = params.first > 0 ? now + AGAIN_MS : 0;
        }
        if (life.mode === "swim") {
          trail += life.speed * dt;
          if (trail > s.length * 1.1) {
            trail = 0;
            bubbles.blow(place.x - life.fwd[0] * s.length * 0.4, place.y, place.z, 1, 8, 4.4 * scale * place.s);
          }
        } else if (life.mode === "hide") {
          // A bubble or two betray him.
          if (life.t > hintAt) {
            hintAt = life.t + 0.9 + rnd() * 0.7;
            bubbles.blow(place.x + life.fwd[0] * s.length * 0.4, place.y - s.length * 0.1, place.z, rnd() < 0.4 ? 2 : 1, 7, 4.2 * scale);
          }
          if (life.t > (showing ? PATIENCE_SHOWING : PATIENCE) && life.spot) goHome(s, life.spot.gate, [], false);
        }
        bubbles.step(dt, now, s.bodies);
        shine(s);
        const busy = life.mode !== "home" || life.sun > 0.004 || bubbles.count() > 0 || press > 0.01 || life.kickT < 1.7 || life.scaredFor > 0 || life.curiousFor > 0 || stroking;
        if (!busy && atRest(life)) {
          draw(s);
          // The next surge, or his next showing, whichever comes sooner.
          const calm = (SURGE + CALM - life.surge) * 1000;
          life.surge = SURGE + CALM;
          api.wakeIn(showAt ? Math.min(calm, Math.max(60, showAt - now)) : calm);
          return false;
        }
        // The swell alone, and he in hiding, are slow: half the frames are enough for them.
        if ((busy && life.mode !== "hide") || now - drawnAt > 30) draw(s);
        return true;
      },
      box: () => {
        const s = api.scene();
        return s && bodyBox(s.seat);
      },
      clickAt: (): Point | null => {
        const s = api.scene();
        return s && { x: life.place.x, y: life.place.y };
      },
      cursor: (x, y) => {
        const s = api.scene();
        if (!s || !gl?.ready || life.mode === "swim") return null;
        if (onFish(s, x, y)) return "pointer";
        return inCrown(s, x, y) ? "grab" : null;
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || !gl?.ready || !inCrown(s, x, y) || (life.mode === "home" && onFish(s, x, y))) return false;
        stroking = true;
        return true;
      },
      onDrag: () => undefined,
      onRelease: (p) => {
        stroking = false;
        if (!p) return;
        life.leanV[0] += clamp(p.vx / 260, -4, 4);
        life.leanV[1] += clamp(p.vy / 340, -3, 3);
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        if (life.mode !== "home") return;
        const near = 1 - Math.hypot(p.x - s.seat.x, p.y - s.seat.y) / (s.seat.r * 2.1);
        if (near <= 0) return false;
        notice(life, p.x - life.place.x, p.y - life.place.y, Math.hypot(p.vx, p.vy), near);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        if (life.mode === "home") return (inCrown(s, x, y) || onFish(s, x, y)) && start(false);
        if (life.mode === "hide") {
          if (onFish(s, x, y)) found(s);
          else {
            // Not there: he ducks, and his giggle comes up as bubbles.
            life.duckFor = 0.35;
            bubbles.blow(life.place.x, life.place.y - 4, life.place.z, 4, s.length * 0.35, 4.6 * (s.length / 88));
          }
          return true;
        }
        if (life.mode === "swim" && onFish(s, x, y)) life.spin = Math.PI * 2;
        return true;
      },
      onScroll: (dy, y) => {
        if (y > 40) showAt = 0;
        life.leanV[1] += clamp(dy, -60, 60) * 0.02;
        if (life.mode === "home") life.surge = Math.min(life.surge, SURGE * 0.5);
      },
      force: {
        go: () => {
          if (start(false)) api.wake();
        },
        found: () => {
          const s = api.scene();
          if (s && life.mode === "hide") found(s);
        },
        ...Object.fromEntries(
          (["tube", "tail", "branches", "reef", "letters", "eye"] as const).map((id) => [
            id,
            () => {
              const s = api.scene();
              const spot = s?.water.spots.find((q) => q.id === id);
              if (!s || !spot) return;
              setOff(life, timed([life.place, spot.hidden], 1e5), spot, false);
              api.wake();
            },
          ])
        ),
      },
      dispose: () => gl?.dispose(),
    };
  });
}

function norm2(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y);
  return l > 1e-3 ? [x / l, y / l] : [1, 0];
}
