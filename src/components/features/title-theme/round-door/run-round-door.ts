/** Runs the hill: wind through its grass, the hand in it, the knob in the hand, the light out of the door. */
import { canvasSize, clamp, createPictureCanvas, createTilt, devQuery, measureBackdrop, type PointerSample, type Rect, relRect, runProp } from "../kit";
import { angleFor, BALANCE, atRest, isShut, letGo, light, newDoor, peek, press, pull, step, tap, WIDE } from "./door";
import { createHill, type Hill } from "./hill";
import { type DoorScene, litAt, onHill, placeDoor, RING } from "./layout";
import { KNOB, LEAF_R } from "./leaf.glsl";
import { MAX_GUSTS } from "./common.glsl";
import { PICTURE } from "./outline";
import type { RoundDoorParams } from "./params";
import { bloomAt, BLOOM_TIME, nextWind, thirdGo } from "./play";
import { MAX_RINGS, MAX_SPECKS, newAir, type Ring, RING_LIFE, SEED, shed, stepAir, writeAir, writeRings } from "./specks";
import { blow, COLS, gust, type Hand, isCalm, newSheet, newWind, ROWS, stepSheet, stepWind } from "./wind";

interface Parts {
  layer: HTMLElement;
  /** The blades before the title's feet. */
  before: HTMLCanvasElement;
  params: RoundDoorParams;
}
const MAX_PIXELS = 2_600_000;

/** Every line of text under the title. */
function textRows(section: HTMLElement, origin: DOMRect): Rect[] {
  const logo = section.querySelector("[data-testid='hero-logo']");
  const column = logo?.closest(".flex.flex-col");
  if (!logo || !column) return [];
  const out: Rect[] = [];
  for (const child of Array.from(column.children)) {
    if (child.contains(logo) || child.closest("[aria-hidden='true'], [data-title-fx], [data-title-stage]")) continue;
    for (const row of child.children.length ? Array.from(child.children) : [child]) {
      const r = (row.matches("blockquote") ? row : (row.querySelector("blockquote") ?? row)).getBoundingClientRect();
      if (r.width > 2 && r.height > 2) out.push(relRect(r, origin));
    }
  }
  return out;
}

