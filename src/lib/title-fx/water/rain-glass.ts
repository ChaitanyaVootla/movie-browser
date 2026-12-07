/**
 * Rain on glass: the hero seen through a rain-spotted window.
 *
 * The scene itself stays sharp and readable. Only inside each drop does the
 * GL pass redraw the hero's backdrop (exactly where the page shows it):
 * every drop is a small lens with an inverted, minified, sharp view of the
 * scene behind it, a dark rim, a small highlight and a bright lower edge.
 * Between drops there is at most a very light haze, wiped clear along the
 * paths of sliding drops. Drop shapes and motion come from rain-sim.ts.
 *
 * The layer fades out before the hero's text column, and it reproduces the
 * hero's own fade into --hero-base, so refracted picture never shows where
 * the page shows none.
 */

import {
  FULLSCREEN_VS,
  createProgram,
  cssRgb,
  fullscreenTriangle,
  getGl2,
  prefersReducedMotion,
  releaseGl,
  startFrameLoop,
  uniforms,
  type Rgb3,
} from "./gl";
import { HERO_SCENE_GLSL, loadImageTexture, measureHero, samePlacement, type HeroPlacement } from "./placement";
import type { LayerSettings } from "@/lib/title-looks/types";
import { createRainSim, type RainRegion } from "./rain-sim";
import { rainTuning, waterActive } from "./settings";

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
${HERO_SCENE_GLSL}
uniform sampler2D uWater;
uniform sampler2D uWipe;
uniform vec2 uRes;       // css px
uniform float uMaxR;
uniform float uLens;
uniform float uHaze;
uniform float uOpacity;  // look setting "intensity" up to 1
out vec4 outColor;

