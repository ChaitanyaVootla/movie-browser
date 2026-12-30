/** Brings the works to life on the page: measuring, letters, drawing only what moved, hand and clicks. */
import { backdropPoint, fadeIn, heroLogoElement, lerp, loadReadableCopy, measureBackdrop, relRect, runProp, sizeGlCanvas, smoothstep, stepSpring, unionRect, whenLinked, type Rect, type Spring } from "../kit";
import { placeWorks, PLANS, R, ROOM, type Scene } from "./layout";
import { cutLetters, nudge, softShape } from "./letters";
import { Mesh } from "./mesh";
import { Movement, type Moved } from "./movement";
import { buildParts, PART, PART_COUNT, Z } from "./parts";
import { piecemeal } from "./piecemeal";
import { APART, apartDraw, apartTurn, Pose } from "./pose";
import { FRAG, SHADOW_FRAG, SHADOW_VERT, VERT } from "./shaders";
import { createStage, type Shot, type Stage } from "./stage";
import { TAU, TEETH, type Wheel } from "./train";
import { REST_PITCH, REST_YAW, restView, toScreen, toWorks, turned, type View } from "./view";

/** Where the man's sleeve and his hair begin in the picture (share of its width). */
const SLEEVE_AT = 0.465;
const HAIR_AT = 0.6;
/** What a hand can take, topmost first: height, reach, and the parts that light up under the pointer. */
const HOLDS: readonly { what: Wheel | "wind"; at: "escape" | "third" | "centre" | "barrel" | "hour" | "far"; z: number; r: number; parts: readonly number[] }[] = [
  { what: "escape", at: "escape", z: Z.escape[1], r: R.escape + 4, parts: [PART.escape] },
  { what: "third", at: "third", z: Z.third[1], r: R.third + 5, parts: [PART.third, PART.shortHand] },
  { what: "centre", at: "centre", z: Z.centre[1], r: R.centre + 5, parts: [PART.centre] },
  { what: "wind", at: "barrel", z: Z.drum, r: R.barrel + 5, parts: [PART.barrel, PART.ratchet, PART.click] },
  { what: "hour", at: "hour", z: Z.hour[1], r: R.hour + 5, parts: [PART.hour, PART.longHand] },
  { what: "far", at: "far", z: Z.far[1], r: R.far + 5, parts: [PART.far] },
];

/** Which wheels blur when the escape wheel goes on by `step` radians between two pictures. */
export function smearOf(step: number): { part: number; by: number }[] {
  return ([[PART.escape, TEETH.escape, 1], [PART.third, TEETH.third, TEETH.third / TEETH.leaf]] as const).flatMap(([part, teeth, per]) => {
    const pitch = TAU / teeth;
    const by = smoothstep(0.22, 0.6, step / per / pitch) * pitch * 0.25;
    return by > 0 ? [{ part, by }] : [];
  });
}

