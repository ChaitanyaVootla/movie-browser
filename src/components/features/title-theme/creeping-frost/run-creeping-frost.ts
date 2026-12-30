/** Mounts the ice on the title: measures the page, reads the logo's letters, grows what is baked, feeds input and time to the acts and draws what changed. */
import { backdropPoint, createRng, fadeIn, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, readAlpha, relRect, runProp, sizeGlCanvas, type Point, type Rect } from "../kit";
import { piecemeal } from "../beast-case/piecemeal";
import { catchUp, newNap, sleptFor } from "../live-cables/nap";
import { emptyBox, include, isEmpty } from "./cold";
import { bladeSheet } from "./blades";
import { growCrust, type Crust } from "./crust";
import { growFerns } from "./ferns";
import { createFrostGl, type Lay } from "./gl";
import { birthOf, fernRoots, spanFor } from "./ground";
import { clearance, FIGURE, roomFor, type Room } from "./layout";
import { PLATE } from "./debris";
import { RIDGE } from "./segments";
import { smoothstep } from "../kit/geometry";
import { FINE, outlineOf, PAD, splitRow, type Outline } from "./letters";
import type { FrostParams } from "./params";
import { toLetters } from "./crystals";
import { createStory, type Story } from "./story";
import { createWinter, type Winter } from "./winter";

/** Slow growth is drawn at this pace (ms between frames). */
const SLOW_MS = 26;
const CREEP_MS = 42;
/** Which of all possible crusts this title wears. */
const CAST = 11;

export interface FrostOptions {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  params: FrostParams;
}

