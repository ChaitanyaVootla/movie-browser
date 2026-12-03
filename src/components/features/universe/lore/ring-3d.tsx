"use client";

import { useEffect, useRef } from "react";
import { INSCRIPTION_FONT, INSCRIPTION_INNER, INSCRIPTION_OUTER } from "./inscription";
import styles from "./lore.module.css";

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/**
 * A gold band, ray-marched: a torus with a flattened cross-section, lit by a
 * faked studio environment, with the Ring verse glowing on it: the first line
 * round the outside of the band, the second round the inside. The lettering is a
 * texture set in Tengwar (see inscription.ts); until it has loaded, or if the
 * font cannot load, procedural strokes stand in.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uTilt;
uniform float uHeat;
uniform sampler2D uInscription;
uniform float uHasText;

const float R = 1.0;      // ring radius
const float T = 0.115;    // band thickness
const float TALL = 0.52;  // < 1 stretches the band along the ring's axis

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Seen from above and to one side, never face-on: a flat-on ring reads as a
// circle, and it is the band's height and inner wall that make it an object.
vec3 toRing(vec3 p) {
  p.xz *= rot(0.62 + uTilt.x * 0.5 + sin(uTime * 0.3) * 0.2);
  p.yz *= rot(1.5708 - 0.6 + uTilt.y * 0.4);
  p.xz *= rot(uTime * 0.25);
  return p;
}

float ringDist(vec3 q) {
  vec2 c = vec2(length(q.xz) - R, q.y * TALL);
  return (length(c) - T) * 0.8;
}

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// Flowing script along the band: a wavering main stroke with marks above and below.
float script(float along, float across) {
  float u = along * 15.0;
  float v = across * 9.5;
  float cell = floor(u);
  float f = fract(u) - 0.5;
  float seed = hash(cell);
  float stroke = abs(v - 0.34 * sin(u * 1.9 + seed * 6.28));
  float glyph = smoothstep(0.16, 0.02, stroke);
  float stem = smoothstep(0.09, 0.01, abs(f + (seed - 0.5) * 0.4)) *
               smoothstep(0.75, 0.2, abs(v - (seed - 0.5) * 0.6));
  float dotAbove = smoothstep(0.12, 0.02, length(vec2(f, v - 0.78 * sign(seed - 0.45)))) * step(0.35, seed);
  return clamp(glyph * 0.75 + stem * 0.9 + dotAbove, 0.0, 1.0) * smoothstep(1.15, 0.85, abs(v));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  vec3 ro = vec3(0.0, 0.0, 4.5);
  vec3 rd = normalize(vec3(uv, -1.45));

  float t = 0.0;
  float nearest = 10.0;
  bool hit = false;
  vec3 q;
  for (int i = 0; i < 72; i++) {
    q = toRing(ro + rd * t);
    float d = ringDist(q);
    nearest = min(nearest, d);
    if (d < 0.0012) { hit = true; break; }
    t += d;
    if (t > 9.0) break;
  }

  float heat = clamp(uHeat, 0.0, 1.0);
  vec3 ember = vec3(1.0, 0.42, 0.08);
  // Light spilling off the ring, stronger as it heats.
  float halo = exp(-nearest * 5.5) * (0.02 + heat * 0.45);
  vec3 col = ember * halo;
  float alpha = clamp(halo * 1.3, 0.0, 1.0);

  if (hit) {
    vec2 e = vec2(0.0015, 0.0);
    vec3 p = ro + rd * t;
    vec3 n = normalize(vec3(
      ringDist(toRing(p + e.xyy)) - ringDist(toRing(p - e.xyy)),
      ringDist(toRing(p + e.yxy)) - ringDist(toRing(p - e.yxy)),
      ringDist(toRing(p + e.yyx)) - ringDist(toRing(p - e.yyx))));
    vec3 r = reflect(rd, n);

    // One low, warm light, as on the page around it: firelight from below and in
    // front. Most of the band falls into shadow; the light catches its rims. (It
    // was a bright studio, and the ring read as a lamp beside the lettering.)
    vec3 key = normalize(vec3(-0.25, -0.62, 0.74));
    float facing = clamp(dot(r, key), 0.0, 1.0);
    float broad = pow(clamp(dot(r, key) * 0.5 + 0.5, 0.0, 1.0), 3.0);
    float rim = pow(facing, 7.0);
    // A faint fill from above keeps the whole band reading as gold in the dark.
    float fill = pow(clamp(dot(r, normalize(vec3(0.3, 0.7, 0.65))) * 0.5 + 0.5, 0.0, 1.0), 2.0);
    vec3 env = vec3(0.05, 0.034, 0.014) + vec3(1.0, 0.72, 0.36) * broad * 0.85 +
               vec3(1.0, 0.84, 0.54) * rim * 1.15 + vec3(0.9, 0.72, 0.42) * fill * 0.32;
    vec3 gold = vec3(0.95, 0.70, 0.31);
    float fresnel = pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 3.0);
    vec3 surface = gold * env + vec3(1.0, 0.82, 0.52) * fresnel * 0.22;
    surface += vec3(1.0, 0.90, 0.70) * pow(facing, 64.0) * 0.75;

    // Script on the outer and inner faces, lit from within.
    float around = atan(q.z, q.x);
    float face = smoothstep(0.02, 0.07, abs(length(q.xz) - R));
    float outside = step(R, length(q.xz));
    float turn = around / 6.28318 + 0.5;
    // Mirrored on the outside so both lines read left to right from where you stand.
    float along = mix(turn, 1.0 - turn, outside);
    float across = clamp(0.5 - q.y / 0.36, 0.0, 1.0);
    // The strip holds two rows: outside line on top, inside line below.
    vec2 tuv = vec2(along, mix(0.5, 0.0, outside) + across * 0.5);
    float inked = texture2D(uInscription, tuv).a;
    // The same lettering read from a coarse mip level: a soft bloom round each stroke.
    float bloom = texture2D(uInscription, tuv, 3.2).a;
    float letters = mix(script(around, q.y), inked, uHasText) * face;
    float glowAround = bloom * uHasText * face;
    // Cold, the band is plain gold with nothing on it. Heat brings the letters
    // up unevenly round the band, the way fire would: dull red first, then
    // orange, then yellow-white at the core of each stroke.
    float uneven = 0.5 + 0.5 * sin(around * 3.0 + 1.7) * sin(around * 7.0 + 0.4);
    // The verse is always faintly alight (the films show it as metal glowing from
    // within); heat from the pointer or the scroll brings it up to full fire.
    float lit = smoothstep(uneven * 0.3, uneven * 0.3 + 0.5, max(heat, 0.34));
    // Brighter where the page's one low light falls on the band.
    float litSide = 0.55 + 0.9 * broad;
    vec3 hot = mix(vec3(0.72, 0.07, 0.0), vec3(1.0, 0.46, 0.05), smoothstep(0.0, 0.55, lit));
    hot = mix(hot, vec3(1.0, 0.94, 0.66), smoothstep(0.55, 1.0, lit));
    float flicker = 0.92 + 0.08 * sin(uTime * 5.0 + around * 9.0);
    surface = mix(surface, surface * vec3(1.0, 0.8, 0.6), heat * 0.22);
    surface += vec3(1.0, 0.36, 0.04) * glowAround * lit * 0.85 * litSide;
    surface += hot * letters * lit * (1.1 + 2.4 * lit) * flicker * litSide;

    col = surface;
    alpha = 1.0;
  }

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const STRIP_WIDTH = 2048;
const STRIP_HEIGHT = 256;

/**
 * The verse on a strip, one line per row, stretched to run once round the band.
 *
 * Set in Alcarin Tengwar (OFL), an upright book hand, and shaped here into the
 * tall, slender, slanted hand of the films' inscription: stretched to 1.8 times
 * its height, leaned hard to the right, and thinned by erasing a hairline
 * round every stroke, which also sharpens the terminals. Only the font's own
 * glyphs are used; nothing is traced from the films' artwork.
 */
