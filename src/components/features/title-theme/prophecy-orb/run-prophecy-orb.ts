import { createGlProp, createRng, faceCircles, normalize3, runProp, sizeCanvas, sizeGlCanvas, standClear, styleWriter, type FaceSpot, type GlProp, type Rect } from "../kit";
import { AISLE, paintAisle } from "./aisle";
import { createGather, gatherVector, pull, stepGather, vision, VISION } from "./motion";
import { ORB_FRAGMENT } from "./orb.glsl";
import type { ProphecyParams } from "./params";
import { BALL_AT, ballOnScreen, TURN, WIDE, ZOOM } from "./space";
import { STAND_FRAGMENT } from "./stand.glsl";

interface Scene {
  body: Rect;
  /** Height of both GL canvases; the ball's is square. */
  side: number;
  phone: boolean;
  /** Where the far shelf runs out into the dark: at his face, when he crouches behind it. */
  edge: number | null;
}
export interface ProphecyParts {
  layer: HTMLElement;
  /** The far shelf, and the same painting's light alone, which answers when the near one wakes. */
  aisle: HTMLCanvasElement;
  answer: HTMLCanvasElement;
  halo: HTMLElement;
  orb: HTMLCanvasElement;
  stand: HTMLCanvasElement;
  params: ProphecyParams;
}
/** Harry's light: cold, from the upper left, dim. */
const LIGHT = { uKeyDir: normalize3([-0.62, 0.66, 0.5]), uKey: [0.5, 0.62, 0.64], uFill: [0.022, 0.052, 0.062], uRim: [0.05, 0.13, 0.16] };
const ON_SCREEN = ballOnScreen();
/** Harry in the still. */
const FACES: readonly FaceSpot[] = [[0.69, 0.25, 0.085]];

