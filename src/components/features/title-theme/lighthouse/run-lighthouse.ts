import { between, clearOf, createGlProp, createRng, faceCircles, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, styleWriter, withRoom, type Circle, type FaceSpot, type GlProp, type LogoLedge, type PointerSample } from "../kit";
import { advance, aimAt, away, blackAt, BREAK, createLamp, fail, FLASH, flashAt, stepLamp, visible } from "./beam";
import { LIGHT_FRAGMENT } from "./light.glsl";
import type { LighthouseParams } from "./params";
import { paintSky } from "./sky";
import { HALF_H, HALF_W, LAMP, SEA, TOWER_FRAGMENT } from "./tower.glsl";

export interface Site {
  /** The tower's axis and the waterline, layer px. */
  x: number;
  y: number;
  /** Height from the water to the rod's tip. */
  h: number;
  /** The hero. */
  width: number;
  height: number;
  /** Where the beam dies on the right, so it never crosses the face. */
  right: number;
}
export interface LighthouseParts {
  layer: HTMLElement;
  sky: HTMLCanvasElement;
  tower: HTMLCanvasElement;
  black: HTMLElement;
  light: HTMLCanvasElement;
  params: LighthouseParams;
}
/** The tower from the water to the tip, in shader units. */
const TALL = 1.2 - SEA;
/** The reviewed size: at 270 px one unit of the light shader is one px. */
const FULL = 270;
/** The whole still is a face: it may stand on the cheek, never on the eyes. */
const EYES: readonly FaceSpot[] = [
  [0.665, 0.13, 0.1],
  [0.33, 0.13, 0.08],
];

/** Pure: on its rock just right of the title, foot at the letters' baseline; on phones left of the title, in the black. */
export function placeLighthouse(l: LogoLedge, size: number, reach: number, tall?: number): Site {
  const ink = l.ink ?? { left: l.width * 0.05, top: l.height * 0.4, width: l.width * 0.3, height: l.height * 0.2 };
  const floor = ink.top + ink.height;
  const h = tall ?? (l.phone ? 104 * size : Math.min(330, Math.max(170, l.height * 0.49 * size)));
  const rock = (h / TALL) * 0.78;
  const at = { width: l.width, height: l.height, h };
  if (l.phone) {
    const x = Math.max(rock * 0.72, ink.left - rock * 0.5);
    return { ...at, x, y: floor + 2, right: x + h * 0.62 };
  }
  const x = Math.min(l.width - rock - 10, ink.left + ink.width + rock * 0.98);
  return { ...at, x, y: floor + h * 0.045, right: Math.max(x + h * 0.45, l.width * reach) };
}

const boxOf = (s: Site) => {
  const u = s.h / TALL;
  return { left: s.x - 0.62 * u, top: s.y - s.h, width: 1.24 * u, height: s.h };
};
/** `placeLighthouse`, off the eyes: lower, so that its lamp stays under them. */
function placeClear(l: LogoLedge, size: number, reach: number, eyes: readonly Circle[]): Site | null {
  const usual = placeLighthouse(l, size, reach);
  if (clearOf(boxOf(usual), eyes)) return usual;
  for (let h = usual.h - 6; h >= l.height * 0.2; h -= 6) {
    const s = placeLighthouse(l, size, reach, h);
    if (clearOf(withRoom(boxOf(s), { left: 1, right: 1 }), eyes)) return s;
  }
  return null;
}

