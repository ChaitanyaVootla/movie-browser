/**
 * "caustics" light: the hero seen from under a moving water surface.
 *
 * Not a light pattern painted over the photo (that always reads as an
 * overlay). Three restrained layers in one pass:
 *   1. The picture itself refracts: the backdrop is redrawn exactly where the
 *      page shows it, displaced by the slope of a slow, smooth water surface
 *      (a few long deep-water waves; a few css px at most) and very slightly
 *      brightened/darkened where that surface focuses or spreads the light.
 *   2. Soft underwater light shafts slanting down from the top edge, wavering
 *      slowly, cool blue-white, added light only, fading with depth.
 *   3. A faint shimmering brightness band near the top (the surface).
 * No line pattern anywhere in the middle of the picture.
 *
 * Technique references (no code copied): refraction as a texture-coordinate
 * offset proportional to the surface gradient, as in Codrops' WebGL
 * distortion / liquid-displacement tutorials (tympanus.net/codrops), and
 * Evan Wallace's WebGL Water write-up (madebyevan.com/webgl-water, MIT);
 * shafts are banded noise along a slanted axis with depth falloff.
 */

import {
  FULLSCREEN_VS,
  createProgram,
  cssRgb,
  fullscreenTriangle,
  getGl2,
  prefersReducedMotion,
  releaseGl,
  rng,
  startFrameLoop,
  uniforms,
  type Rgb3,
} from "./gl";
import type { LayerSettings } from "@/lib/title-looks/types";
import { HERO_SCENE_GLSL, findHeroImage, loadImageTexture, measureHero, type HeroPlacement } from "./placement";
import { causticsTuning, waterActive } from "./settings";

const WAVES = 6;

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
${HERO_SCENE_GLSL}
uniform vec2 uRes;            // css px
uniform float uTime;
uniform float uHasImg;
uniform float uAmp;           // displacement scale (1 = desktop hero)
uniform float uOpacity;
uniform vec3 uTint;
uniform vec4 uWave[${WAVES}]; // kx, ky (rad / css px), amplitude (css px), omega
uniform float uPhase[${WAVES}];
uniform vec3 uRay;            // shaft phases
uniform float uWaveScale;     // look setting "scale": wider shafts
out vec4 outColor;

// The water surface's slope (refraction offset) and its divergence (focus).
void surface(vec2 p, out vec2 offset, out float focus) {
  offset = vec2(0.0);
  focus = 0.0;
  for (int i = 0; i < ${WAVES}; i++) {
    vec4 w = uWave[i];
    float ph = dot(w.xy, p) - w.w * uTime + uPhase[i];
    float k = length(w.xy);
    offset += (w.xy / k) * (w.z * cos(ph));
    focus -= w.z * k * sin(ph);
  }
}

float heroAlpha(vec2 px) {
  vec2 lo = step(uClip.xy, px);
  vec2 hi = step(px, uClip.xy + uClip.zw);
  float inside = lo.x * lo.y * hi.x * hi.y;
  float a = inside * (1.0 - heroFade(px));
  if (uMobile < 0.5) {
    // The desktop hero darkens its bottom edge; leave that to the page.
    a *= 1.0 - smoothstep(0.9, 1.0, (px.y - uClip.y) / uClip.w);
  }
  return a;
}

