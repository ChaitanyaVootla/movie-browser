/**
 * The throne answers: a canvas that lies on the photo, under the page's own fades. The dragon's eyes
 * in it flare, narrow and follow the raven, and red light runs up the blades; on some goes the whole
 * picture turns cold. Drawn only while one of these is on.
 */
import { clamp, lerp, type Point } from "../kit/geometry";
import { loadReadableCopy } from "../kit/logo-pixels";
import { stepSpring, type Spring } from "../kit/physics";
import { createPictureCanvas, fromPicture, rasterMask, toPicture, type PictureView } from "../kit/picture";
import { bladeShape, EYES, PHOTO_SIZE } from "./blades";
import type { Vec4 } from "./gl-raven";
import { jerk } from "./motion";

const VERT = `#version 300 es
precision highp float;
uniform vec4 uCrop; layout(location=0) in vec2 aAt; out vec2 vAt;
void main(){vAt=mix(uCrop.xy,uCrop.zw,aAt)*vec2(1280.,720.);gl_Position=vec4(aAt.x*2.-1.,1.-aAt.y*2.,0.,1.);}
`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uPhoto; uniform sampler2D uBlades;
uniform vec4 uEyes[2];   // middle x, y, half width, half height (picture px)
uniform vec4 uGaze;      // how far the eyes turn x, y (px); open 0..1; flare
uniform vec4 uWave;      // reach (px from the dragon's brow), strength, second reach, strength
uniform vec2 uCold;      // cold 0..1, time
in vec2 vAt; out vec4 outColor;
float hash(float n){return fract(sin(n*91.7)*4373.1);}
vec3 photo(vec2 p){return texture(uPhoto,p/vec2(1280.,720.)).rgb;}
float light(vec3 c){return dot(c,vec3(.3,.5,.2));}
/** Light climbing the blades: each has its own pace; the front is hot and leaves a glow. */
float climb(float reach,float r,float lane){float d=(reach*(.86+.28*lane)-r)/90.;return d<0.?exp(-d*d*9.):exp(-d*.95);}
void main(){
 vec2 p=vAt;vec3 c=photo(p);float patchA=0.;
 for(int i=0;i<2;i++){
  vec4 e=uEyes[i];vec2 d=p-e.xy;float far=length(d/e.zw);
  if(far<2.6){
   // The lids close over it, and what is between them turns.
   float h=e.w*uGaze.z,s=abs(d.y),to=s<h?s/uGaze.z:mix(e.w,e.w*2.4,(s-h)/(e.w*2.4-h));
   vec2 q=e.xy+vec2(d.x,sign(d.y)*min(to,max(s,e.w*2.4)));
   float in1=smoothstep(1.25,.45,length((q-e.xy)/e.zw));
   vec3 k=photo(q-uGaze.xy*in1);
   float warm=clamp((k.r-max(k.g,k.b))*2.2,0.,1.);
   vec3 hot=mix(vec3(1.,.30,.07),vec3(1.,.78,.42),smoothstep(.35,.9,k.r));
   k=k*(1.+warm*uGaze.w*1.5)+hot*warm*warm*uGaze.w*.65;
   k=mix(k,vec3(.42,.80,1.)*(pow(k.r,1.2)*2.+warm*.5)*step(.001,uCold.x),uCold.x*warm);
   float a=smoothstep(2.6,1.9,far);c=mix(c,k,a);patchA=max(patchA,a);
  }
 }
 float L=light(c),blade=texture(uBlades,p/vec2(1280.,720.)).r;
 vec2 o=p-vec2(640.,640.);float r=length(o),lane=hash(floor(atan(o.x,-o.y)*11.));
 float run=uWave.y*climb(uWave.x,r,lane)+uWave.w*climb(uWave.z,r,lane);
 float ember=pow(clamp(L*2.1,0.,1.),1.35);
 vec3 fire=vec3(1.,.13,.03),add=(fire*ember*1.25+vec3(1.,.5,.2)*pow(ember,3.)*.7)*run*blade;
 for(int i=0;i<2;i++){vec2 d=(p-uEyes[i].xy)/uEyes[i].z;float n=dot(d,d);
  add+=mix(fire,vec3(.10,.42,.9),uCold.x)*uGaze.w*(exp(-n*.09)*.10+(ember*1.1+.02)/(1.+n*.13)*smoothstep(170.,20.,n))*step(1.2,n+1.2);}
 // Cold: the red goes, the steel turns blue-white, frost climbs the edges.
 vec3 ice=vec3(.50,.74,1.02)*(L*1.15+pow(L*1.5,2.2)*.8);
 float a=max(patchA,uCold.x);c=mix(c,mix(ice,c,patchA*.85),uCold.x);
 outColor=vec4(c*a+add*mix(1.,.0,uCold.x*.8),a);
}
`;

export interface Throne {
  follow: (img: HTMLImageElement | null, view: PictureView | null) => void;
  paint: (dpr: number) => void;
  /** Loads and compiles, once; before the first flight. */
  prepare: () => void;
  /** `bird`: where he is seen (px), or null when he does not matter to it. True while it moves. */
  step: (now: number, dt: number, bird: Point | null, strength: number) => boolean;
  /** Red light runs up the blades. */
  wave: (now: number, strength: number) => void;
  /** Turns the picture cold for `ms`. */
  freeze: (now: number, ms: number) => void;
  /** The red light this gives at (x, y): where it comes from and how strong. */
  glow: (x: number) => Vec4;
  dispose: () => void;
}

interface Paint {
  gl: WebGL2RenderingContext;
  at: (name: string) => WebGLUniformLocation | null;
}

const CLIMB_MS = 1150;

export function createThrone(): Throne {
  const canvas = createPictureCanvas();
  const [gx, gy, open, flare]: Spring[] = [{ x: 0, v: 0 }, { x: 0, v: 0 }, { x: 1, v: 0 }, { x: 0, v: 0 }];
  const waves = [{ t0: -1e9, k: 0 }, { t0: -1e9, k: 0 }];
  let cold = { t0: -1e9, ms: 1 };
  let img: HTMLImageElement | null = null;
  let view: PictureView | null = null;
  let asked = false;
  let gone = false;
  let shown = false;
  let dpr = 1;
  let paint: Paint | null = null;
  let lit = 0;
  let frosted = 0;

  const build = async (): Promise<void> => {
    if (!img || !view) return;
    const copy = await loadReadableCopy(img);
    const blades = rasterMask(512, 288, PHOTO_SIZE, [{ shapes: [bladeShape()] }]);
    const gl = !gone && copy && blades ? canvas.el.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" }) : null;
    if (!gl || !copy || !blades) return;
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type);
      if (!s) return;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    while (parallel && !gone && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await new Promise((done) => window.setTimeout(done, 60));
    if (gone) return;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (process.env.NODE_ENV !== "production") console.error("[raven] throne", gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)));
      return;
    }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (unit: number, load: () => void) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      load();
    };
    texture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, copy));
    texture(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 288, 0, gl.RGBA, gl.UNSIGNED_BYTE, blades));
    gl.uniform1i(gl.getUniformLocation(p, "uPhoto"), 0);
    gl.uniform1i(gl.getUniformLocation(p, "uBlades"), 1);
    gl.uniform4fv(gl.getUniformLocation(p, "uEyes"), EYES.flatMap((e) => [e.x, e.y, e.w, e.h]));
    const where = new Map<string, WebGLUniformLocation | null>();
    paint = { gl, at: (name) => (where.has(name) ? where.get(name) : where.set(name, gl.getUniformLocation(p, name)).get(name)) ?? null };
  };

  const coldness = (now: number): number => {
    const t = now - cold.t0;
    return t < 0 || t > cold.ms ? 0 : Math.min(jerk(t / 340), jerk((cold.ms - t) / 900));
  };

  return {
    follow: (at, v) => {
      view = v;
      if (!at || !v) {
        canvas.remove();
        img = null;
        return;
      }
      img = at;
      canvas.follow(at);
    },
    paint: (ratio) => {
      dpr = ratio;
      if (view) canvas.resize(view, PHOTO_SIZE, dpr, 560_000);
    },
    prepare: () => {
      if (asked || !img) return;
      asked = true;
      void build();
    },
    wave: (now, strength) => {
      const slot = now - waves[0].t0 > now - waves[1].t0 ? waves[0] : waves[1];
      slot.t0 = now;
      slot.k = strength;
    },
    freeze: (now, ms) => {
      cold = { t0: now, ms };
    },
    step: (now, dt, bird, strength) => {
      if (!view) return false;
      const frost = coldness(now);
      frosted = frost;
      const k = bird ? strength : 0;
      if (bird) {
        const q = toPicture(view, bird.x, bird.y);
        const [dx, dy] = [q.x - 636, q.y - 575];
        const far = Math.hypot(dx, dy) || 1;
        const turn = Math.min(1, far / 220);
        stepSpring(gx, (dx / far) * 7.5 * turn, dt, 3.4, 0.8);
        stepSpring(gy, (dy / far) * 4 * turn, dt, 3.4, 0.8);
      } else {
        stepSpring(gx, 0, dt, 0.8, 1);
        stepSpring(gy, 0, dt, 0.8, 1);
      }
      stepSpring(flare, Math.max(k, frost), dt, k > flare.x ? 2.6 : 0.55, 1);
      stepSpring(open, 1 - 0.42 * k * (1 - frost), dt, k > 0 ? 3 : 0.9, 0.85);
      const run = waves.map((w) => ({ reach: 70 + 640 * ((now - w.t0) / CLIMB_MS), k: w.k * (1 - jerk((now - w.t0 - CLIMB_MS * 0.55) / (CLIMB_MS * 1.1))) }));
      lit = run.reduce((sum, r) => sum + r.k * jerk((r.reach - 70) / 160), 0);
      const quiet = flare.x < 0.012 && Math.abs(gx.x) < 0.08 && Math.abs(gy.x) < 0.08 && Math.abs(open.x - 1) < 0.01 && frost === 0 && run.every((r) => r.k < 0.004);
      if (!paint || paint.gl.isContextLost()) return !quiet;
      if (quiet) {
        if (shown) canvas.el.style.opacity = "0";
        shown = false;
        return false;
      }
      const { gl, at } = paint;
      gl.viewport(0, 0, canvas.el.width, canvas.el.height);
      gl.uniform4fv(at("uCrop"), view.crop);
      gl.uniform4f(at("uGaze"), gx.x, gy.x, clamp(open.x, 0.3, 1.1), clamp(flare.x, 0, 1.4));
      gl.uniform4f(at("uWave"), run[0].reach, run[0].k, run[1].reach, run[1].k);
      gl.uniform2f(at("uCold"), frost, now / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!shown) canvas.el.style.opacity = "1";
      shown = true;
      return true;
    },
    glow: (x) => {
      if (!view) return [0, 0, 0, 0];
      const [a, b] = EYES.map((e) => fromPicture(view as PictureView, e.x, e.y));
      const near = clamp((x - a.x) / Math.max(1, b.x - a.x), 0, 1);
      return [lerp(a.x, b.x, near), a.y - 90 * lit, 60, (0.4 + 1.8 * flare.x + 5 * lit) * (1 - frosted)];
    },
    dispose: () => {
      gone = true;
      canvas.remove();
    },
  };
}