export function runRoundDoor({ layer, before, params }: Parts): () => void {
  return runProp<DoorScene>(layer, (api) => {
    const picture = createPictureCanvas();
    const canvas = picture.el;
    const door = newDoor();
    const wind = newWind();
    const sheet = newSheet();
    const air = newAir();
    const tilt = createTilt({ sway: 0, speed: 4 });
    const gustData = new Float32Array(MAX_GUSTS * 4);
    const blowData = new Float32Array(MAX_GUSTS * 4);
    const ringData = new Float32Array(MAX_RINGS * 8);
    const speckData = new Float32Array(MAX_SPECKS * 8);
    let hill: Hill | null = null;
    let asked = false;
    let disposed = false;
    let live = false;
    let clock = 5;
    let last = 0;
    let turns = 0;
    /** When the wind comes next, ms; 0 = never, below 0 = not set yet. */
    let windAt = params.first ? -1 : 0;
    let wantsOpen = false;
    let played = false;
    let goes = 0;
    let bloom = -1;
    let hover = false;
    let hand: { x: number; y: number; vx: number; deep: number; held: boolean } | null = null;
    let handLeft = 0;
    let holds: "knob" | "grass" | null = null;
    let grabbed = { x: 0, y: 0, a: 0, moved: false };
    let shedAt = 0;
    let turn = 0;
    let rattle = 0;
    let flare = 0;
    let breath = 0;
    let rings: Ring[] = [];
    let puffs = 0;
    let puffIn = 0;
    let arrive: number | null = null;

    const load = (phone: boolean) => {
      if (asked) return;
      asked = true;
      const place = () => {
        const s = api.scene();
        if (!disposed && s) fit(s);
      };
      const show = () => {
        const s = api.scene();
        if (disposed || !s) return;
        if (api.reducedMotion) compose(s);
        else api.wake();
      };
      void createHill(canvas, before, phone, place, show).then((made) => {
        if (disposed) made?.dispose();
        else hill = made;
        // No WebGL2: the untouched photograph is the fallback.
        if (!hill) picture.remove();
      });
    };
    const fit = (s: DoorScene, dpr = Math.min(2, window.devicePixelRatio || 1)) => {
      const size = canvasSize(s.width, s.height, dpr, MAX_PIXELS);
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
      hill?.place(s, canvas.width / s.width);
    };
    /** Where the knob is now, layer px. */
    const knob = (s: DoorScene) => {
      const [c, n] = [Math.cos(door.a), Math.sin(door.a)];
      const lever = KNOB.x * LEAF_R - 0.955;
      const [x, y, z] = [0.955 + lever * c - 0.145 * n, KNOB.y * LEAF_R, -0.255 + 0.145 * c + lever * n];
      const k = s.cam[2] / (s.cam[2] - z);
      return { x: s.x + (s.cam[0] + (x - s.cam[0]) * k) * s.r, y: s.y - (s.cam[1] + (y - s.cam[1]) * k) * s.r };
    };

    const draw = (s: DoorScene, move: readonly [number, number], sheetMoved: boolean) => {
      if (!hill?.ready || hill.lost) return;
      const flick = 0.5 + 0.28 * Math.sin(clock * 9.1) * Math.sin(clock * 3.7) + 0.22 * Math.sin(clock * 14.3 + 1);
      const fan = light(door.a);
      fan[2] *= 0.94 + 0.12 * flick;
      const tremble = door.shake * 0.02 * Math.sin(clock * 61) + rattle * 0.004 * Math.sin(clock * 47);
      gustData.fill(0);
      wind.gusts.forEach((g, i) => gustData.set([g.front, g.speed > 0 ? g.hard : -g.hard, g.speed, 0], i * 4));
      blowData.fill(0);
      wind.blows.forEach((b, i) => blowData.set([b.x, b.y, b.far, b.hard], i * 4));
      hill.draw({
        time: clock,
        tilt: [move[0] * 0.34, move[1] * 0.16],
        angle: Math.max(0, door.a + (door.a < 0.02 ? Math.abs(tremble) : tremble)),
        turn: turn + rattle * 0.5 * Math.sin(clock * 27),
        fan,
        glow: [0.8 + 0.14 * flick + 0.75 * flare + (hover ? 0.35 : 0), flick],
        gusts: gustData,
        blows: blowData,
        sheet: sheetMoved ? sheet.out : null,
        breath,
        bloom: bloomAt(bloom),
        rings: ringData,
        ringCount: writeRings(rings, s.stack[0], s.stack[1] - 4.05 * s.stack[2], s.r, ringData),
        specks: speckData,
        speckCount: writeAir(air, speckData, (x, y) => clamp(1.35 * litAt(s, x, y), 0.2, 1.15)),
      });
      if (!live) {
        live = true;
        picture.show(api.reducedMotion ? 0 : 700);
        if (!api.reducedMotion) before.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-in-out" });
      }
    };
    const compose = (s: DoorScene) => {
      door.a = 0.42;
      draw(s, [0, 0], false);
    };
    /** Seeds let go of the clocks the wind has reached. */
    const letSeedsFly = (s: DoorScene, from: (x: number, y: number) => boolean, share: number, speed: number) => {
      for (const [x, y] of hill?.clocks ?? []) if (from(x, y) && Math.random() < share) shed(air, { x, y, n: 2 + Math.round(2 * Math.random()), kind: SEED, speed, lift: 0.5 * s.r, unit: s.r, spread: 0.05 * s.r });
    };
    const wave = (s: DoorScene, hard: number, speed: number) => {
      gust(wind, s.width, s.height, hard, speed * s.r);
      puffs = 2;
      puffIn = 0.3;
      // When it gets to the door.
      if (speed > 0) arrive = (s.x + 0.5 * s.y + 0.12 * s.width) / (speed * s.r);
    };
    /** Each go counts, by click or by hand: the second is answered by the other half of the hill, the third makes it bloom. */
    const go = (s: DoorScene, x: number, y: number, what: "grass" | "door") => {
      played = true;
      goes++;
      const third = thirdGo(goes);
      const second = goes % 3 === 2;
      if (what === "door" && second) {
        // The house breathes out: the air from inside runs through the whole hill.
        blow(wind, s.x, s.y + 0.6 * s.r, 1.3);
        shed(air, { x: s.x - 0.2 * s.r, y: s.y + 0.4 * s.r, n: 16, kind: SEED, speed: -1.6 * s.r, lift: 1.5 * s.r, unit: s.r, spread: 0.4 * s.r });
      }
      if (what === "grass") {
        blow(wind, x, y, second ? 1.25 : 1.05);
        shed(air, { x, y: y - 0.12 * s.r, n: 9, speed: 0, lift: 2.1 * s.r, unit: s.r, spread: 0.16 * s.r });
        letSeedsFly(s, (a, b) => Math.hypot(a - x, b - y) < 2 * s.r, 0.7, 0.6 * s.r);
        if (second) {
          wave(s, 1.15, 6.4);
          wantsOpen = true;
        }
      }
      if (third) {
        bloom = 0;
        if (door.a < BALANCE) tap(door);
        blow(wind, s.x, s.y + 0.6 * s.r, 0.8);
      }
    };

    const alive = (s: DoorScene, dt: number): boolean => {
      clock += dt;
      if (windAt < 0) windAt = last + params.first * 1000;
      if (windAt && last >= windAt) {
        const next = nextWind(turns++, played);
        if (window.scrollY < 80) wave(s, next.hard, next.speed);
        windAt = last + next.wait * 1000;
      }
      if (arrive !== null && (arrive -= dt) <= 0) {
        arrive = null;
        rattle = 1;
        flare = 0.8;
        // The first gust blows it open a hand's breadth: it is a door, and it moves.
        if (isShut(door) && door.mode === "free") {
          if (wantsOpen) tap(door);
          else if (!played) peek(door, turns <= 1 ? 0.42 : 0.22);
        }
        wantsOpen = false;
        letSeedsFly(s, () => true, 0.4, 1.4 * s.r);
      }
      const wasWide = door.wide;
      const bump = step(door, dt, bloom >= 0 ? 20 : params.open);
      if (bump) {
        blow(wind, s.x, s.y + 0.4 * s.r, bump.hard * (bump.at === "frame" ? 0.75 : 0.3));
        if (bump.at === "frame") {
          flare = Math.max(flare, 0.7 * bump.hard);
          if (bump.hard > 0.3) puffs = Math.max(puffs, 1);
        }
      }
      if (!wasWide && door.wide && holds === "knob") go(s, s.x, s.y, "door");
      stepWind(wind, dt, s.width, s.height);
      if (bloom >= 0) {
        const early = bloom < 2.6;
        bloom += dt;
        if (early && Math.random() < dt * 34) shed(air, { x: s.x + (Math.random() - 0.5) * 2 * s.r, y: s.y + s.r, n: 1, kind: Math.random() < 0.55 ? SEED : undefined, speed: (Math.random() - 0.6) * 2.6 * s.r, lift: 2.4 * s.r, unit: s.r });
        if (bloom > BLOOM_TIME) bloom = -1;
      }
      const main = wind.gusts[wind.gusts.length - 1];
      stepAir(air, dt, s.r, main ? main.speed * 0.17 : 0.08 * s.r);
      flare *= Math.exp(-dt * 1.7);
      rattle *= Math.exp(-dt * 2.6);
      turn += ((holds === "knob" ? 0.5 : 0) + door.a * 0.4 - turn) * (1 - Math.exp(-dt * 9));
      if (puffs > 0 && (puffIn -= dt) <= 0) {
        puffs--;
        puffIn = 1.3;
        rings = [...rings, { t: 0, size: 0.85 + 0.35 * Math.random(), seed: Math.random() * 6 }].slice(-MAX_RINGS);
      }
      if (rings.length) rings = rings.filter((r) => (r.t += dt) < RING_LIFE);
      const busy = !isCalm(wind) || !atRest(door) || flare > 0.04 || rattle > 0.04 || bloom >= 0 || air.specks.length > 0 || rings.length > 0 || puffs > 0 || arrive !== null || sheet.moving || hand !== null;
      breath += ((busy ? 1 : 0) - breath) * (1 - Math.exp(-dt * 1.6));
      return busy;
    };
    const inField = (h: { x: number; y: number; vx: number; deep: number; held: boolean }, s: DoorScene): Hand | null => {
      if (!hill) return null;
      const [left, top, width, height] = hill.field;
      const reach = (h.held ? 0.88 : 0.6) * s.r;
      return { x: ((h.x - left) / width) * COLS, y: ((h.y - top) / height) * ROWS, vx: h.vx, wide: (reach / width) * COLS, tall: ((reach * 0.95) / height) * ROWS, deep: h.deep };
    };
    const near = (x: number, y: number, room: number) => {
      const s = api.scene();
      return !!s && live && Math.hypot(x - s.x, y - s.y) < s.r * room;
    };
    const onKnob = (x: number, y: number) => {
      const s = api.scene();
      if (!s || !live) return false;
      const k = knob(s);
      return Math.hypot(x - k.x, y - k.y) < Math.max(s.r * 0.26, s.phone ? 30 : 26);
    };
    const onGrass = (x: number, y: number) => {
      const s = api.scene();
      return !!s && live && onHill(s, x, y);
    };
    const stroke = (p: PointerSample, held: boolean) => {
      const s = api.scene();
      if (!s) return;
      hand = { x: p.x, y: p.y, vx: clamp(p.vx, -2600, 2600), deep: held ? 1 : 0.62, held };
      handLeft = held ? 9 : 0.9;
      const fast = Math.hypot(p.vx, p.vy);
      // A quick stroke through the flowers takes some along.
      if (fast > (held ? 520 : 1100) && clock - shedAt > 0.07 && litAt(s, p.x, p.y) > 0.3) {
        shedAt = clock;
        shed(air, { x: p.x, y: p.y, n: held ? 2 : 1, speed: clamp(p.vx * 0.35, -5 * s.r, 5 * s.r), lift: 1.5 * s.r, unit: s.r, spread: 0.2 * s.r });
        letSeedsFly(s, (x, y) => Math.hypot(x - p.x, y - p.y) < 0.6 * s.r, 0.8, p.vx * 0.3);
      }
    };
    return {
      id: "round-door",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const b = measureBackdrop(section, origin);
        if (!b || !(b.img.currentSrc || b.img.src).includes(PICTURE)) return null;
        // On wide screens it lies over the whole hero: the hill goes on under the title.
        const block = b.img.closest("[data-hero-art]");
        if (ledge.phone) {
          if (block && canvas.parentElement !== block) block.append(canvas);
        } else if (block && block.nextElementSibling !== canvas) block.after(canvas);
        load(ledge.phone);
        return placeDoor({ width: ledge.width, height: ledge.phone ? b.rect.height : ledge.height, pic: b.rect, phone: ledge.phone, size: params.size, ink: ledge.ink, rows: ledge.phone ? [] : textRows(section, origin) });
      },
      paint: (s, dpr) => fit(s, dpr),
      still: (s) => compose(s),
      frame: (now) => {
        const s = api.scene();
        if (!s || !hill || hill.lost) return false;
        if (!hill.ready) {
          api.wakeIn(60);
          return false;
        }
        const dt = clamp((now - last) / 1000, 0, 0.05);
        last = now;
        const p = api.pointer();
        const move = tilt.step(dt, clock, p && !s.phone ? { x: ((p.x - s.x) / s.width) * 1.6, y: -((p.y - s.y) / s.height) * 1.4 } : null);
        if (hand && !hand.held && (handLeft -= dt) <= 0) hand = null;
        const was = sheet.moving || hand !== null;
        stepSheet(sheet, dt, hand && inField(hand, s));
        if (hand) hand.vx *= Math.exp(-dt * 12);
        const busy = alive(s, dt) || tilt.moving;
        const frozen = devQuery()?.get("a");
        if (frozen) door.a = clamp(Number(frozen), 0, WIDE);
        draw(s, move, was);
        if (!busy && windAt) api.wakeIn(Math.max(50, windAt - now));
        return busy;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.x - s.r * RING, top: s.y - s.r * RING, width: 2 * s.r * RING, height: 2 * s.r * RING };
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x - 1.55 * s.r, y: s.y + 0.5 * s.r };
      },
      cursor: (x, y) => (onKnob(x, y) ? "grab" : near(x, y, 1) ? "pointer" : onGrass(x, y) ? "grab" : null),
      onPointer: (p) => {
        const over = near(p.x, p.y, 1);
        if (over && !hover) {
          rattle = Math.max(rattle, 0.6);
          flare = Math.max(flare, 0.3);
        }
        const left = hover && !over;
        hover = over;
        if (holds) return true;
        if (!over && onGrass(p.x, p.y)) stroke(p, false);
        else if (!over && !left) return false;
        return true;
      },
      onPress: (x, y) => {
        if (onKnob(x, y)) {
          holds = "knob";
          played = true;
          press(door);
          rattle = 0.8;
          grabbed = { x, y, a: door.a, moved: false };
          return true;
        }
        if (near(x, y, 1) || !onGrass(x, y)) return false;
        holds = "grass";
        hand = { x, y, vx: 0, deep: 1, held: true };
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        if (!s) return;
        if (holds === "grass") {
          played = true;
          return stroke(p, true);
        }
        const [dx, dy] = [(p.x - grabbed.x) / s.r, (p.y - grabbed.y) / s.r];
        if (!grabbed.moved && Math.hypot(dx, dy) * s.r < 4) return;
        grabbed.moved = true;
        pull(door, angleFor(grabbed.a, dx, dy));
      },
      onRelease: (p) => {
        const s = api.scene();
        if (holds === "knob") letGo(door);
        else if (s && p && Math.abs(p.vx) > 700) gust(wind, s.width, s.height, clamp(Math.abs(p.vx) / 2600, 0.35, 0.95), (p.vx > 0 ? 1 : -1) * 6 * s.r);
        holds = null;
        if (hand) hand.held = false;
        handLeft = 0;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        if (near(x, y, 1)) {
          rattle = 1;
          const opens = door.a < BALANCE;
          tap(door);
          if (opens) go(s, x, y, "door");
          return true;
        }
        if (!onGrass(x, y)) return false;
        go(s, x, y, "grass");
        return true;
      },
      force: {
        open: () => tap(door),
        gust: () => {
          const s = api.scene();
          if (s) wave(s, 1, 5.2);
        },
        bloom: () => {
          const s = api.scene();
          goes = 2;
          if (s) go(s, s.x, s.y, "door");
        },
      },
      dispose: () => {
        disposed = true;
        hill?.dispose();
        picture.remove();
      },
    };
  });
}
