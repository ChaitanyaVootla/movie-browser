/** Runs the prop: measures the hero, puts the canvases in place, hands the visitor's hand to the story and draws it. */
import { createPictureCanvas, createRng, devQuery, heroLogoElement, loadReadableCopy, randomSeed, relRect, runProp, sizeGlCanvas, titleColumnBox, toPicture, viewPicture, type Point, type Rect } from "../kit";
import { createComposer } from "./compose";
import { PICTURE, SIZE, SLUG_NAME } from "./figure";
import { layOut, type Scene } from "./layout";
import { createLetterPainter } from "./letters-paint";
import type { TwinKatanasParams } from "./params";
import { createAirStage, type AirStage } from "./stage-air";
import { createPictureStage, himMask, type PictureStage } from "./stage-picture";
import { dragCut, hover, invite, newWorld, step, tap, volley, type World } from "./world";
import { hanging } from "./shots";
import { toScreen } from "./space";

interface Parts {
  layer: HTMLElement;
  air: HTMLCanvasElement;
  letters: HTMLCanvasElement;
  params: TwinKatanasParams;
}

/** The quiet between two invitations (ms): shorter until the visitor has played. */
const GAP = { new: [4600, 7200], played: [11_000, 16_000] } as const;
const MASK = { w: 640, h: 360 };

