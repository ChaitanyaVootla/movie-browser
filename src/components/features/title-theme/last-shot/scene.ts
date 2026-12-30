/** Everything on the GPU for the picture: its plates, masks and buffers, and one `draw`. */
import { BANDS, BUILDINGS } from "./buildings";
import { CORNER, sheet } from "./cells";
import { chargedFloors, SIDE_LAG, topOf } from "./collapse";
import { MAX_PUFFS, STRIDE } from "./dust";
import { DUST_FRAG, DUST_VERT, MASS_FRAG, VOLUME_FRAG } from "./dust-shaders";
import { createGpu, FULL_VERT, type Program } from "./gl";
import { paintOtherFrame } from "./other-frame";
import { FURNITURE, KNEES, PANES, people, PIC_H, PIC_W, PODIUM } from "./outline";
import { rasterMask, readPixels } from "../kit";
import { buildPlates, coolBar } from "./plates";
import type { Blow, Gate } from "./sequence";
import { FINAL_FRAG, FLASH_FRAG, NOISE_FRAG, SHEET_FRAG, SHEET_VERT, WORLD_FRAG } from "./shaders";

/** Fire colour in the room, on the dust, on the letters. */
export const WARM = [1, 0.5, 0.2] as const;
/** How far each layer slides at full tilt, in picture px: city, window, desk. The couple stays put. */
const REACH = { city: [15, 6], window: [7, 2.5], desk: [-9, -3] } as const;
const NOISE = 256;
/** Side of the 3D billow texture, and the size of the map that says where dust hangs thick. */
const CUBE = 64;
const MASS = [160, 90] as const;
/** Attributes of one puff. */
const PUFF = ["aBox", "aLook", "aTone", "aRoll"];

export interface Shot {
  time: number;
  /** Seconds since each building was hit; -1 = it stands. */
  since: readonly number[];
  /** Per building: when each charged floor went off. */
  floors: readonly (readonly number[])[];
  /** Per band: how much it burns now (0 = out) and how high. */
  bands: readonly { burn: number; tall: number }[];
  /** The visitor's hand over a fire: x, y, strength. */
  hand: readonly [number, number, number];
  /** The building under the hand and how awake its windows are; -1 = none. */
  wired: number;
  wiredK: number;
  tilt: readonly [number, number];
  puffs: Float32Array;
  /** How many of them are smoke, dust, flashes; they lie in this order, far to near. */
  counts: readonly [number, number, number];
  /** Samples along a ray through a ball of dust. */
  steps: number;
  /** Light from outside: x, y, strength. */
  light: readonly [number, number, number];
  tap: readonly [number, number, number];
  blow: Blow;
  gate: Gate;
  shake: readonly [number, number, number];
  /** One frame of somebody else in the room. */
  guest: boolean;
  crop: readonly [number, number, number, number];
}

export interface Stage {
  ready: () => boolean;
  readonly lost: boolean;
  draw: (shot: Shot) => void;
  dispose: () => void;
}

const breath = () => new Promise<void>((done) => window.setTimeout(done, 0));

/** Made in short steps. Null when the picture cannot be read, there is no WebGL2, or `gone` says nobody waits any more. */
export async function createStage(canvas: HTMLCanvasElement, image: HTMLImageElement, small: boolean, gone: () => boolean): Promise<Stage | null> {
  const [w, h] = small ? [896, 504] : [1280, 720];
  const photo = readPixels(image, w, h);
  const mask = photo && rasterMask(w, h, { width: PIC_W, height: PIC_H }, [{ shapes: PANES, invert: true }, { shapes: [PODIUM] }, { shapes: [people(), ...KNEES] }, { shapes: FURNITURE }]);
  if (!photo || !mask) return null;
  const room = new Uint8Array(w * h);
  for (let i = 0; i < room.length; i++) room[i] = Math.max(mask[i * 4], mask[i * 4 + 2], mask[i * 4 + 3]);
  const steps = buildPlates(photo, room, w, h);
  let step = steps.next();
  while (!step.done) {
    await breath();
    step = steps.next();
  }
  const { stand, clean } = step.value;
  const cool = new Uint8ClampedArray(photo);
  coolBar(cool, w, h);
  await breath();
  const gpu = gone() ? null : createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  const noise = gpu.picture(NOISE, NOISE, null, "repeat");
  /** The odd frame, painted at the first cue mark. */
  let odd = false;
  const textures = [gpu.picture(w, h, photo), gpu.picture(w, h, stand), gpu.picture(w, h, clean), gpu.picture(w, h, cool), gpu.picture(w, h, mask, "mips"), noise, noise];
  const units = { uPhoto: 0, uStand: 1, uClean: 2, uCool: 3, uMask: 4, uNoise: 5, uExtra: 6, uWorld: 7, uMass: 8, uVolume: 9 };
  const cube = gpu.volume(CUBE);
  const mass = gpu.picture(MASS[0], MASS[1], null, "mips");
  const massFrame = gpu.target(MASS[0], MASS[1], mass);
  const programs = {
    noise: gpu.program(FULL_VERT, NOISE_FRAG),
    world: gpu.program(FULL_VERT, WORLD_FRAG),
    sheet: gpu.program(SHEET_VERT, SHEET_FRAG, ["aAt"]),
    volume: gpu.program(FULL_VERT, VOLUME_FRAG),
    mass: gpu.program(DUST_VERT, MASS_FRAG, PUFF),
    dust: gpu.program(DUST_VERT, DUST_FRAG, PUFF),
    flash: gpu.program(DUST_VERT, FLASH_FRAG, PUFF),
    final: gpu.program(FULL_VERT, FINAL_FRAG),
  };

  const blank = gl.createVertexArray();
  const buffer = (data: Float32Array | number, stride: number, slots: number, instanced: boolean) => {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    else gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < slots; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride * 4, i * 16);
      if (instanced) gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    return { vao, vbo };
  };
  const meshes = BUILDINGS.map((b) => {
    const data = sheet(b);
    const [l, r] = [b.faces[0].quad, b.faces[b.faces.length - 1].quad];
    return {
      vao: buffer(data, CORNER, 1, false).vao,
      count: data.length / CORNER,
      charged: chargedFloors(b),
      tower: [l[3][0], topOf(b), b.first, Math.min(1, b.mass)],
      fall: [b.ground, b.at, b.pull, SIDE_LAG],
      wireX: [l[0][0], r[1][0], r[2][0], l[3][0]],
      wireY: [Math.max(l[0][1], l[1][1], r[1][1]) + (b.mass >= 1 ? 52 : 4), Math.min(l[3][1], r[2][1]) - 4],
    };
  });
  const cloud = buffer(MAX_PUFFS * STRIDE * 4, STRIDE, PUFF.length, true);
  /** WebGL2 has no first instance: point the attributes at puff `first` instead. */
  const pointAt = (first: number) => {
    gl.bindVertexArray(cloud.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud.vbo);
    for (let i = 0; i < PUFF.length; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, first * STRIDE * 4 + i * 16);
  };
  const rects = new Float32Array(BUILDINGS.flatMap((b) => [...b.footprint]));
  const lines = new Float32Array(BANDS.flatMap((b) => [...b.line]));
  /** Written anew for every pass that burns: the city (`only` = -1), or the building that falls. */
  const burning = new Float32Array(BANDS.length * 3);
  const bandK = (shot: Shot, only: number) => {
    BANDS.forEach((b, i) => {
      const t = shot.since[b.of];
      const keep = only >= 0 ? (b.of === only ? 1 : 0) : t < 0 ? 1 : 1 - Math.min(1, t / 0.35);
      burning[i * 3] = b.height;
      burning[i * 3 + 1] = b.heat * shot.bands[i].burn * keep;
      burning[i * 3 + 2] = shot.bands[i].tall;
    });
    return burning;
  };
  const cuts = new Float32Array(10);
  const floorsOf = (ys: readonly number[], at: readonly number[]) => {
    for (let k = 0; k < 5; k++) {
      cuts[k * 2] = ys[k] ?? 0;
      cuts[k * 2 + 1] = at[k] ?? 0;
    }
    return cuts;
  };

  /** The city behind the glass, as large as the canvas. */
  let pane: { texture: WebGLTexture; frame: WebGLFramebuffer; w: number; h: number } | null = null;
  let warmed = false;
  /** Pictures sit on their units until a new one is made. */
  let bound = false;
  /** The map holds the dust of this fall, not an older one. */
  let mapped = false;
  const triangle = () => {
    gl.bindVertexArray(blank);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** The noise textures, and a first use of every program so nothing links late. */
  function warm(g: NonNullable<typeof gpu>): void {
    gl.bindFramebuffer(gl.FRAMEBUFFER, g.target(NOISE, NOISE, noise));
    gl.viewport(0, 0, NOISE, NOISE);
    programs.noise.use({ uRes: [NOISE, NOISE] });
    triangle();
    gl.viewport(0, 0, CUBE, CUBE);
    programs.volume.use({ uRes: [CUBE, CUBE] });
    for (let z = 0; z < CUBE; z++) {
      cube.slice(z);
      programs.volume.use({ uSlice: (z + 0.5) / CUBE });
      triangle();
    }
    g.bind(units.uVolume, cube.texture, true);
    gl.generateMipmap(gl.TEXTURE_3D);
    for (const p of Object.values(programs)) p.use({ ...units, uWarm: WARM, uBand: lines, uRect: rects });
    warmed = true;
  }
  function sized(g: NonNullable<typeof gpu>): NonNullable<typeof pane> {
    const [cw, ch] = [canvas.width, canvas.height];
    if (pane && pane.w === cw && pane.h === ch) return pane;
    if (pane) {
      gl.deleteTexture(pane.texture);
      gl.deleteFramebuffer(pane.frame);
    }
    gl.activeTexture(gl.TEXTURE0 + units.uWorld);
    const texture = g.picture(cw, ch, null);
    bound = false;
    return (pane = { texture, frame: g.target(cw, ch, texture), w: cw, h: ch });
  }

  let linked = false;
  /** Drawings since the start: the map of where dust hangs is soft enough to be made on every second one. */
  let drawn = 0;
  return {
    // Every program is asked until all are there: that is what moves their links along.
    ready: () => !gpu.lost && (linked ||= Object.values(programs).map((p: Program) => p.ready).every(Boolean)),
    get lost() {
      return gpu.lost;
    },
    draw(shot) {
      if (gpu.lost || canvas.width < 2) return;
      gl.disable(gl.BLEND);
      if (!warmed) warm(gpu);
      if (!odd && shot.gate.cue > 0) {
        odd = true;
        textures[units.uExtra] = gpu.picture(640, 360, paintOtherFrame(640, 360));
        bound = false;
      }
      const world = sized(gpu);
      if (!bound) textures.forEach((t, i) => gpu.bind(i, t));
      bound = true;
      // Never read and written at once.
      gpu.bind(units.uWorld, noise);
      gpu.bind(units.uMass, noise);
      drawn++;
      const size = [canvas.width, canvas.height];
      const shared = { uRes: size, uTime: shot.time, uHand: shot.hand };
      const gone = shot.since.map((t) => (t < 0 ? 0 : Math.min(1, t / 0.35)));
      const wire = shot.wired >= 0 ? meshes[shot.wired] : null;

      gl.bindFramebuffer(gl.FRAMEBUFFER, world.frame);
      gl.viewport(0, 0, size[0], size[1]);
      programs.world.use({
        ...shared,
        uBandK: bandK(shot, -1),
        uGone: gone,
        uLit: shot.blow.light * 0.6,
        uWireX: wire ? wire.wireX : [0, 0, 0, 0],
        uWireY: wire ? [...wire.wireY, shot.wiredK] : [0, 1, 0],
      });
      triangle();

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      meshes.forEach((m, i) => {
        const t = shot.since[i];
        if (t < 0 || t > 3.4) return;
        gl.bindVertexArray(m.vao);
        programs.sheet.use({ ...shared, uBandK: bandK(shot, i), uTower: m.tower, uFall: m.fall, uT: t, uFloor: floorsOf(m.charged, shot.floors[i]), uFire: Math.max(0, 1 - t / 4) });
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
      });

      const [smoke, dust, flashes] = shot.counts;
      if (smoke + dust + flashes > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, cloud.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, shot.puffs, 0, (smoke + dust + flashes) * STRIDE);
        const sprites = (first: number, n: number) => {
          if (n < 1) return;
          pointAt(first);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        };
        if (dust > 0 && (!mapped || drawn % 2 === 0)) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, massFrame);
          gl.viewport(0, 0, MASS[0], MASS[1]);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.blendFunc(gl.ONE, gl.ONE);
          programs.mass.use({});
          sprites(smoke, dust);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gpu.bind(units.uMass, mass);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.bindFramebuffer(gl.FRAMEBUFFER, world.frame);
          gl.viewport(0, 0, size[0], size[1]);
        } else gpu.bind(units.uMass, mass);
        mapped = dust > 0;
        programs.dust.use({ ...shared, uSteps: shot.steps });
        sprites(0, smoke + dust);
        if (flashes > 0) {
          programs.flash.use(shared);
          sprites(smoke + dust, flashes);
        }
      }
      gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gpu.bind(units.uWorld, world.texture);
      const [tx, ty] = shot.tilt;
      const reach = (r: readonly [number, number]) => [r[0] * tx, r[1] * ty];
      programs.final.use({
        ...shared,
        uView: shot.crop,
        uFar: [...reach(REACH.city), ...reach(REACH.window)],
        uNear: reach(REACH.desk),
        uLight: [...shot.light, 1 - gone[1]],
        uTap: shot.tap,
        uGate: [shot.gate.shift, shot.gate.weave],
        uShake: shot.shake,
        uVeil: [0.5 * shot.blow.veil, 0.92 - 0.55 * shot.blow.veil, shot.light[2]],
        uShiver: shot.blow.shiver,
        uCue: shot.gate.cue,
        uSplice: shot.gate.splice,
        uOther: shot.gate.other ? 1 : 0,
        uGuest: shot.guest ? 1 : 0,
      });
      triangle();
    },
    dispose: () => gpu.dispose(),
  };
}