float glassMask(vec2 px) {
  if (uMobile > 0.5) {
    float v = (px.y - uClip.y) / uClip.w;
    return (1.0 - smoothstep(0.55, 0.97, v)) * step(0.0, v);
  }
  float e = (px.x - uClip.x) / uClip.z;
  return smoothstep(0.12, 0.36, e);
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 px = uv * uRes;
  float m = glassMask(px);
  if (m <= 0.002) { outColor = vec4(0.0); return; }

  // A barely-there haze on the pane (premultiplied), wiped along trails.
  float wiped = smoothstep(0.05, 0.8, texture(uWipe, uv).r);
  float haze = uHaze * (1.0 - wiped);
  vec4 col = vec4(vec3(0.62, 0.66, 0.7) * haze, haze);

  vec4 w = texture(uWater, uv);
  if (w.a > 0.01) {
    vec2 n = w.rg * 2.0 - 1.0;
    float r = w.b * uMaxR;
    float d2 = clamp(dot(n, n), 0.0, 1.0);
    float dn = sqrt(d2);
    float h = sqrt(1.0 - d2);
    // A lens: the drop shows the scene around it, inverted and minified.
    vec3 inner = scene(px - n * r * (1.0 + uLens), 0.0);
    float il = dot(inner, vec3(0.299, 0.587, 0.114));
    vec3 drop = mix(vec3(il), inner, 1.06) * 1.05 + vec3(0.012);
    // Dark rim (total internal reflection), heavier on the upper side.
    float rim = smoothstep(0.6, 1.0, dn);
    drop *= 1.0 - rim * (0.55 + 0.3 * clamp(-n.y, 0.0, 1.0));
    vec3 N = normalize(vec3(n * 1.6, h));
    float spec = pow(max(dot(N, normalize(vec3(-0.35, -0.6, 0.72))), 0.0), 48.0);
    drop += vec3(spec * 0.8);
    // Light focused through the drop: a bright crescent along its lower inside edge.
    float cres = smoothstep(0.5, 0.86, dn) * (1.0 - smoothstep(0.92, 1.0, dn)) * smoothstep(0.2, 0.9, n.y);
    drop += scene(px, 0.0) * cres * 0.5 + vec3(cres * 0.04);
    float cover = smoothstep(0.25, 0.7, w.a);
    col = mix(col, vec4(drop, 1.0), cover);
  }
  outColor = col * (m * uOpacity);
}`;

export interface RainGlassOptions {
  seed?: number;
  /** Called once the first frame with the backdrop is on the canvas. */
  onReady?: () => void;
  /** A look's layer settings (intensity, speed, scale, seed); undefined = today's tuning. */
  settings?: LayerSettings;
}

/**
 * Run rain on glass over the hero. `src` must be CORS-enabled. Returns a stop
 * function, or null when WebGL2 is unavailable.
 */
export function startRainGlass(canvas: HTMLCanvasElement, src: string, options: RainGlassOptions = {}): (() => void) | null {
  // No picture to refract, or intensity 0: draw nothing, take no GL context.
  if (!src || !waterActive(options.settings)) return null;
  const tune = rainTuning(options.settings);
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
    "uImg", "uWater", "uWipe", "uRes", "uContent", "uClip", "uBase", "uMobile", "uMaxR", "uLens", "uHaze", "uOpacity",
  ] as const);
  const tri = fullscreenTriangle(gl);
  const sim = createRainSim(tune.seed ?? options.seed ?? 1);

  const mkTex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const imgTex = mkTex();
  const waterTex = mkTex();
  const wipeTex = mkTex();
  let imgW = 0;
  let imgH = 0;

  let place: HeroPlacement = measureHero(canvas, 16 / 9, src);
  let base: Rgb3 = [0.03, 0.03, 0.04];
  const measure = (): boolean => {
    const next = measureHero(canvas, imgW && imgH ? imgW / imgH : 16 / 9, src);
    const changed = !samePlacement(next, place);
    place = next;
    const b = cssRgb(canvas, "--hero-base-rgb", [8, 8, 10]);
    base = [b[0] / 255, b[1] / 255, b[2] / 255];
    return changed;
  };

  const region = (): RainRegion => {
    const { clip, w, h, mobile } = place;
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    if (mobile) {
      return {
        weight: (_x, y) => {
          const v = (y - clip.y) / clip.h;
          return v < 0 ? 0 : 1 - smooth(0.55, 0.97, v);
        },
        x0: 0, y0: clip.y, x1: w, y1: clip.y + clip.h * 0.97,
      };
    }
    return {
      weight: (x) => smooth(0.12, 0.36, (x - clip.x) / clip.w),
      x0: clip.x + clip.w * 0.12, y0: -10, x1: w, y1: h,
    };
  };

  const resize = () => {
    measure();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const scale = Math.min(0.75 * dpr, 1300 / place.w);
    canvas.width = Math.max(2, Math.round(place.w * scale));
    canvas.height = Math.max(2, Math.round(place.h * scale));
    // Drops are sized for a ~540px hero; smaller heroes (phones, cards) get smaller water.
    sim.resize(place.w, place.h, scale, region(), Math.max(0.6, Math.min(1, Math.sqrt(place.clip.h / 540))) * tune.size, tune.amount);
  };

  const draw = (dt: number) => {
    if (gl.isContextLost() || !imgW) return;
    if (dt > 0) sim.step(dt * tune.timeScale);
    sim.render();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, waterTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sim.map);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, wipeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sim.wipe);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, imgTex);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform1i(u.uImg, 0);
    gl.uniform1i(u.uWater, 1);
    gl.uniform1i(u.uWipe, 2);
    gl.uniform2f(u.uRes, place.w, place.h);
    gl.uniform4f(u.uContent, place.content.x, place.content.y, place.content.w, place.content.h);
    gl.uniform4f(u.uClip, place.clip.x, place.clip.y, place.clip.w, place.clip.h);
    gl.uniform3f(u.uBase, base[0], base[1], base[2]);
    gl.uniform1f(u.uMobile, place.mobile ? 1 : 0);
    gl.uniform1f(u.uMaxR, sim.maxR);
    gl.uniform1f(u.uLens, tune.lens);
    gl.uniform1f(u.uHaze, tune.haze);
    gl.uniform1f(u.uOpacity, tune.opacity);
    gl.bindVertexArray(tri.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };

  const still = prefersReducedMotion();
  let frameN = 0;
  const loop = startFrameLoop(
    canvas,
    30,
    (_t, dt) => {
      // The hero image can move (fonts, late layout): re-measure now and then.
      if (++frameN % 45 === 0 && measure()) resize();
      draw(dt);
    },
    { still },
  );

  let stopped = false;
  const cancelLoad = loadImageTexture(gl, imgTex, src, (size) => {
    if (stopped) return;
    if (!size) {
      canvas.style.visibility = "hidden";
      return;
    }
    imgW = size.w;
    imgH = size.h;
    resize();
    loop.poke();
    options.onReady?.();
  });

  resize();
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
      gl.deleteProgram(prog);
      gl.deleteTexture(imgTex);
      gl.deleteTexture(waterTex);
      gl.deleteTexture(wipeTex);
      gl.deleteBuffer(tri.buf);
      gl.deleteVertexArray(tri.vao);
    }
    releaseGl(gl);
  };
}
