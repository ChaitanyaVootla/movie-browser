/** Runs the last shot: puts the canvas into the backdrop, keeps the clock, the fires and the dust, and lights the hero. */
import { createRng, devQuery, heroLogoElement, loadReadableCopy, runProp, styleWriter, type Point, type Rect } from "../kit";
import { BANDS, buildingAt, BUILDINGS, RIGHT } from "./buildings";
import { type Charge, charges, FILM_FPS, firedAt, scaleOf, topOf } from "./collapse";
import { dustFrom, MAX_PUFFS, puff, smokeFrom, stepPuffs, STRIDE, writePuffs, type Puff } from "./dust";
import { paintLetterLight } from "./letters";
import { PIC_H, PIC_W, PICTURE } from "./outline";
import type { LastShotParams } from "./params";
import { createPictureCanvas, createTilt, fromPicture, toPicture, viewPicture, type PictureView } from "../kit";
import { createStage, type Stage } from "./scene";
import { advance, blow, busy, gate, guest, newShow, since, slipping, stands, strike } from "./sequence";

interface Parts {
  layer: HTMLElement;
  fire: HTMLElement;
  dust: HTMLElement;
  letters: HTMLCanvasElement;
  params: LastShotParams;
}

interface Scene {
  view: PictureView;
  box: Rect;
  ink: Rect | null;
  phone: boolean;
  hero: [number, number];
}