export function runLighthouse({ layer, sky, tower, black, light, params }: LighthouseParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Site>(layer, (api) => {
    const lamp = createLamp(-0.35);
    const showSky = styleWriter(sky, "opacity");
    const showBlack = styleWriter(black, "opacity");
    let stone: GlProp | null = null;
    let air: GlProp | null = null;
    let lit = "";
    let clock = 0;
    let asleep = 0;
    let last = 0;
    let nextBolt = performance.now() + between(rng, 7000, 14000);
    let nextSea = performance.now() + between(rng, 5000, 11000);
    let aim: { at: PointerSample; since: number } | null = null;
    /** The light canvas in layer px. */
    let area = { left: 0, top: 0, w: 0, h: 0 };

    const lampAt = (s: Site) => ({ x: s.x, y: s.y - ((LAMP - SEA) * s.h) / TALL });
    const drawTower = (fine: boolean) => {
      const flash = flashAt(lamp.bolt);
      const key = `${lamp.power.toFixed(1)}|${flash.toFixed(1)}|${fine}`;
      if (key === lit || !stone) return;
      lit = key;
      const boost = 1 + 7 * flash;
      stone.draw({ uLamp: lamp.power, uKey: [0.5 * boost, 0.62 * boost, 0.8 * boost], uFine: fine ? 1 : 0 });
    };
    const drawAir = (s: Site) => {
      const at = lampAt(s);
      const unit = s.h / FULL;
      air?.draw({
        uSize: [area.w, area.h],
        uAt: [at.x - area.left, at.y - area.top],
        uUnit: unit,
        uTime: clock,
        uDir: lamp.dir,
        uBeam: lamp.power * visible(lamp.dir),
        uLamp: lamp.power,
        uFlash: flashAt(lamp.bolt),
        uSea: lamp.sea < BREAK ? Math.max(0.001, lamp.sea / BREAK) : 0,
        uReach: s.right - at.x,
        uFoot: (s.y - at.y) / unit,
      });
    };
    const show = (s: Site, fine: boolean) => {
      drawTower(fine);
      drawAir(s);
      showSky((0.85 * flashAt(lamp.bolt)).toFixed(2));
      showBlack(blackAt(lamp).toFixed(2));
    };
    const strikeSea = () => {
      if (lamp.sea < BREAK) return false;
      lamp.sea = 0;
      return true;
    };

    return {
      id: "lighthouse",
      maxDpr: 1.5,
      place: (ledge, section, origin) => placeClear(ledge, params.size, params.reach, faceCircles(section, origin, EYES)),
      paint: (s, dpr) => {
        const u = s.h / TALL;
        const top = s.y - (HALF_H - SEA) * u;
        sizeGlCanvas(tower, HALF_W * 2 * u, HALF_H * 2 * u, Math.max(dpr, 1.25));
        tower.style.left = `${s.x - HALF_W * u}px`;
        tower.style.top = `${top}px`;
        stone ??= createGlProp(tower, TOWER_FRAGMENT, {
          uRot: rotation(0.35, -0.07),
          uCam: 9,
          uZoom: 1 / HALF_W,
          uKeyDir: normalize3([-0.72, 0.42, 0.55]), // the storm sky over the sea
          uFill: [0.05, 0.075, 0.11],
          uRim: [0.34, 0.18, 0.075], // the match
          uExposure: 1.1,
        });
        const at = lampAt(s);
        const reach = Math.min(at.x, 620 * (s.h / FULL));
        area = { left: at.x - reach, top: 0, w: Math.min(s.width, at.x + 330 * (s.h / FULL)) - (at.x - reach), h: Math.min(s.height, s.y + 26 * (s.h / FULL)) };
        area.top = Math.max(0, at.y - 260 * (s.h / FULL));
        area.h -= area.top;
        sizeGlCanvas(light, area.w, area.h, Math.min(dpr, 1.5));
        light.style.left = `${area.left}px`;
        light.style.top = `${area.top}px`;
        air ??= createGlProp(light, LIGHT_FRAGMENT, { uSlant: 0.3 });
        // It ends where the beam does, before the face.
        const [w, h] = [s.h * 1.95, s.h * 1.55];
        const clouds = sizeCanvas(sky, w, h, 1);
        if (clouds) paintSky(clouds.ctx, w, h);
        sky.style.left = `${s.right + 16 - w}px`;
        sky.style.top = `${s.y - h * 0.98}px`;
        // Wide but not deep: the title goes dark with it, the tagline under it stays readable.
        black.style.left = `${s.x - s.h * 1.9}px`;
        black.style.top = `${at.y + s.h * 0.2 - s.h * 0.95}px`;
        black.style.width = `${s.h * 3.8}px`;
        black.style.height = `${s.h * 1.9}px`;
        lit = "";
        show(s, true);
      },
      // Mid-sweep, the beam out over the title with the rain standing in it.
      still: (s) => {
        lamp.turn = 2.75;
        advance(lamp, 0, params.turn);
        clock = 3.2;
        show(s, true);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (asleep) {
          advance(lamp, (now - asleep) / 1000, params.turn);
          asleep = 0;
        }
        clock = (clock + dt) % 600;
        if (aim && now - aim.since > 2600) aim = null;
        if (now > nextBolt && lamp.failed === null) {
          lamp.bolt = 0;
          nextBolt = now + between(rng, 13000, 27000);
        }
        if (now > nextSea) {
          strikeSea();
          nextSea = now + between(rng, 9000, 17000);
        }
        const at = lampAt(s);
        const seen = stepLamp(lamp, dt, params.turn, aim && aimAt(aim.at.x - at.x, aim.at.y - at.y));
        if (stone?.lost || air?.lost) {
          layer.style.display = "none";
          return false;
        }
        // The slow turn needs no more than 30 pictures a second; what the visitor does gets them all.
        if (aim || lamp.failed !== null || lamp.bolt < FLASH || now - last > 30 || !seen) {
          last = now;
          show(s, lamp.failed === null && flashAt(lamp.bolt) < 0.04);
        }
        if (seen) return true;
        asleep = now;
        api.wakeIn(Math.max(30, Math.min(away(lamp, params.turn) * 1000, nextBolt - now, nextSea - now)));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && boxOf(s);
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const at = lampAt(s);
        // The whole dark is its water: it follows anything that moves out there.
        if (Math.hypot(p.x - at.x, p.y - at.y) > s.h * 1.9 || p.y > s.y) {
          aim = null;
          return false;
        }
        aim = { at: p, since: performance.now() };
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || Math.abs(x - s.x) > s.h * 0.34 || y < s.y - s.h - 12 || y > s.y + 12) return false;
        aim = null;
        return fail(lamp);
      },
      onScroll: (dy) => (Math.abs(dy) < 8 ? false : strikeSea()),
      force: {
        sea: () => {
          strikeSea();
          api.wake();
        },
        sweep: () => {
          lamp.turn = 2.7;
          advance(lamp, 0, params.turn);
          api.wake();
        },
        bolt: () => {
          lamp.bolt = 0.15; // its brightest moment
          api.wake();
        },
      },
      dispose: () => {
        stone?.dispose();
        air?.dispose();
      },
    };
  });
}