export function runTwinKatanas({ layer, air, letters, params }: Parts): () => void {
  const auto = devQuery()?.get("first") !== "off" && params.first > 0;
  const asked = Number(devQuery()?.get("seed"));
  const seed = Number.isFinite(asked) && asked > 0 ? asked : randomSeed();
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(seed ^ 0x5bd1);
    const canvas = createPictureCanvas();
    const painter = createLetterPainter(letters);
    const compose = createComposer();
    let picture: PictureStage | null = null;
    let sky: AirStage | null = null;
    let world: World | null = null;
    let him: Uint8ClampedArray | null = null;
    let tops: Float32Array | null = null;
    let logo: { el: HTMLImageElement; box: Rect } | null = null;
    let wanted = "";
    let logoSrc = "";
    let failed = false;
    let disposed = false;
    let ratio = 1;
    let shown = false;
    let firstAt = Infinity;
    let touched = false;
    let played = false;
    let inviteAt = Infinity;
    let damaged = false;
    /** The hand on its way: the last point of the drag, its smoothed direction, and what it has cut already. */
    let drag: { from: Point; last: Point; dir: Point; letter: boolean; cut: number } | null = null;

    const isHim = (x: number, y: number): boolean => {
      const s = api.scene();
      if (!s || !him) return false;
      const p = toPicture(s.view, x, y);
      const [i, j] = [Math.floor((p.x / SIZE.width) * MASK.w), Math.floor((p.y / SIZE.height) * MASK.h)];
      return i >= 0 && j >= 0 && i < MASK.w && j < MASK.h && him[(j * MASK.w + i) * 4] > 128;
    };
    const topAt = (x: number): number => {
      const s = api.scene();
      if (!s || !tops) return Infinity;
      const k = tops.length / s.ink.width;
      const i = Math.round((x - s.ink.left) * k);
      return i >= 0 && i < tops.length && Number.isFinite(tops[i]) ? s.ink.top + tops[i] / k : Infinity;
    };

    function giveUp(): void {
      // No WebGL2 or no readable copy: the photograph and the title stay as they are.
      failed = true;
      canvas.remove();
      air.style.visibility = "hidden";
      painter.dispose();
    }

    function load(img: HTMLImageElement): void {
      const src = img.currentSrc || img.src;
      if (wanted === src) return;
      wanted = src;
      void loadReadableCopy(img, SLUG_NAME).then((copy) => {
        if (disposed || failed || picture) return;
        him = himMask(MASK.w, MASK.h);
        if (!copy || !him) return giveUp();
        const mask = new ImageData(new Uint8ClampedArray(him), MASK.w, MASK.h);
        picture = createPictureStage(canvas.el, copy, mask, giveUp);
        sky = createAirStage(air, copy, mask, giveUp);
        if (!picture || !sky) return giveUp();
        loadLogo();
        waitForShaders();
      });
    }
    function loadLogo(): void {
      if (!logo || !sky) return;
      const src = logo.el.currentSrc || logo.el.src;
      if (src === logoSrc) return;
      logoSrc = src;
      void loadReadableCopy(logo.el, SLUG_NAME).then((copy) => {
        if (copy && !disposed) sky?.setLogo(copy);
      });
    }
    function waitForShaders(): void {
      if (disposed || failed) return;
      if (!picture?.ready || !sky?.ready) {
        window.setTimeout(waitForShaders, 60);
        return;
      }
      const s = api.scene();
      if (!s) return;
      world = newWorld(seed, s, topAt, isHim);
      volley(world, api.reducedMotion);
      canvas.show(260);
      shown = true;
      firstAt = world.real + 1.3 + params.first;
      if (api.reducedMotion) composed();
      else api.wake();
    }

    function draw(s: Scene, dt: number): void {
      if (!world || !picture || !sky) return;
      picture.draw(compose.picture(world), s.view);
      sky.draw(compose.air(world, dt), ratio);
      if (world.damage.length || damaged) painter.draw(world.damage);
      damaged = world.damage.length > 0;
    }

    /** Reduced motion: one moment of it, held. */
    function composed(): void {
      const s = api.scene();
      if (!s || !world) return;
      if (!world.cuts) {
        const p = toScreen(s.cam, s.slots[0].hang);
        // A flat stroke: this blade stays where it is, so it must not lie over the title.
        dragCut(world, { x: p.x + 60, y: p.y + 13 }, { x: p.x - 60, y: p.y - 13 }, { x: -0.977, y: -0.212 }, false);
        for (let i = 0; i < 14; i++) step(world, 1 / 60);
      }
      draw(s, 0);
    }

    const nearBullet = (x: number, y: number): boolean => {
      const s = api.scene();
      return !!s && !!world?.shots.some((b) => {
        const p = toScreen(s.cam, b.hang);
        return hanging(b) && Math.hypot(p.x - x, p.y - y) < s.size * p.s * 0.6 + 26;
      });
    };
    const overText = (x: number, y: number): boolean => {
      const s = api.scene();
      return !!s && y > s.ink.top + s.ink.height * 1.25 && x < s.ink.left + s.ink.width * 1.3;
    };

    return {
      id: "twin-katanas",
      place: (ledge, section, origin) => {
        const p = viewPicture(section, origin, PICTURE, SIZE);
        const el = heroLogoElement(section);
        if (!p || !el || !(el instanceof HTMLImageElement) || failed) return null;
        tops = ledge.tops;
        logo = { el, box: relRect(el.getBoundingClientRect(), origin) };
        const scene = layOut(ledge, p.view, titleColumnBox(section, layer, origin, ledge.width), params.size);
        if (!scene) return null;
        canvas.follow(p.img);
        load(p.img);
        loadLogo();
        return scene;
      },
      paint: (s, dpr) => {
        ratio = sizeGlCanvas(air, s.w, s.h, dpr, 2_000_000);
        canvas.resize(s.view, SIZE, dpr, 1_300_000);
        if (logo) painter.place(logo.el, logo.box, s.ink, dpr);
        if (!world) return;
        // Measured again: the same story in the new room.
        const old = world;
        world = newWorld(Math.floor(rng() * 1e9), s, topAt, isHim);
        world.cuts = old.cuts;
        world.wounds = old.wounds;
        volley(world, true);
        damaged = true;
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !world || !shown) return false;
        if (auto && !touched && world.real > firstAt) {
          touched = true;
          const first = world.shots.filter(hanging).map((b) => toScreen(s.cam, b.hang)).filter((p) => p.s > 0.55 && p.s < 1.6)[0];
          if (first) tap(world, first.x, first.y);
        }
        if (now >= inviteAt) {
          inviteAt = Infinity;
          invite(world);
        }
        if (world.mark?.held && !api.pointer()) world.mark.held = false;
        const busy = step(world, dt);
        draw(s, dt);
        if (busy || drag) {
          inviteAt = Infinity;
          return true;
        }
        if (auto && !touched) {
          api.wakeIn(Math.max(30, (firstAt - world.real) * 1000));
          world.real = firstAt + 0.001;
          return false;
        }
        const [least, most] = played ? GAP.played : GAP.new;
        if (inviteAt === Infinity) inviteAt = now + least + rng() * (most - least);
        api.wakeIn(inviteAt - now + 20);
        return false;
      },
      still: () => {
        if (shown) composed();
      },
      box: () => {
        const s = api.scene();
        return s && { left: 0, top: 0, width: s.w, height: Math.min(s.h, s.ink.top + s.ink.height * 1.2) };
      },
      onPointer: (p) => {
        if (!world) return false;
        const before = world.mark;
        hover(world, p.x, p.y);
        const speed = Math.hypot(p.vx, p.vy);
        if (speed >= 20) world.flow = Math.max(world.flow, Math.min(1, speed / 900));
        return speed >= 20 || world.mark !== before;
      },
      cursor: (x, y) => (nearBullet(x, y) || !overText(x, y) ? "crosshair" : null),
      onPress: (x, y) => {
        if (!world || overText(x, y)) return false;
        drag = { from: { x, y }, last: { x, y }, dir: { x: 0, y: 0 }, letter: false, cut: 0 };
        return true;
      },
      onDrag: (p) => {
        if (!world || !drag) return;
        const d = { x: p.x - drag.last.x, y: p.y - drag.last.y };
        const l = Math.hypot(d.x, d.y);
        if (l < 7) return;
        const k = Math.min(1, l / 40);
        const x = drag.dir.x * (1 - k) + (d.x / l) * k;
        const y = drag.dir.y * (1 - k) + (d.y / l) * k;
        const n = Math.hypot(x, y) || 1;
        drag.dir = { x: x / n, y: y / n };
        const hit = dragCut(world, drag.last, p, drag.dir, !drag.letter);
        if (hit) {
          touched = played = true;
          drag.cut++;
          if (hit === "letter") drag.letter = true;
        }
        drag.last = { x: p.x, y: p.y };
      },
      onRelease: () => {
        // A stroke through empty air still gets an answer.
        if (world && drag && !drag.cut && Math.hypot(drag.last.x - drag.from.x, drag.last.y - drag.from.y) > 40) {
          touched = played = true;
          tap(world, (drag.last.x + drag.from.x) / 2, (drag.last.y + drag.from.y) / 2);
        }
        drag = null;
      },
      onClick: (x, y) => {
        if (!world) return false;
        touched = played = true;
        tap(world, x, y);
        return true;
      },
      onScroll: () => {
        if (world && !touched) touched = window.scrollY > 120;
        return false;
      },
      clickAt: () => {
        const s = api.scene();
        if (!s || !world) return null;
        const b = world.shots.filter(hanging).map((o) => toScreen(s.cam, o.hang)).find((p) => p.s > 0.55 && p.s < 1.6);
        return b ?? { x: s.ink.left + s.ink.width / 2, y: s.ink.top - s.size };
      },
      force: {
        invite: () => {
          if (world) invite(world);
          api.wake();
        },
        cut: () => {
          const s = api.scene();
          if (s && world) tap(world, s.ink.left + s.ink.width / 2, s.ink.top - s.size);
          api.wake();
        },
        miss: () => {
          for (const b of world?.shots ?? []) if (b.letter >= 0) b.u = 1.5;
          api.wake();
        },
      },
      dispose: () => {
        disposed = true;
        painter.dispose();
        picture?.dispose();
        sky?.dispose();
        canvas.remove();
      },
    };
  });
}