float band(float x, float freq, float speed, float phase, float sharp) {
  float s = 0.5 + 0.5 * sin(x * freq + uTime * speed + phase + 1.3 * sin(uTime * speed * 0.61 + phase));
  return pow(s, sharp);
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 px = uv * uRes;

  // Depth below the surface: from the top of the picture band.
  float top = uMobile > 0.5 ? uClip.y : 0.0;
  float span = uMobile > 0.5 ? uClip.w : uRes.y;
  float y = clamp((px.y - top) / span, 0.0, 1.0);

  // 2. Light shafts, slanting down-right, wavering, fading with depth.
  float sx = (px.x + px.y * 0.38) / uWaveScale;
  float shafts = band(sx, 0.0092, 0.11, uRay.x, 5.0) * 0.55
    + band(sx, 0.0167, -0.08, uRay.y, 8.0) * 0.35
    + band(sx, 0.0049, 0.05, uRay.z, 4.0) * 0.5;
  shafts *= exp(-y * 2.0) * (0.75 + 0.25 * sin(px.y * 0.012 - uTime * 0.4 + sx * 0.004));

  // 3. The surface: a faint shimmering brightness band along the top.
  float sh = 0.5 + 0.5 * sin(px.x * 0.031 + 2.2 * sin(px.x * 0.009 + uTime * 0.55) + uTime * 0.9);
  float surfaceBand = exp(-y * 7.0) * (0.35 + 0.65 * sh * sh);

  vec3 light = uTint * (shafts * 0.2 + surfaceBand * 0.12) * uOpacity;

  vec3 col = light;
  float a = 0.0;
  if (uHasImg > 0.5) {
    // 1. The picture, refracted.
    vec2 off;
    float focus;
    surface(px, off, focus);
    // Stay inside the picture: an edge pixel never pulls in the page behind it.
    vec2 q = clamp(px + off * uAmp, uClip.xy + 0.5, uClip.xy + uClip.zw - 0.5);
    vec3 img = scene(q, 0.0);
    // Where the surface focuses light the picture is a touch brighter.
    img *= 1.0 + clamp(focus, -1.0, 1.0) * 0.035 * uOpacity;
    a = heroAlpha(px);
    col = img * a + light * (0.6 + 0.4 * dot(img, vec3(0.333)));
  }
  outColor = vec4(col, a);
}`;

export interface CausticsOptions {
  /** Seed for the water surface (e.g. the page path). */
  seed?: number;
  /** 0..1.5, strength of the light (shafts, surface band, focus). */
  opacity?: number;
  /** Called once the first frame is on the canvas. */
  onReady?: () => void;
  /**
   * CORS-enabled backdrop URL to refract. Without it the hero's own backdrop
   * <img> URL is tried (CORS permitting); failing both, only the light shows.
   */
  backdropSrc?: string | null;
  /** A look's layer settings (intensity, speed, scale, seed); undefined = today's tuning. */
  settings?: LayerSettings;
}

/**
 * Run the underwater view on a canvas sized by CSS (absolutely positioned
 * over the hero). Returns a stop function, or null when WebGL2 is unavailable.
 */
export function startCaustics(canvas: HTMLCanvasElement, options: CausticsOptions = {}): (() => void) | null {
  // Intensity 0: draw nothing, take no GL context.
  if (!waterActive(options.settings)) return null;
  const gl = getGl2(canvas);
  if (!gl) return null;
  let prog: WebGLProgram;
  try {
    prog = createProgram(gl, FULLSCREEN_VS, FS);
  } catch (error: unknown) {
    void error;
    releaseGl(gl);
    return null;
  }
  const u = uniforms(gl, prog, [
    "uImg", "uContent", "uClip", "uBase", "uMobile", "uRes", "uTime", "uHasImg", "uAmp", "uOpacity", "uTint",
    "uWave", "uPhase", "uRay", "uWaveScale",
  ] as const);
  const tri = fullscreenTriangle(gl);

  // --- the water surface: long, slow deep-water waves; a few px of slope ---
  const tune = causticsTuning(options.settings);
  const rand = rng(tune.seed ?? options.seed ?? 7);
  const waveData = new Float32Array(WAVES * 4);
  const phases = new Float32Array(WAVES);
  const prevailing = rand() * Math.PI * 2;
  for (let i = 0; i < WAVES; i++) {
    const long = i < 4;
    const dir = prevailing + (rand() - 0.5) * (long ? 1.6 : 3.2);
    const lambda = (long ? 380 + rand() * 520 : 170 + rand() * 90) * tune.waveScale; // css px
    const k = (Math.PI * 2) / lambda;
    const amp = long ? 1.1 + rand() * 0.9 : 0.35 + rand() * 0.3; // css px of offset
    const period = long ? 7 + rand() * 7 : 4 + rand() * 3; // seconds
    waveData.set([Math.cos(dir) * k, Math.sin(dir) * k, amp, (Math.PI * 2) / period], i * 4);
    phases[i] = rand() * Math.PI * 2;
  }
  const rayPhases: Rgb3 = [rand() * 6.28, rand() * 6.28, rand() * 6.28];

  const imgTex = gl.createTexture();
  let imgW = 0;
  let imgH = 0;
  let place: HeroPlacement = measureHero(canvas, 16 / 9, options.backdropSrc);
  let base: Rgb3 = [0.03, 0.03, 0.04];
  let tint: Rgb3 = [0.75, 0.88, 1];

  const readColors = () => {
    const s = cssRgb(canvas, "--title-secondary-rgb", [150, 200, 240]);
    const mx = Math.max(s[0], s[1], s[2], 1);
    // Cool blue-white, nudged a little toward the title's second color.
    const cool: Rgb3 = [0.72, 0.87, 1];
    tint = [0, 1, 2].map((i) => cool[i] * 0.85 + (s[i] / mx) * 0.15) as Rgb3;
    const b = cssRgb(canvas, "--hero-base-rgb", [8, 8, 10]);
    base = [b[0] / 255, b[1] / 255, b[2] / 255];
  };

  const resize = () => {
    place = measureHero(canvas, imgW && imgH ? imgW / imgH : 16 / 9, options.backdropSrc);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    // The refracted photo replaces the real one, so it must not look softer:
    // render up to the texture's own density, never more (1280px art on a
    // ~960px hero = 1.33x), and never above DPR 1.5.
    const texDensity = imgW ? imgW / Math.max(1, place.content.w) : 1;
    const scale = Math.max(0.75, Math.min(dpr, texDensity, 2200 / place.w));
    canvas.width = Math.max(2, Math.round(place.w * scale));
    canvas.height = Math.max(2, Math.round(place.h * scale));
    readColors();
  };

  const opacity = (options.opacity ?? 1) * tune.light;
  let hasImg = false;

  const draw = (t: number) => {
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, imgTex);
    gl.uniform1i(u.uImg, 0);
    gl.uniform4f(u.uContent, place.content.x, place.content.y, place.content.w, place.content.h);
    gl.uniform4f(u.uClip, place.clip.x, place.clip.y, place.clip.w, place.clip.h);
    gl.uniform3f(u.uBase, base[0], base[1], base[2]);
    gl.uniform1f(u.uMobile, place.mobile ? 1 : 0);
    gl.uniform2f(u.uRes, place.w, place.h);
    gl.uniform1f(u.uTime, t * tune.timeScale);
    gl.uniform1f(u.uHasImg, hasImg ? 1 : 0);
    // Smaller heroes (phones) move proportionally less.
    gl.uniform1f(u.uAmp, Math.max(0.5, Math.min(1, place.clip.h / 540)) * tune.displace);
    gl.uniform1f(u.uOpacity, opacity);
    gl.uniform3f(u.uTint, tint[0], tint[1], tint[2]);
    gl.uniform4fv(u.uWave, waveData);
    gl.uniform1fv(u.uPhase, phases);
    gl.uniform3f(u.uRay, rayPhases[0], rayPhases[1], rayPhases[2]);
    gl.uniform1f(u.uWaveScale, tune.waveScale);
    gl.bindVertexArray(tri.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };

  resize();
  const still = prefersReducedMotion();
  let frameN = 0;
  const loop = startFrameLoop(
    canvas,
    30,
    (t) => {
      // The hero image can move (fonts, late layout): re-measure now and then.
      if (++frameN % 60 === 0) resize();
      draw(t);
    },
    { still, startTime: rand() * 40 },
  );

  let stopped = false;
  let ready = false;
  const markReady = () => {
    if (ready || stopped) return;
    ready = true;
    loop.poke();
    options.onReady?.();
  };
  const heroImg = findHeroImage(canvas, options.backdropSrc);
  const imgSrc = options.backdropSrc || heroImg?.currentSrc || heroImg?.src || "";
  const cancelLoad = imgSrc
    ? loadImageTexture(gl, imgTex, imgSrc, (size) => {
        if (stopped) return;
        if (size) {
          imgW = size.w;
          imgH = size.h;
          hasImg = true;
          resize();
        }
        markReady();
      })
    : () => {};
  if (!imgSrc) markReady();

  const ro = new ResizeObserver(() => {
    resize();
    loop.poke();
  });
  ro.observe(canvas);

  const onLost = (e: Event) => {
    e.preventDefault();
    loop.stop();
    canvas.style.visibility = "hidden";
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return () => {
    if (stopped) return;
    stopped = true;
    cancelLoad();
    loop.stop();
    ro.disconnect();
    canvas.removeEventListener("webglcontextlost", onLost);
    if (!gl.isContextLost()) {
      gl.deleteTexture(imgTex);
      gl.deleteProgram(prog);
      gl.deleteBuffer(tri.buf);
      gl.deleteVertexArray(tri.vao);
    }
    releaseGl(gl);
  };
}