export function runProphecyOrb({ layer, aisle, answer, halo, orb, stand, params }: ProphecyParts): () => void {
  return runProp<Scene>(layer, (api) => {
    const gather = createGather();
    const dimHalo = styleWriter(halo, "opacity");
    const dimAnswer = styleWriter(answer, "opacity");
    const moveOrb = styleWriter(orb, "transform");
    const moveStand = styleWriter(stand, "transform");
    let ball: GlProp | null = null;
    let holder: GlProp | null = null;
    let standLight = -1;
    let flow = 2.4;
    let stirred = 0;
    let t = -1;

    /** The ball's middle and radius in layer px. */
    const middle = (s: Scene) => {
      const unit = (s.side * ZOOM) / 2;
      return { x: s.body.left + s.body.width / 2, y: s.body.top + s.body.height / 2 - ON_SCREEN.y * unit, r: ON_SCREEN.r * unit };
    };
    const draw = (v: ReturnType<typeof vision>) => {
      ball?.draw({ uFlow: flow, uGather: gatherVector(gather), uLight: v.light, uShape: v.shape, uSpeak: v.speak, uCrack: v.crack });
      const glow = Math.round(v.light * 16) / 16;
      if (glow !== standLight) {
        standLight = glow;
        holder?.draw({ uGlow: glow });
      }
      dimHalo(Math.min(1, 0.42 * v.light).toFixed(2));
      dimAnswer(Math.max(0, Math.min(1, (v.light - 1) * 0.9)).toFixed(2));
    };
    const put = (s: Scene, jolt: number) => {
      const top = s.body.top + s.body.height / 2 - s.side / 2;
      const x = s.body.left + s.body.width / 2 + jolt * 1.1;
      moveOrb(`translate3d(${(x - s.side / 2).toFixed(2)}px,${top.toFixed(2)}px,0)`);
      moveStand(`translate3d(${(x - (s.side * WIDE) / 2).toFixed(2)}px,${top.toFixed(2)}px,0)`);
    };

    return {
      id: "prophecy-orb",
      place: (ledge, section, origin) => {
        const faces = faceCircles(section, origin, FACES);
        // On tablets the tagline follows close under the title: the shelf's front stays above it.
        const at = standClear(ledge, { aspect: 0.8, share: 0.325 * params.size, phonePx: 84 * params.size, gap: ledge.phone ? 0.06 : 0.34, lift: faces.length ? 0.1 : 0 }, faces);
        if (!at) return null;
        const behind = faces.map((f) => f.x - f.r).filter((x) => x > at.rect.left + at.rect.width);
        return { body: at.rect, side: Math.round(at.rect.height / ZOOM), phone: ledge.phone, edge: behind.length ? Math.min(...behind) : null };
      },
      paint: (s, dpr) => {
        const h = s.body.height;
        for (const [canvas, only] of [[aisle, "all"], [answer, "light"]] as const) {
          const made = sizeCanvas(canvas, h * (AISLE.left + AISLE.right), h * (AISLE.up + AISLE.down), Math.min(dpr, 1.5));
          canvas.style.left = `${s.body.left + s.body.width / 2 - h * AISLE.left}px`;
          canvas.style.top = `${s.body.top + h - h * AISLE.up}px`;
          const end = s.edge === null ? null : s.edge - (s.body.left + s.body.width / 2 - h * AISLE.left);
          canvas.style.maskImage = end === null ? "" : `linear-gradient(to right, #000 ${(end - h * 0.1).toFixed(0)}px, transparent ${(end + h * 0.1).toFixed(0)}px)`;
          if (made) paintAisle(made.ctx, h, createRng(675), only);
        }
        // The board itself ends there too.
        const until = s.edge === null ? null : s.edge - (s.body.left + s.body.width / 2 - (s.side * WIDE) / 2);
        stand.style.maskImage = until === null ? "" : `linear-gradient(to right, #000 ${(until - h * 0.35).toFixed(0)}px, transparent ${until.toFixed(0)}px)`;
        const m = middle(s);
        halo.style.width = halo.style.height = `${m.r * 5}px`;
        halo.style.left = `${m.x - m.r * 2.5}px`;
        halo.style.top = `${m.y - m.r * 2.5}px`;
        sizeGlCanvas(orb, s.side, s.side, dpr);
        sizeGlCanvas(stand, s.side * WIDE, s.side, dpr);
        const shared = { ...LIGHT, uBall: BALL_AT, uZoom: ZOOM };
        ball ??= createGlProp(orb, ORB_FRAGMENT, { ...shared, uGather: [0, 0, 0], uLight: 1, uShape: 0, uCrack: 0, uSpeak: 0 });
        holder ??= createGlProp(stand, STAND_FRAGMENT, { ...shared, uRot: TURN, uGlow: 1 });
        standLight = -1;
        draw(vision(t));
        put(s, 0);
      },
      still: (s) => {
        put(s, 0);
        draw(vision(-1));
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (t >= 0) t = t + dt >= VISION ? -1 : t + dt;
        const v = vision(t);
        const p = api.pointer();
        const m = middle(s);
        const near = p ? pull((p.x - m.x) / m.r, (m.y - p.y) / m.r) : { x: 0, y: 0, k: 0 };
        const pouring = stepGather(gather, { ...near, k: near.k * (1 - v.shape) }, dt);
        stirred *= Math.exp(-dt * 1.3);
        flow += dt * params.turn * (0.34 * v.spin + stirred);
        draw(v);
        put(s, v.jolt);
        if (t >= 0 || pouring || stirred > 0.05) return true;
        api.wakeIn(48); // at rest it only turns: twenty pictures a second are plenty
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && s.body;
      },
      clickAt: () => {
        const s = api.scene();
        return s && middle(s);
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const m = middle(s);
        return Math.hypot(p.x - m.x, p.y - m.y) < m.r * 3 || gather.k.x > 0.02;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const m = middle(s);
        const inside = Math.hypot(x - m.x, y - m.y) < m.r + 14 || (Math.abs(x - m.x) < m.r * 0.8 && y > m.y && y < s.body.top + s.body.height + 10);
        if (!inside || t >= 0) return inside;
        t = 0;
        return true;
      },
      onScroll: (dy) => {
        stirred = Math.min(2.2, stirred + Math.abs(dy) * 0.012);
      },
      force: { face: () => { t = 1.75; }, crack: () => { t = 2.6; } },
      dispose: () => {
        ball?.dispose();
        holder?.dispose();
      },
    };
  });
}