const SIZE = { width: PIC_W, height: PIC_H };
const FRAME = 1 / FILM_FPS;
/** Between two frames of the fires at rest. */
const REST_MS = 200;
/** The small show of the trick, then (if nobody touched anything, this much later) a tower. */
const SAMPLE = 2;
const THEN = 6.5;
/** A tower's windows wake for a moment while nothing happens (s). A pointer that rests stops counting. */
const CALL = { every: 12, lasts: 1.4 };
const HOVER_LASTS = 8;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function runLastShot({ layer, fire, dust, letters, params }: Parts): () => void {
  const auto = devQuery()?.get("first") !== "off" && params.first > 0;
  return runProp<Scene>(layer, (api) => {
    const rng = createRng(550);
    const canvas = createPictureCanvas();
    const tilt = createTilt();
    const show = newShow();
    const puffs: Puff[] = [];
    const cloud = new Float32Array(MAX_PUFFS * STRIDE);
    const plan: Charge[][] = BUILDINGS.map((b) => charges(b, { x: 0, y: 0 }));
    const floors = BUILDINGS.map((b, i) => firedAt(b, plan[i]));
    const fired = BUILDINGS.map(() => 0);
    const write = { fire: styleWriter(fire, "opacity"), dust: styleWriter(dust, "opacity"), letters: styleWriter(letters, "opacity") };
    let stage: Stage | null = null;
    let wanted = "";
    let failed = false;
    let building = false;
    let disposed = false;
    let live = false;
    let clock = 8;
    let last = 0;
    let firstAt = Infinity;
    let touched = false;
    /** The pointer in picture px, null when it is off the hero. */
    let hand: Point | null = null;
    let near = 0;
    /** The building under the pointer, and when the pointer last moved. */
    let over = -1;
    let movedAt = 0;
    /** The building whose windows are awake: the one under the pointer, or a tower that calls. */
    let wired = -1;
    let wiredK = 0;
    let quietSince = 0;
    let somebody = false;
    let tap = { x: 0, y: 0, at: -9 };
    let lettersKey = "";
    let dprNow = 1;
    /** Time between two drawings of a fall, smoothed (s): a slow machine gets coarser dust. */
    let late = FRAME;
    let poll = 0;

    const flicker = (i: number) => 0.8 + 0.2 * Math.sin(clock * (2.1 + i * 0.37) + i * 1.9) + 0.13 * Math.sin(clock * (5.3 + i * 0.71) + i * 4.1);
    /** How much a band burns now, and how high its flames stand. */
    const bandNow = (i: number) => {
      const t = since(show, BANDS[i].of, clock);
      const wild = t < 0 ? 0.35 * (wired === BANDS[i].of ? wiredK : 0) : smooth(0, 0.35, t);
      return { burn: params.fire * flicker(i) * (1 + 0.5 * wild) * (t < 0 ? 1 : 1 - smooth(1.2, 2.6, t)), tall: 0.92 + 0.16 * flicker(i + 3) + 0.7 * wild };
    };

    function load(img: HTMLImageElement, phone: boolean): void {
      const src = img.currentSrc || img.src;
      if (wanted === src) return;
      wanted = src;
      void loadReadableCopy(img, "last-shot").then(async (copy) => {
        if (disposed || building) return;
        building = true;
        const made = copy && (await createStage(canvas.el, copy, phone, () => disposed));
        if (disposed) return made?.dispose();
        stage = made;
        if (!stage) {
          // Not readable, or no WebGL2: the untouched photograph is the fallback.
          failed = true;
          canvas.remove();
          return;
        }
        smoulder();
        if (api.reducedMotion) composed();
        else api.wake();
      });
    }

    const smokeAndStep = (dt: number) => {
      BANDS.forEach((b, i) => {
        if (since(show, b.of, clock) < 0) smokeFrom(rng, puffs, i, dt, 3.4);
      });
      stepPuffs(puffs, dt, clock);
      if (puffs.length > MAX_PUFFS) puffs.splice(0, puffs.length - MAX_PUFFS);
    };
    /** Smoke that has been rising for a while already. */
    const smoulder = () => {
      puffs.length = 0;
      fired.fill(0);
      for (let k = 0; k < 50; k++) smokeAndStep(FRAME * 2);
    };

    function simulate(dt: number): void {
      clock += dt;
      somebody = guest(show, clock - dt, clock);
      if (advance(show, clock)) smoulder();
      BUILDINGS.forEach((b, i) => {
        const t = since(show, i, clock);
        if (t < 0 || t > 8) return;
        const size = 0.34 + 0.66 * scaleOf(b);
        for (; fired[i] < plan[i].length && plan[i][fired[i]].at <= t; fired[i]++) {
          const c = plan[i][fired[i]];
          puffs.push(puff(rng, { kind: 2, z: 9, x: c.x, y: c.y, r: 74 * size, grow: 70 * size, life: 0.5, body: 1, drag: 0 }));
        }
        dustFrom(rng, puffs, b, t, dt, floors[i]);
      });
      smokeAndStep(dt);
    }

    /** The charges under the hand, blinking slowly where they sit. Added for one drawing only. */
    function armed(count: number): number {
      if (wired < 0 || wiredK < 0.05 || !stands(show, wired)) return count;
      const r = 15 * (scaleOf(BUILDINGS[wired]) * 0.8 + 0.2);
      plan[wired].forEach((c, i) => {
        if (count >= MAX_PUFFS) return;
        const on = 0.35 + 0.65 * smooth(0.2, 0.9, 0.5 + 0.5 * Math.sin(clock * 7 - Math.floor(i / 3) * 1.1));
        cloud.set([c.x, c.y, r * 1.6, r * 1.6, 0, 0, wiredK * on, 0, 1, 1, 0, 2, 0, 1, 1, 0], count * STRIDE);
        count++;
      });
      return count;
    }

    function draw(s: Scene, dt: number): void {
      if (!stage) return;
      const bands = BANDS.map((_, i) => bandNow(i));
      const at = { x: 0, y: 0 };
      let total = 1e-6;
      BANDS.forEach(({ line, heat }, i) => {
        const k = heat * bands[i].burn;
        total += k;
        at.x += k * (line[0] + line[2]) * 0.5;
        at.y += k * line[1];
      });
      at.x /= total;
      at.y /= total;
      const b = blow(show, clock);
      const [smoke, dust, flashes] = writePuffs(puffs, cloud, (x, y) => {
        let sum = b.light * (0.12 + 0.75 / (1 + ((x - b.x) ** 2 + (y - b.y) ** 2) / 60000));
        for (let i = 0; i < BANDS.length; i++) {
          const [x0, y0, x1] = BANDS[i].line;
          const dx = Math.max(0, x0 - x, x - x1);
          sum += (BANDS[i].heat * bands[i].burn) / (1 + (dx * dx + (y - y0) ** 2) / 7000);
        }
        return Math.min(1.6, sum * 0.6);
      });
      const w = b.light / (b.light + 0.03 * total + 1e-6);
      const k = b.shiver * b.shiver;
      const knock = smooth(0.7, 0, clock - tap.at);
      const lean = tilt.step(dt, clock, hand && { x: (hand.x - PIC_W * 0.42) / (PIC_W * 0.5), y: (hand.y - PIC_H * 0.45) / (PIC_H * 0.55) });
      stage.draw({
        time: clock % 600,
        since: BUILDINGS.map((_, i) => since(show, i, clock)),
        floors,
        bands,
        hand: [hand?.x ?? 0, hand?.y ?? 0, near],
        wired,
        wiredK: wired >= 0 && stands(show, wired) ? wiredK : 0,
        tilt: lean,
        puffs: cloud,
        steps: late > 0.06 ? 5 : 10,
        counts: [smoke, dust, armed(smoke + dust + flashes) - smoke - dust],
        light: [at.x + (b.x - at.x) * w, at.y + (b.y - at.y) * w, 0.055 * total + 1.15 * b.light],
        tap: [tap.x, tap.y, knock],
        blow: b,
        gate: gate(show, clock),
        guest: somebody,
        shake: [k * 7 * Math.sin(clock * 71), k * 6 * Math.sin(clock * 83 + 1), k * 0.006],
        crop: s.view.crop,
      });
      write.fire(Math.min(1, 0.05 * total * flicker(1) + 0.9 * b.light).toFixed(3));
      write.dust((0.85 * b.veil).toFixed(3));
      write.letters(Math.min(1, 0.11 * total * flicker(2) + 0.9 * b.light).toFixed(3));
      if (live) return;
      live = true;
      lightLetters(s, dprNow);
      canvas.show(api.reducedMotion ? 0 : 500);
      firstAt = clock + params.first;
    }

    /** The logo's lit edges. Only once the picture runs: reading pixels while shaders compile would wait for them. */
    function lightLetters(s: Scene, dpr: number): void {
      const logo = heroLogoElement(layer.closest("section") ?? document);
      const ink = s.ink;
      const key = ink ? [ink.left, ink.top, ink.width, dpr].map(Math.round).join() : "";
      if (!ink || !(logo instanceof HTMLImageElement) || key === lettersKey) return;
      lettersKey = key;
      void loadReadableCopy(logo, "last-shot").then((copy) => {
        if (!copy || disposed || lettersKey !== key) return;
        letters.style.transform = `translate(${ink.left}px,${ink.top}px)`;
        paintLetterLight(letters, copy, ink, dpr, s.phone ? "above" : "right");
      });
    }

    /** Reduced motion: one drawing once the shaders are there. */
    function composed(): void {
      const s = api.scene();
      if (disposed || !stage || stage.lost || !s) return;
      if (stage.ready()) draw(s, 0);
      else poll = window.setTimeout(composed, 80);
    }

    /** Sets off building `i`, the charges starting next to `from`. */
    function setOff(i: number, from: Point): boolean {
      if (!strike(show, i, clock)) return false;
      plan[i] = charges(BUILDINGS[i], from);
      floors[i] = firedAt(BUILDINGS[i], plan[i]);
      return true;
    }

    /** Nobody has touched it: a small building falls to show how, later the first tower. */
    function byItself(): void {
      if (!auto || touched || clock < firstAt) return;
      const s = api.scene();
      // On narrow screens the letters stand in front of the left tower.
      const covered = !!s && !s.phone && !!s.ink && s.ink.left + s.ink.width > fromPicture(s.view, 740, 0).x;
      const next = stands(show, SAMPLE) ? SAMPLE : covered ? 1 : 0;
      setOff(next, { x: 0, y: 0 });
      firstAt = next === SAMPLE ? clock + THEN : Infinity;
    }

    /** Which building's windows should be awake now. Left alone, one of the towers calls every now and then. */
    function calling(): number {
      if (over >= 0 && clock - movedAt < HOVER_LASTS) return over;
      if (busy(show, clock) || over >= 0) quietSince = clock;
      const quiet = clock - quietSince;
      return auto && quiet > CALL.every && quiet % CALL.every < CALL.lasts ? Math.floor(quiet / CALL.every) % 2 : -1;
    }

    const under = (s: Scene, x: number, y: number) => {
      const p = toPicture(s.view, x, y);
      if (p.x < 110 || p.x > 2450 || p.y < 0 || p.y > 1200) return { p, glass: false, building: -1 };
      // A finger needs more room than a mouse.
      return { p, glass: true, building: slipping(show) ? -1 : buildingAt(p.x, p.y, (s.phone ? 26 : 14) / s.view.scale, (i) => stands(show, i)) };
    };

    return {
      id: "last-shot",
      maxDpr: 2,
      place: (ledge, section, origin) => {
        const found = viewPicture(section, origin, PICTURE, SIZE);
        if (!found) return null;
        const { img, view } = found;
        load(img, ledge.phone);
        if (!failed) canvas.follow(img);
        const top = topOf(RIGHT);
        const corner = fromPicture(view, 559, top);
        return { view, box: { left: corner.x, top: corner.y, width: 796 * view.scale, height: (930 - top) * view.scale }, ink: ledge.ink, phone: ledge.phone, hero: [ledge.width, ledge.height] };
      },
      paint: (s, dpr) => {
        canvas.resize(s.view, SIZE, dpr, 1280 * 720);
        layer.style.setProperty("--edge", `${Math.round(fromPicture(s.view, 0, 0).x)}px`);
        last = 0;
        dprNow = dpr;
        if (live) lightLetters(s, dpr);
      },
      frame: (now) => {
        const s = api.scene();
        if (!s || !stage || stage.lost) return false;
        if (!stage.ready()) {
          api.wakeIn(60);
          return false;
        }
        const gap = last ? (now - last) / 1000 : FRAME;
        if (last && gap < FRAME * 0.9) return true;
        last = now;
        // A long sleep (off screen, hidden tab) does not fast-forward the show.
        const dt = Math.min(gap, 0.1);
        if (busy(show, clock)) late += (dt - late) * 0.12;
        simulate(dt);
        if (live) byItself();
        const ease = 1 - Math.exp(-dt * 9);
        const call = calling();
        if (call >= 0 && call !== wired) {
          wired = call;
          wiredK *= 0.3;
        }
        near += ((call >= 0 && call === over && call < 2 ? 1 : 0) - near) * ease;
        wiredK += ((call >= 0 ? 1 : 0) - wiredK) * ease;
        draw(s, dt);
        if (busy(show, clock) || tilt.moving || wiredK > 0.05 || clock - tap.at < 0.8) return true;
        api.wakeIn(REST_MS);
        return false;
      },
      still: () => composed(),
      box: () => api.scene()?.box ?? null,
      clickAt: () => {
        const s = api.scene();
        return s && fromPicture(s.view, 740, 660);
      },
      cursor: (x, y) => {
        const s = api.scene();
        return s && live && under(s, x, y).building >= 0 ? "pointer" : null;
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !live) return false;
        if (p.x < 0 || p.y < 0 || p.x > s.hero[0] || p.y > s.hero[1]) {
          const left = hand !== null;
          hand = null;
          over = -1;
          return left;
        }
        const u = under(s, p.x, p.y);
        hand = u.p;
        over = u.building;
        movedAt = clock;
        if (over >= 0) touched = true;
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !live) return false;
        const u = under(s, x, y);
        if (!u.glass) return false;
        touched = true;
        over = -1;
        if (!setOff(u.building, u.p)) tap = { x: u.p.x, y: u.p.y, at: clock };
        return true;
      },
      onScroll: (_, y) => {
        if (y > 40) touched = true;
        return false;
      },
      force: {
        slip: () => {
          show.slip = clock;
          show.reset = false;
          api.wake();
        },
      },
      dispose: () => {
        disposed = true;
        window.clearTimeout(poll);
        stage?.dispose();
        canvas.remove();
      },
    };
  });
}
