/**
 * Where the hero shows its backdrop, so the water effects can sample the same
 * picture at the same place. Shared by rain-glass (refraction) and caustics
 * (light follows the picture's own brightness).
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HeroPlacement {
  /** The canvas box, css px. */
  w: number;
  h: number;
  /** Phone layout: the image is a full-width band on top. */
  mobile: boolean;
  /** The visible image element, relative to the canvas. */
  clip: Rect;
  /** The drawn picture (after object-fit), relative to the canvas. */
  content: Rect;
}

function parsePos(v: string | undefined, fallback: number): number {
  if (!v) return fallback;
  if (v.endsWith("%")) return Number.parseFloat(v) / 100;
  if (v === "left" || v === "top") return 0;
  if (v === "right" || v === "bottom") return 1;
  if (v === "center") return 0.5;
  return fallback;
}

/** The hero's own backdrop <img> near the canvas (the visible one), if any. */
export function findHeroImage(canvas: HTMLCanvasElement, src?: string | null): HTMLImageElement | null {
  const scope = canvas.closest("section") ?? canvas.closest("[data-title-fx]")?.parentElement ?? null;
  if (!scope) return null;
  const visible = (el: HTMLImageElement) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  for (const el of Array.from(scope.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")))
    if (visible(el)) return el;
  if (src)
    for (const el of Array.from(scope.querySelectorAll<HTMLImageElement>("img")))
      if ((el.currentSrc === src || el.src === src) && visible(el)) return el;
  return null;
}

/** Measure the hero picture relative to the canvas. `aspect` = picture w / h. */
export function measureHero(canvas: HTMLCanvasElement, aspect: number, src?: string | null): HeroPlacement {
  const cr = canvas.getBoundingClientRect();
  const w = Math.max(1, cr.width);
  const h = Math.max(1, cr.height);
  const el = findHeroImage(canvas, src);
  if (el) {
    const r = el.getBoundingClientRect();
    const clip: Rect = { x: r.left - cr.left, y: r.top - cr.top, w: r.width, h: r.height };
    const mobile = r.width >= w * 0.97;
    const cs = getComputedStyle(el);
    if (cs.objectFit === "cover" || cs.objectFit === "contain") {
      const ch = cs.objectFit === "cover" ? Math.max(r.width / aspect, r.height) : Math.min(r.width / aspect, r.height);
      const cw = ch * aspect;
      const [px, py] = cs.objectPosition.split(/\s+/);
      return {
        w, h, mobile, clip,
        content: { x: clip.x + (r.width - cw) * parsePos(px, 0.5), y: clip.y + (r.height - ch) * parsePos(py, 0.5), w: cw, h: ch },
      };
    }
    return { w, h, mobile, clip, content: { ...clip } };
  }
  // The hero's own layout: desktop = height-fitted, right-anchored;
  // phone = full width 16:9 at the top, cover, 20% from the top.
  if (w < 768 && h > w * 0.75) {
    const clip: Rect = { x: 0, y: 0, w, h: (w * 9) / 16 };
    const ch = Math.max(clip.h, w / aspect);
    return { w, h, mobile: true, clip, content: { x: (w - ch * aspect) / 2, y: (clip.h - ch) * 0.2, w: ch * aspect, h: ch } };
  }
  const iw = h * aspect;
  const clip: Rect = { x: w - iw, y: 0, w: iw, h };
  return { w, h, mobile: false, clip, content: { ...clip } };
}

export function samePlacement(a: HeroPlacement, b: HeroPlacement): boolean {
  return (
    a.w === b.w && a.h === b.h && a.mobile === b.mobile &&
    Math.abs(a.clip.x - b.clip.x) + Math.abs(a.clip.y - b.clip.y) + Math.abs(a.clip.w - b.clip.w) + Math.abs(a.clip.h - b.clip.h) <= 0.5
  );
}

/**
 * GLSL: the hero picture at a css-px point, with the hero's own fade into
 * uBase (left edge on desktop, bottom and top scrim on phones).
 * Needs uniforms uImg, uContent, uClip, uBase, uMobile.
 */
export const HERO_SCENE_GLSL = `
uniform sampler2D uImg;
uniform vec4 uContent;
uniform vec4 uClip;
uniform vec3 uBase;
uniform float uMobile;

float heroFade(vec2 px) {
  if (uMobile > 0.5) {
    float b = (uClip.y + uClip.w - px.y) / 112.0;
    float f = b < 0.2 ? mix(1.0, 0.95, b / 0.2)
      : b < 0.45 ? mix(0.95, 0.7, (b - 0.2) / 0.25)
      : b < 0.7 ? mix(0.7, 0.3, (b - 0.45) / 0.25)
      : mix(0.3, 0.0, clamp((b - 0.7) / 0.3, 0.0, 1.0));
    float t = clamp((px.y - uClip.y) / 72.0, 0.0, 1.0);
    return max(f, (1.0 - t) * (1.0 - t) * 0.9);
  }
  float e = (px.x - uClip.x) / uClip.z;
  return e < 0.03 ? mix(1.0, 0.9, e / 0.03)
    : e < 0.08 ? mix(0.9, 0.7, (e - 0.03) / 0.05)
    : e < 0.15 ? mix(0.7, 0.4, (e - 0.08) / 0.07)
    : e < 0.25 ? mix(0.4, 0.15, (e - 0.15) / 0.1)
    : mix(0.15, 0.0, clamp((e - 0.25) / 0.1, 0.0, 1.0));
}

vec3 scene(vec2 px, float lod) {
  vec2 iuv = (px - uContent.xy) / uContent.zw;
  vec3 c = textureLod(uImg, clamp(iuv, vec2(0.001), vec2(0.999)), lod).rgb;
  vec2 lo = step(uClip.xy, px);
  vec2 hi = step(px, uClip.xy + uClip.zw);
  float inside = lo.x * lo.y * hi.x * hi.y;
  c = mix(c, uBase, heroFade(px));
  return mix(uBase, c, inside);
}
`;

/** Load a CORS image into a mipmapped texture. Calls back with its size, or null on failure. */
export function loadImageTexture(
  gl: WebGL2RenderingContext,
  tex: WebGLTexture | null,
  src: string,
  done: (size: { w: number; h: number } | null) => void,
): () => void {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  let live = true;
  img.onload = () => {
    if (!live || gl.isContextLost()) return;
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      done({ w: img.naturalWidth, h: img.naturalHeight });
    } catch (error: unknown) {
      // A tainted (non-CORS) image throws here: run without it.
      void error;
      done(null);
    }
  };
  img.onerror = () => {
    if (live) done(null);
  };
  img.src = src;
  return () => {
    live = false;
    img.onload = null;
    img.onerror = null;
  };
}