function paintInscription(family: string): HTMLCanvasElement | null {
  const strip = document.createElement("canvas");
  strip.width = STRIP_WIDTH;
  strip.height = STRIP_HEIGHT;
  const ctx = strip.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  // A small gap is left where each line meets its own beginning.
  const usable = STRIP_WIDTH * 0.96;
  // Orientation was checked with Latin test text: both rows come out upright and
  // reading left to right, outside and inside.
  const rows = [INSCRIPTION_OUTER, INSCRIPTION_INNER];
  rows.forEach((text, row) => {
    ctx.font = `64px "${family}"`;
    const width = ctx.measureText(text).width || 1;
    ctx.save();
    ctx.translate((STRIP_WIDTH - usable) / 2, row * (STRIP_HEIGHT / 2) + STRIP_HEIGHT / 4);
    // Tall: the row is 128px high and the em box 115 of it, so no stroke reaches the other row.
    ctx.scale(usable / width, 1.8);
    // Lean the letters like the hand on the Ring (the font itself is upright).
    ctx.transform(1, 0, -0.62, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillText(text, 0, 0);
    // Slender, sharp strokes: erase a hairline round every one.
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 1.1;
    ctx.lineJoin = "miter";
    ctx.strokeStyle = "#000";
    ctx.strokeText(text, 0, 0);
    ctx.restore();
  });
  return strip;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/**
 * The One Ring as a lit 3D object. It leans toward the pointer. Cold, it is plain
 * gold; bring the pointer to it (or start scrolling) and the verse heats into
 * view, quickly, then cools slowly once the pointer leaves.
 *
 * Enhancement only: the parent draws a flat CSS band, and this canvas marks the
 * parent `data-gl="on"` once a first frame has rendered, which hides that band.
 * No WebGL (or a shader that will not compile) leaves the CSS band in place.
 */
export function Ring3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true });
    if (!gl) return;

    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) return;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uTilt = gl.getUniformLocation(program, "uTilt");
    const uHeat = gl.getUniformLocation(program, "uHeat");
    const uHasText = gl.getUniformLocation(program, "uHasText");
    gl.uniform1i(gl.getUniformLocation(program, "uInscription"), 0);
    gl.uniform1f(uHasText, 0);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let tiltX = 0;
    let tiltY = 0;
    let targetX = 0;
    let targetY = 0;
    let heat = 0;
    let targetHeat = 0;
    let visible = true;
    let frame = 0;
    let disposed = false;
    let marked = false;

    function resize() {
      if (!canvas || !gl) return;
      const box = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(box.width * dpr));
      const height = Math.max(1, Math.round(box.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    }

    function draw(now: number) {
      if (disposed || !gl || !canvas || !host) return;
      if (!reduced) frame = window.requestAnimationFrame(draw);
      if (!visible) return;
      resize();
      tiltX += (targetX - tiltX) * 0.06;
      tiltY += (targetY - tiltY) * 0.06;
      heat += (targetHeat - heat) * (targetHeat > heat ? 0.04 : 0.011);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduced ? 0 : now / 1000);
      gl.uniform2f(uTilt, tiltX, tiltY);
      gl.uniform1f(uHeat, heat);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!marked) {
        marked = true;
        host.dataset.gl = "on";
      }
    }

    function onPointer(event: PointerEvent) {
      const box = canvas!.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      targetX = Math.max(-1, Math.min(1, (event.clientX - cx) / (window.innerWidth / 2)));
      targetY = Math.max(-1, Math.min(1, (event.clientY - cy) / (window.innerHeight / 2)));
      const reach = Math.hypot(event.clientX - cx, event.clientY - cy) / Math.max(box.width, 1);
      pointerHeat = Math.max(0, Math.min(1, 1.4 - reach * 1.7));
      updateHeat();
    }
    let pointerHeat = 0;
    function updateHeat() {
      const scrolled = Math.min(1, window.scrollY / (window.innerHeight * 0.5));
      targetHeat = Math.min(1, pointerHeat * 1.1 + scrolled * 0.55);
    }

    // The real lettering. It arrives a moment after the ring; the strokes cover the gap.
    const tengwar = new FontFace(INSCRIPTION_FONT.family, `url(${INSCRIPTION_FONT.url})`);
    void tengwar
      .load()
      .then((loaded) => {
        if (disposed) return;
        document.fonts.add(loaded);
        const strip = paintInscription(INSCRIPTION_FONT.family);
        if (!strip) return;
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1f(uHasText, 1);
        // With reduced motion the ring is drawn once, so draw it again with the text.
        if (reduced) frame = window.requestAnimationFrame(draw);
      })
      .catch(() => {
        // No font: the procedural strokes stay.
      });

    const observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    observer.observe(canvas);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", updateHeat, { passive: true });
    window.addEventListener("resize", resize);
    frame = window.requestAnimationFrame(draw);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", updateHeat);
      window.removeEventListener("resize", resize);
      delete host.dataset.gl;
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.ringCanvas} aria-hidden="true" />;
}