export function runCreepingFrost({ layer, canvas, params }: FrostOptions): () => void {
  return runProp<Room>(layer, (api) => {
    const seed = randomSeed();
    const rng = createRng(seed);
    const speckle = createRng(CAST);
    const noise = Uint8Array.from({ length: 128 * 128 * 4 }, () => Math.floor(speckle() * 256));
    let winter: Winter | null = null;
    let story: Story | null = null;
    const nap = newNap();
    let held: Point | null = null;
    /** Cracks closing: share a frame, and how far it is. */
    let healing = 0;
    /** Whether anything loose was drawn last time: it has to be wiped once more. */
    let moved = false;
    let healed = 0;
    let cracked = emptyBox();
    let logo: HTMLImageElement | null = null;
    let logoSrc = "";
    let disposed = false;
    let stopWork = () => {};
    let later = 0;
    let builtFor = "";
    let shown = false;
    let px = 1;
    const gl = createFrostGl(canvas, () => bladeSheet(createRng(7)), noise, () => build());

    function read(section: HTMLElement): void {
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLImageElement) || el.naturalWidth < 8) return;
      const src = el.currentSrc || el.src;
      if (src === logoSrc) return;
      logoSrc = src;
      void loadReadableCopy(el, "creeping-frost").then((copy) => {
        if (disposed || !copy || logoSrc !== src) return;
        logo = copy;
        build();
      });
    }

    /** Letters, ferns and crystals for the room as it is now, a few milliseconds at a time. */
    function build(): void {
      const room = api.scene();
      if (!room || !logo || !gl.ready || disposed) return;
      const key = JSON.stringify([room, px]);
      if (key === builtFor) return;
      builtFor = key;
      stopWork();
      window.clearTimeout(later);
      const image = logo;
      stopWork = piecemeal(prepare(room, image), (r) => {
        if (disposed) return;
        const { ink, stage } = room;
        gl.resize(stage.width, stage.height, px);
        gl.letters(image, r.outline.distance, r.outline.w, r.outline.h, [ink.left - PAD, ink.top - PAD, r.outline.w / FINE, r.outline.h / FINE]);
        gl.crust(r.crust);
        winter = r.winter;
        story = createStory(r.outline, room, r.winter, params, rng);
        [nap.t, nap.since, healing, healed, cracked] = [0, null, 0, 0, emptyBox()];
        if (api.reducedMotion) winter.settle(0.95);
        else {
          later = window.setTimeout(() => {
            gl.warm();
            later = window.setTimeout(() => growPane(room, r.outline, key), 1600);
          }, 1100);
        }
        if (!shown) {
          shown = true;
          fadeIn(canvas);
        }
        render(room);
        api.wake();
      }, 5);
    }
    function* prepare(room: Room, image: HTMLImageElement): Generator<void, { outline: Outline; crust: Crust; winter: Winter }, void> {
      const { ink } = room;
      const [w, h] = [Math.ceil((ink.width + PAD * 2) * FINE), Math.ceil((ink.height + PAD * 2) * FINE)];
      const [iw, ih] = [Math.round(ink.width * FINE), Math.round(ink.height * FINE)];
      const inner = readAlpha(image, iw, ih);
      const alpha = new Uint8ClampedArray(w * h);
      if (inner) for (let y = 0; y < ih; y++) alpha.set(inner.subarray(y * iw, (y + 1) * iw), (y + PAD * FINE) * w + PAD * FINE);
      yield;
      const outline = yield* outlineOf(alpha, w, h, splitRow(alpha, w, h) / FINE - PAD);
      yield;
      // Always the same lumps: they were chosen so that every letter stays legible.
      const crust = yield* growCrust(outline, room, params.cold, createRng(CAST));
      yield;
      return { outline, crust, winter: createWinter(outline, room, crust, rng) };
    }

    /** The frost of the third blow, long after the page has settled and a little at a time. */
    function growPane(room: Room, outline: Outline, key: string): void {
      if (disposed || key !== builtFor) return;
      const span = spanFor(room);
      const roots = fernRoots(outline, room, rng);
      const clear = (x: number, y: number) => Math.min(under(room, x, y), room.floor + 70 * room.k - y, clearance(room, x, y) - ragged(x, y) * room.k, toLetters(outline, room, x, y) - 1.4);
      stopWork = piecemeal(growFerns({ width: room.stage.width, height: room.stage.height, k: room.k, clear }, roots, rng, span), ({ ridges }) => {
        if (disposed || key !== builtFor || !winter) return;
        gl.ferns(ridges, span);
        // It thins out towards what it must not cover, so that no edge shows.
        winter.cold.plant(birthOf(ridges, span, winter.cold.w, winter.cold.h), roots, (x, y) => smoothstep(0, 1, Math.min(clearance(room, x, y) / (52 * room.k), (room.stage.width - x) / (80 * room.k), (room.floor + 70 * room.k - y) / (90 * room.k))));
        story?.pane(span);
      }, 3);
    }

    /** Under the title the dark stays free, for the icicles. */
    const under = ({ ink }: Room, x: number, y: number) => (y > ink.top + ink.height * 0.86 && x > ink.left + ink.width * 0.08 && x < ink.left + ink.width * 0.93 ? -1 : 9);

    /** Ferns stop at uneven distances from the words and the man, not along a line. */
    const ragged = (x: number, y: number) => 13 + 7 * Math.sin(x * 0.047 + y * 0.02) + 6 * Math.sin(y * 0.071 - x * 0.013 + 2) + 3 * Math.sin((x + y) * 0.19);

    const layOf = (room: Room): Lay => ({
      inkLeft: room.ink.left,
      inkTop: room.ink.top,
      inkWidth: room.ink.width,
      inkHeight: room.ink.height,
      k: room.k,
      ring: story?.ring ?? [0, 0, 0, 0],
      hand: story?.hand ?? [0, 0, 1, 0],
    });

    /** Cuts, cracks and closes what the story asked for. Returns true while cracks close. */
    function mark(room: Room, w: Winter, s: Story): boolean {
      const { marks } = s;
      if (marks.snap) gl.snap(layOf(room), marks.snap);
      marks.snap = null;
      if (marks.healCuts) gl.heal(0, 1);
      marks.healCuts = false;
      if (marks.healCracks) [healing, healed] = [Math.max(healing, marks.healCracks), healing ? healed : 0];
      marks.healCracks = 0;
      if (healing) {
        gl.heal(healing, 0);
        healed += healing;
        if (!isEmpty(cracked)) w.touch(cracked.x0, cracked.y0, cracked.x1, cracked.y1);
        if (healed >= 1.05) [healing, healed, cracked] = [0, 0, emptyBox()];
      }
      const { cracks } = marks;
      if (cracks.count) {
        gl.cracks(cracks, 1);
        for (let i = 0; i < cracks.count; i++) {
          const [x0, y0, x1, y1] = cracks.data.subarray(i * RIDGE, i * RIDGE + 4);
          include(cracked, Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
        }
        cracks.clear();
        healed = 0;
      }
      if (marks.cut.length) gl.cut(Float32Array.from(marks.cut), marks.cut.length / PLATE);
      marks.cut.length = 0;
      return healing > 0;
    }

    function render(room: Room, moving = false): boolean {
      if (!winter || !story || !gl.ready) return false;
      const closing = mark(room, winter, story);
      const { cold, frostBox, layBox } = winter;
      if (!isEmpty(cold.dirty)) {
        gl.cold(cold.data, cold.w, cold.h, cold.dirty);
        include(layBox, cold.dirty.x0, cold.dirty.y0, cold.dirty.x1, cold.dirty.y1);
      }
      if (!isEmpty(frostBox)) gl.crystals(winter.fronds, winter.frondCount, frostBox);
      if (!isEmpty(layBox)) gl.lay(layOf(room), layBox);
      const { debris } = story;
      const same = isEmpty(frostBox) && isEmpty(layBox) && !moving && !moved && !debris.beads.length;
      moved = moving || debris.beads.length > 0;
      winter.drawn();
      if (same) return closing;
      debris.write(nap.t);
      gl.show({ plates: debris.plates, corners: debris.corners(), bits: debris.bits, bitCount: debris.bitCount(), fronds: debris.fronds, frondCount: debris.frondCount(), time: nap.t % 600 });
      return closing;
    }
    const icyAt = (x: number, y: number) => {
      const room = api.scene();
      if (!room || !winter) return false;
      const { ink } = room;
      return (x > ink.left - 16 && x < ink.left + ink.width + 16 && y > ink.top - 26 * room.k && y < ink.top + ink.height + 14) || winter.cold.age(x, y) > 0;
    };

    return {
      id: "creeping-frost",
      place: (l, section, origin) => {
        read(section);
        if (!l.ink || !(heroLogoElement(section) instanceof HTMLImageElement)) return null;
        const b = measureBackdrop(section, origin);
        const words: Rect[] = [];
        for (const el of Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar'], a, button, [data-title-cta], h1, .hero-block-end p, .hero-block-end span"))) {
          if (layer.contains(el) || el.closest("[aria-hidden='true']")) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 4 && r.height > 4) words.push(round(relRect(r, origin)));
        }
        return roomFor({ ink: round(l.ink), width: l.width, height: l.height, words, figure: b && FIGURE.map(([u, v]) => { const p = backdropPoint(b, u, v); return { x: Math.round(p.x), y: Math.round(p.y) }; }), phone: l.phone });
      },
      paint: (room, dpr) => {
        px = sizeGlCanvas(canvas, room.stage.width, room.stage.height, Math.max(1.5, dpr), 1_300_000);
        build();
      },
      still: (room) => void render(room),
      frame: (now, dt) => {
        const room = api.scene();
        if (!room || !story || !gl.ready) return false;
        const slept = sleptFor(nap, now);
        const step = Math.min(Math.max(slept, dt), 0.05);
        nap.t += Math.max(slept, step);
        nap.since = null;
        if (!held && !api.pointer()) story.point(null);
        const pace = story.step(nap.t, step);
        const closing = render(room, story.loose());
        if (pace === "busy") return true;
        nap.since = now;
        api.wakeIn(pace === "slow" ? SLOW_MS : pace === "creep" || closing ? CREEP_MS : Math.max(60, (story.next() - nap.t) * 1000));
        return false;
      },
      box: () => {
        const room = api.scene();
        return room && { left: room.ink.left, top: room.ink.top - 60 * room.k, width: room.ink.width, height: room.ink.height + 60 * room.k };
      },
      cursor: (x, y) => (icyAt(x, y) ? "pointer" : null),
      onPointer: (p) => {
        catchUp(nap, performance.now());
        return !held && (story?.point({ x: p.x, y: p.y }) ?? false);
      },
      onPress: (x, y) => {
        if (!story || !icyAt(x, y)) return false;
        held = { x, y };
        return true;
      },
      onDrag: (p) => {
        if (!held || !story) return;
        catchUp(nap, performance.now());
        const d = Math.hypot(p.x - held.x, p.y - held.y);
        if (d < 3) return;
        story.scrape(held, { x: p.x, y: p.y }, d / Math.max(60, Math.hypot(p.vx, p.vy)));
        held = { x: p.x, y: p.y };
      },
      onRelease: () => {
        held = null;
      },
      onClick: (x, y) => {
        if (!story || !gl.ready) return false;
        catchUp(nap, performance.now());
        const hit = story.blow({ x, y });
        if (hit) api.wake();
        return hit;
      },
      clickAt: () => {
        const room = api.scene();
        return room && { x: room.ink.left + room.ink.width * 0.66, y: room.ink.top + room.ink.height * 0.3 };
      },
      force: Object.fromEntries((["spurt", "tick", "needle", "breath", "release"] as const).map((kind) => [kind, () => void (story?.alone(kind), api.wake())])),
      dispose: () => {
        disposed = true;
        stopWork();
        window.clearTimeout(later);
        gl.dispose();
      },
    };
  });
}
const round = (r: Rect): Rect => ({ left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });
