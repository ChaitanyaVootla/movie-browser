/**
 * A hero surface with pictures of its own: the kit's material shader, marks and loose bits on the runner of corn-rows, plus
 * textures and passes that a prop paints itself. Shared by instant-photos, tree-proof and ring-chart.
 */
import { prefersReducedMotion } from "../kit/hero-dom";
import { runOwn, type OwnPictures, type Player, type View } from "../corn-rows/run-own";
import type { Rect } from "../kit/geometry";
import { createRng, type Rng } from "../kit/rng";
import { bakeRoom, boxDistance, cutLetters, letterDistance, outlineDistance, type Cut } from "../kit/surface/bake";
import { Bits } from "../kit/surface/bits";
import { Timeline } from "../kit/surface/events";
import { Field } from "../kit/surface/field";
import { lightOf, sunOf, type Light, type SurfaceScene } from "../kit/surface/measure";
import type { Play, Stage } from "../kit/surface/run-surface";
import { createRenderer, type UniformType } from "../kit/surface/renderer";
import { BITS_FRAGMENT, BITS_VERTEX, SCREEN_VERTEX, surfaceFragment } from "../kit/surface/surface.glsl";

export interface OwnPlay extends Play {
  /** The pointer passes without a button; true = draw. */
  hover?(x: number, y: number, vx: number, vy: number): boolean;
}

/** What a prop paints into its own textures. */
export interface Painter<P> {
  /** New size or new pictures; `px`: device px per css px. */
  scene?(s: SurfaceScene, px: number, pictures: OwnPictures): void;
  /** Before the surface is drawn; the textures it leaves are read by it. True: it waits for a program, draw again. */
  before?(play: P, clock: number): boolean | void;
  dispose(): void;
}

export interface Brushes {
  gl: WebGL2RenderingContext;
  /** The linked `passes`, in order. */
  programs: WebGLProgram[];
  /** One of the `later` passes, null until it is linked. */
  later(i: number): WebGLProgram | null;
  /** The texture unit of one of the `samplers`. */
  unit(name: string): number;
}

export interface OwnSurfaceSpec<P extends OwnPlay> {
  id: string;
  picture: string;
  people: readonly (readonly [number, number])[];
  aside?: readonly [u: number, gap: number];
  alone: readonly [first: number, least: number, most: number];
  material: string;
  uniforms: Readonly<Record<string, UniformType>>;
  samplers: readonly string[];
  passes: readonly (readonly [vertex: string, fragment: string])[];
  /** Linked only after the prop is on the page, so it is there sooner. */
  later?: readonly (readonly [vertex: string, fragment: string])[];
  heal: number;
  rim: number;
  /** Left of this share of the still the page's own copy is not to shine through where the prop ends at the hero's foot. */
  cover?: number;
  play(stage: Stage): P;
  paint(brushes: Brushes): Painter<P>;
  clickAt?(s: SurfaceScene): { x: number; y: number };
}

/** Units 0 to 5 are the kit's, the next one is the table of `nz`. */
const TABLE_UNIT = 6;
const FIRST_UNIT = 7;

/** The kit's `noise` out of a table (`uniform sampler2D uTable`, which own passes may declare too): the same picture, and a shader with many of them opens in half the time. */
export const TABLED = `
float nz(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(uTable,(i+f*f*(3.-2.*f)+.5)/256.,0.).x;}
float fb(vec2 p){return nz(p)*.5+nz(p*2.1+7.)*.3+nz(p*4.3+3.)*.2;}`;

function table(gl: WebGL2RenderingContext): WebGLTexture | null {
  const rng = createRng(77);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + TABLE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 65536 }, () => rng() * 256));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}
const DARK: Light = { from: { x: 0.8, y: 0.3 }, color: [1, 1, 1] };

interface Hands<P> extends Player {
  play: P;
  stage: Stage;
  hand: [number, number, number, number];
  cut: Cut | null;
  waits: boolean;
}

function createHands<P extends OwnPlay>(s: SurfaceScene, rng: Rng, spec: OwnSurfaceSpec<P>): Hands<P> {
  let [clock, stroked] = [0, -9];
  const me = { cut: null, waits: false } as { cut: Cut | null; waits: boolean };
  const stage: Stage = {
    scene: s, rng, bits: new Bits(rng), field: new Field(s.width, s.height, spec.heal, spec.rim), time: new Timeline(), now: () => clock,
    toLetters: (x, y) => (me.cut ? letterDistance(me.cut, s.ink, x, y) : boxDistance(s.ink, x, y)),
    toPeople: (x, y) => (s.people.length > 2 ? outlineDistance(s.people, x, y) : 1e3),
  };
  const play = spec.play(stage);
  const hand: [number, number, number, number] = [0, 0, 0, 0];
  return Object.assign(me, {
    play, stage, hand,
    click: (go, x, y) => play.click(go, x, y),
    stroke: (step) => {
      stroked = clock;
      hand[3] = 1;
      play.stroke(step);
    },
    hover: (p) => {
      [hand[0], hand[1], hand[2]] = [p.x, p.y, Math.min(1, Math.hypot(p.vx, p.vy) / 1600)];
      return play.hover?.(p.x, p.y, p.vx, p.vy) ?? false;
    },
    alone: (turn) => play.alone(turn),
    step: (dt, now) => {
      const gap = Math.max(0, now - clock);
      clock = now;
      stage.bits.skip(Math.max(0, gap - dt));
      stage.time.step(clock);
      const healing = stage.field.step(gap);
      const moving = play.step?.(dt) ?? false;
      stage.bits.step(dt, s.height);
      hand[2] *= Math.exp(-dt * 6);
      if (clock - stroked > 0.15) hand[3] = 0;
      return me.waits || moving || healing || stage.bits.next() < 1e6 || stage.time.next() < 1e6;
    },
  } satisfies Player & { play: P; stage: Stage; hand: [number, number, number, number] });
}

function createView<P extends OwnPlay>(gl: WebGL2RenderingContext, programs: WebGLProgram[], spec: OwnSurfaceSpec<P>, canvas: HTMLCanvasElement): View<SurfaceScene, Hands<P>> {
  const [surface, bits, ...rest] = programs;
  const own = rest.slice(0, spec.passes.length);
  const extra = spec.later ?? [];
  // With reduced motion there is one picture only, so all of them came at once (see runOwnSurface).
  const later = rest.length > own.length ? rest.slice(own.length).map((p) => () => p) : extra.map((pair) => linkQuietly(gl, pair));
  const told = new Set<WebGLProgram>();
  const units = (program: WebGLProgram) => {
    told.add(program);
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, "uTable"), TABLE_UNIT);
    spec.samplers.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), FIRST_UNIT + i));
  };
  const renderer = createRenderer(gl, surface, bits, spec.uniforms);
  const grain = table(gl);
  [surface, ...own].forEach(units);
  const get = (i: number) => {
    const program = later[i]?.() ?? null;
    if (program && !told.has(program)) units(program);
    return program;
  };
  const painter = spec.paint({ gl, programs: own, later: get, unit: (name) => FIRST_UNIT + spec.samplers.indexOf(name) });
  const cover = spec.cover === undefined ? null : document.createElement("div");
  if (cover) canvas.before(cover);
  let light = DARK;
  let cut: Cut | null = null;
  let of: OwnPictures | null = null;
  let ratio = 1;
  return {
    pictures: (p) => {
      if (of === p) return;
      of = p;
      light = lightOf(p.still);
      cut = cutOf(p.logo);
      renderer.pictures({ cut, relief: p.relief, still: p.still, logo: p.logo, light });
    },
    scene: (s, px, hands) => {
      ratio = px;
      hands.cut = cut;
      if (cover) {
        const to = Math.max(0, s.still.left + (spec.cover ?? 0) * s.still.width);
        cover.style.cssText = `position:absolute;z-index:-1;left:${s.corner.x}px;top:${s.corner.y + s.height * 0.7}px;width:${to}px;height:${s.height * 0.3}px;background:linear-gradient(90deg,var(--hero-base) calc(100% - 14px),transparent);`;
      }
      const area: Rect = { left: 0, top: 0, width: s.width, height: s.height };
      renderer.scene(s, area, sunOf(s, light), light, bakeRoom(s.width, s.height, s.texts, s.people));
      if (of) painter.scene?.(s, px, of);
    },
    draw: (hands, clock) => {
      const { play, stage, hand } = hands;
      if (painter.before) {
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        hands.waits = painter.before(play, clock) === true;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      renderer.draw({ time: clock, field: stage.field, bits: stage.bits.list, values: play.values?.() ?? {}, hand }, ratio);
    },
    dispose: () => {
      cover?.remove();
      painter.dispose();
      gl.deleteTexture(grain);
      later.forEach((p) => gl.deleteProgram(p()));
      renderer.dispose();
    },
  };
}

/** Compiles beside the page's work; the answer is null until it is done (and for good if it failed). */
function linkQuietly(gl: WebGL2RenderingContext, pair: readonly [string, string]): () => WebGLProgram | null {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  pair.forEach((source, i) => {
    const shader = gl.createShader(i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  });
  gl.linkProgram(program);
  let done = false;
  return () => {
    done ||= !parallel || gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) === true;
    return done && gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  };
}

/** Distance to the letters, worked out in one go: 480 px wide it takes a few milliseconds. */
function cutOf(logo: ImageBitmap): Cut {
  const w = 480;
  const h = Math.max(1, Math.round((w * logo.height) / logo.width));
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [w, h];
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const alpha = new Uint8ClampedArray(w * h);
  if (ctx) {
    ctx.drawImage(logo, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) alpha[i] = px[i * 4 + 3];
  }
  const work = cutLetters(alpha, w, h);
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
  }
}

/** The main shader of a prop. */
export const surfaceOf = (spec: Pick<OwnSurfaceSpec<never>, "material" | "uniforms" | "samplers">): string =>
  surfaceFragment(TABLED + spec.material, { ...spec.uniforms, ...Object.fromEntries(["uTable", ...spec.samplers].map((n) => [n, "sampler2D"])) });

/** `look`: the class of the canvas (own-surface.module.css). */
export function runOwnSurface<P extends OwnPlay>(layer: HTMLElement, look: string, spec: OwnSurfaceSpec<P>): () => void {
  return runOwn<SurfaceScene, Hands<P>>(layer, look, {
    id: spec.id, picture: spec.picture, people: spec.people, aside: spec.aside, alone: spec.alone, clickAt: spec.clickAt,
    programs: [[SCREEN_VERTEX, surfaceOf(spec)], [BITS_VERTEX, BITS_FRAGMENT], ...spec.passes, ...(prefersReducedMotion() ? (spec.later ?? []) : [])],
    place: (s) => s,
    play: (s, rng) => createHands(s, rng, spec),
    view: (gl, programs, canvas) => createView(gl, programs, spec, canvas),
  });
}

/** An empty texture to paint into, and how to aim at it. */
export function paper(gl: WebGL2RenderingContext, unit: number, w: number, h: number, inside: number, mips: boolean) {
  const texture = gl.createTexture();
  const frame = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, inside, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return {
    aim: () => gl.bindFramebuffer(gl.FRAMEBUFFER, frame),
    /** Its smaller copies, after painting. */
    settle: () => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    },
    dispose: () => {
      gl.deleteFramebuffer(frame);
      gl.deleteTexture(texture);
    },
  };
}