export function runBrassWorks(layer: HTMLElement, canvas: HTMLCanvasElement, letterClass: string): () => void {
  return runProp<Scene>(layer, (api) => {
    let gl: { context: WebGL2RenderingContext; main: WebGLProgram; shadow: WebGLProgram } | null = null;
    let stage: Stage | null = null;
    let builtFor = "";
    let stopBuilding = () => {};
    let pose = new Pose(PLANS.wide);
    let dpr = 1;
    let letters: HTMLCanvasElement[] = [];
    let soft: ReturnType<typeof softShape> | null = null;
    let boxes: Rect[] = [];
    let lettersFor = "";
    let logo: { el: HTMLElement; before: string } | null = null;
    let gone = false;

    let clicks = 0;
    let beats = 0;
    let apartFrom: number | null = null;
    let kick: Spring = { x: 0, v: 0 };
    let hold: { what: Wheel | "wind"; index: number; last: number } | null = null;
    let over = -1;
    const glow = new Float32Array(PART_COUNT);
    let flash = 0;
    let stale = true;
    let lastE = 0;
    /** The last whole picture, and the part of it the balance sweeps: between ticks only that is drawn again. */
    let last: Shot | null = null;
    let swept: Rect | null = null;

    const mv = new Movement({
      tick: (hard) => nudge(letters, hard, beats++),
      caught: () => jolt(7),
    });
    mv.start(performance.now());

    function jolt(k: number): void {
      nudge(letters, k, beats++);
      kick = { x: kick.x, v: kick.v + k * 26 };
    }

    function viewNow(s: Scene, now: number): View {
      const v = restView(s);
      if (apartFrom !== null) {
        const t = now - apartFrom;
        const d = apartDraw(t);
        const tall = s.kind === "tall";
        // Turned about its own middle, so that nothing swings out over the picture.
        const pivot = [lerp(v.pivot[0], tall ? 10 : -95, d), lerp(v.pivot[1], tall ? 30 : -30, d), v.pivot[2]] as const;
        const [x, y] = toScreen(v, pivot);
        // On a phone it turns the other way and keeps to the dark side: his face is on the right.
        const to = tall ? s.cx + 10 * v.scale : s.ink.left + s.ink.width + (s.kind === "wide" ? 66 : 5) * v.scale;
        return { rot: turned(REST_YAW[s.kind] + (tall ? -apartTurn(t, 1.2) : apartTurn(t)), REST_PITCH[s.kind] + 0.1 * d), pivot, scale: v.scale * lerp(1, 0.72, d), cx: lerp(x, to, d), cy: y };
      }
      return { ...v, cx: v.cx - kick.x, cy: v.cy + kick.x * 0.4 };
    }

    /** The balance and what lies round it, in hero px. */
    function balanceBox(s: Scene, v: View): Rect {
      const [x, y] = pose.plan.at.balance;
      const r = R.balance + 6;
      const pts = [70, 101].flatMap((z) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => toScreen(v, [x + a, y + b, z])));
      const [l, t] = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))].map((n) => Math.max(0, Math.floor(n)));
      const [right, bottom] = [Math.min(s.canvas.width, Math.max(...pts.map((p) => p[0]))), Math.min(s.canvas.height, Math.max(...pts.map((p) => p[1])))];
      return { left: l, top: t, width: Math.max(1, right - l), height: Math.max(1, bottom - t) };
    }

    function render(now: number, moved: Moved): void {
      const s = api.scene();
      if (!s || !stage) return;
      if (moved === 1 && !stale && last) {
        pose.writeBalance(mv);
        last.hair = mv.balance;
        last.only = swept ??= balanceBox(s, last.view);
        stage.draw(last);
        return;
      }
      const view = viewNow(s, now);
      const apart = apartFrom === null ? null : now - apartFrom;
      const parts = pose.write(mv, apart);
      const e = mv.train.escape;
      const smear = smearOf(Math.abs(e - lastE));
      lastE = e;
      swept = null;
      last = {
        smear,
        view,
        parts,
        glow: flash > 0 ? glow.map((g) => g + flash) : glow,
        coil: mv.coil,
        hair: mv.balance,
        show: apart === null ? 0 : apartDraw(apart),
        light: 0.34 * Math.sin(e * 0.32),
        dust: e * 0.42,
        ball: { mid: ROOM[s.kind].mid, r: ROOM[s.kind].r + (apart === null ? 0 : 130) },
      };
      stage.draw(last);
      stale = false;
    }

    function light(dt: number): boolean {
      let busy = false;
      const lit = hold ? hold.index : over;
      const parts = lit >= 0 ? HOLDS[lit].parts : [];
      for (let i = 0; i < PART_COUNT; i++) {
        const to = parts.includes(i) ? (hold ? 0.8 : 0.65) : 0;
        if (Math.abs(glow[i] - to) < 0.004) glow[i] = to;
        else {
          glow[i] += (to - glow[i]) * (1 - Math.exp(-dt * 12));
          busy = true;
        }
      }
      if (flash > 0) {
        flash = flash < 0.01 ? 0 : flash * Math.exp(-dt * 5);
        busy = true;
      }
      return busy;
    }

    function holdAt(x: number, y: number): number {
      const s = api.scene();
      if (!s || !stage || apartFrom !== null) return -1;
      const [hx, hy] = [x - s.dx, y - s.dy];
      if (hx > s.canvas.width || onWords(s, hx, hy)) return -1;
      const v = restView(s);
      return HOLDS.findIndex((h) => {
        const p = toWorks(v, hx, hy, h.z);
        const c = pose.plan.at[h.at];
        return Math.hypot(p[0] - c[0], p[1] - c[1]) < h.r;
      });
    }
    const onWords = (s: Scene, x: number, y: number) => y > s.words.top - 6 && y < s.words.top + s.words.height + 6 && x < s.words.left + s.words.width + 6;

    function angleAt(index: number, x: number, y: number): number {
      const s = api.scene();
      if (!s) return 0;
      const p = toWorks(restView(s), x - s.dx, y - s.dy, HOLDS[index].z);
      const c = pose.plan.at[HOLDS[index].at];
      return Math.atan2(p[1] - c[1], p[0] - c[0]);
    }

    /** The works for this kind of page, made in small bites. */
    function build(s: Scene): void {
      if (!gl || builtFor === s.kind) return;
      builtFor = s.kind;
      stopBuilding();
      const plan = PLANS[s.kind];
      const { context, main, shadow } = gl;
      stopBuilding = piecemeal(buildParts(plan), (mesh: Mesh) => {
        const first = !stage;
        stage?.dispose();
        pose = new Pose(plan);
        stage = createStage(context, main, shadow, mesh.pack(), ROOM[s.kind].dust);
        const now = api.scene();
        if (now) dress(now);
        canvas.style.opacity = "1";
        if (first && !api.reducedMotion) fadeIn(canvas);
        mv.start(performance.now());
        api.wake();
      });
    }

    /** Tells the stage how big it is, where the letters and the words are. */
    function dress(s: Scene): void {
      if (!stage) return;
      const swapped = letters.length > 0;
      stage.setBackdrop({
        width: s.canvas.width,
        height: s.canvas.height,
        dpr,
        ink: swapped ? s.ink : null,
        words: s.words,
        dark: s.kind === "tall" ? { from: -60, to: s.cx + 91, left: 0.55 } : { from: s.ink.left - 60, to: s.ink.left + s.ink.width + (s.kind === "wide" ? 150 : 60), left: 0.26 },
      });
      if (soft) stage.setLetters(soft.data, soft.w, soft.h);
      stale = true;
      render(performance.now(), 2);
      swap();
    }

    /** Our letters take the place of the page's own picture of them, pixel for pixel. */
    function swap(): void {
      const el = heroLogoElement(layer.closest("section") ?? document);
      if (logo || !stage || !letters.length || !(el instanceof HTMLImageElement)) return;
      logo = { el, before: el.style.opacity };
      el.style.opacity = "0";
      letters.forEach((l) => (l.style.visibility = ""));
    }

    function takeLetters(section: HTMLElement): void {
      const img = heroLogoElement(section);
      const src = img instanceof HTMLImageElement && img.naturalWidth > 0 ? img.currentSrc || img.src : "";
      if (!src || src === lettersFor || !(img instanceof HTMLImageElement)) return;
      lettersFor = src;
      void loadReadableCopy(img, "brass-works").then((copy) => {
        const cut = !gone && copy && cutLetters(copy);
        if (!cut) return;
        letters.forEach((l) => l.remove());
        letters = cut.pieces.map((p) => p.canvas);
        boxes = cut.pieces.map((p) => ({ left: p.x, top: p.y, width: p.w, height: p.h }));
        soft = softShape(cut.alpha, cut.w, cut.h);
        letters.forEach((l) => {
          l.className = letterClass;
          l.style.visibility = "hidden";
          layer.append(l);
        });
        const s = api.scene();
        if (!s) return;
        layLetters(s);
        dress(s);
      });
    }

    function layLetters(s: Scene): void {
      letters.forEach((l, i) => {
        const b = boxes[i];
        l.style.left = `${s.dx + s.ink.left + b.left * s.ink.width}px`;
        l.style.top = `${s.dy + s.ink.top + b.top * s.ink.height}px`;
        l.style.width = `${b.width * s.ink.width}px`;
        l.style.height = `${b.height * s.ink.height}px`;
      });
    }

    const unlink = whenLinked(
      canvas,
      { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true, powerPreference: "low-power" },
      [[VERT, FRAG], [SHADOW_VERT, SHADOW_FRAG]],
      "brass-works",
      (context, main, shadow) => {
        gl = { context, main, shadow };
        const s = api.scene();
        if (s) build(s);
        return () => {
          stopBuilding();
          stage?.dispose();
          stage = null;
          gl = null;
        };
      },
    );

    return {
      id: "brass-works",
      maxDpr: 1.5,
      place(ledge, section, origin) {
        if (!ledge.ink) return null;
        const hero = relRect(section.getBoundingClientRect(), origin);
        const { left: dx, top: dy } = hero;
        const ink = { ...ledge.ink, left: ledge.ink.left - dx, top: ledge.ink.top - dy };
        const inHero = (r: Rect): Rect => ({ ...r, left: r.left - dx, top: r.top - dy });
        const under = Array.from(section.querySelectorAll("p, blockquote, h1, a, button, [role='button']"))
          .filter((el) => !layer.contains(el) && !el.closest("[aria-hidden='true'], [data-testid='hero-logo']"))
          .map((el) => inHero(relRect(el.getBoundingClientRect(), origin)))
          .filter((r) => r.width > 4 && r.height > 4 && r.top > ink.top + ink.height * 0.7);
        const words = unionRect(under) ?? { left: 0, top: ink.top + ink.height + 40, width: ink.width, height: 200 };
        const picture = measureBackdrop(section, origin);
        const inPicture = (u: number) => (picture ? backdropPoint(picture, u, 0.4).x - dx : hero.width * (0.33 + u * 0.67));
        takeLetters(section);
        return placeWorks({ dx, dy, width: hero.width, height: hero.height, phone: ledge.phone, ink, words, sleeve: inPicture(SLEEVE_AT), hair: inPicture(HAIR_AT) });
      },
      paint(s, ratio) {
        canvas.style.left = `${s.dx}px`;
        canvas.style.top = `${s.dy}px`;
        dpr = sizeGlCanvas(canvas, s.canvas.width, s.canvas.height, ratio, 1_300_000);
        layLetters(s);
        build(s);
        dress(s);
      },
      frame(now, dt) {
        const s = api.scene();
        if (!s || !stage) return false;
        const step = Math.min(dt, 0.05);
        let moved: Moved;
        if (apartFrom !== null) {
          moved = 2;
          const t = now - apartFrom;
          if (t > APART.ms || t < 0) {
            apartFrom = null;
            flash = 0.35;
            jolt(4);
            mv.resume(now);
          }
        } else moved = mv.step(now, step);
        if (kick.x || kick.v) {
          kick = stepSpring(kick, 0, step, 9, 0.24);
          if (Math.abs(kick.x) < 0.04 && Math.abs(kick.v) < 2) kick = { x: 0, v: 0 };
          moved = 2;
        }
        if (light(step)) moved = 2;
        if (moved || stale) render(now, moved);
        if (moved) return true;
        if (mv.mode !== "hand") api.wakeIn(mv.waits(now));
        return false;
      },
      still() {
        render(performance.now(), 2);
      },
      box() {
        const s = api.scene();
        if (!s) return null;
        const v = restView(s);
        const { at } = pose.plan;
        const ends = [at.hour, at.barrel, at.escape, at.balance, at.third].map((p) => toScreen(v, [p[0], p[1], 40]));
        const xs = ends.map((p) => p[0]);
        const ys = ends.map((p) => p[1]);
        const pad = 90 * s.scale;
        const [l, t] = [Math.max(0, Math.min(...xs) - pad), Math.max(0, Math.min(...ys) - pad)];
        return { left: l + s.dx, top: t + s.dy, width: Math.min(s.canvas.width, Math.max(...xs) + pad) - l, height: Math.max(...ys) + pad - t };
      },
      clickAt() {
        const s = api.scene();
        if (!s) return null;
        const p = pose.plan.at.escape;
        const [x, y] = toScreen(restView(s), [p[0], p[1], Z.escape[1]]);
        return { x: x + s.dx, y: y + s.dy };
      },
      cursor: (x, y) => (holdAt(x, y) >= 0 ? "grab" : null),
      onPointer(p) {
        const i = holdAt(p.x, p.y);
        if (i === over) return false;
        over = i;
        return true;
      },
      onPress(x, y) {
        const i = holdAt(x, y);
        if (i < 0 || mv.mode === "free") return false;
        hold = { what: HOLDS[i].what, index: i, last: angleAt(i, x, y) };
        return true;
      },
      onDrag(p) {
        if (!hold) return;
        const a = angleAt(hold.index, p.x, p.y);
        const by = Math.atan2(Math.sin(a - hold.last), Math.cos(a - hold.last));
        hold.last = a;
        if (hold.what === "wind") mv.windBy(by);
        else {
          if (mv.mode !== "hand") mv.grab(hold.what);
          mv.pull(by);
        }
      },
      onRelease() {
        if (hold && hold.what !== "wind") mv.release();
        hold = null;
        over = -1;
      },
      onClick(x, y) {
        const s = api.scene();
        if (!s || !stage || apartFrom !== null || mv.mode === "free") return false;
        const [hx, hy] = [x - s.dx, y - s.dy];
        const { ink } = s;
        const onLetters = hx > ink.left && hx < ink.left + ink.width && hy > ink.top && hy < ink.top + ink.height;
        if (holdAt(x, y) < 0 && !onLetters) return false;
        const now = performance.now();
        const go = clicks % 3;
        if (go === 2) apartFrom = now;
        else if (!mv.knock(now, go === 0 ? 1 : -1)) return false;
        nudge(letters, 1.6, beats++);
        clicks += 1;
        return true;
      },
      force: {
        apart: () => {
          apartFrom = performance.now();
          api.wake();
        },
        spent: () => {
          mv.wound = 0;
          api.wake();
        },
      },
      dispose() {
        gone = true;
        unlink();
        if (logo) logo.el.style.opacity = logo.before;
        letters.forEach((l) => l.remove());
      },
    };
  });
}

