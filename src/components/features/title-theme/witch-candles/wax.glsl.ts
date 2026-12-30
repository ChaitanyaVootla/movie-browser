import { GLSL_COMMON } from "../kit";
import { TILT, WICK } from "./layout";

const f = (n: number) => n.toFixed(4);
/**
 * Five candles that burned for hours on a broken grave slab. Worked out once per size: the picture in the still's sunset light,
 * and beside it how much of each flame's light reaches every point (straight, or through the wax). What the
 * page shows later is a sum of those, so flames can come and go for the price of one flat picture.
 *
 * Three pictures from one output, `uPart` picks which: with three outputs Windows compiles the whole
 * shader a second time at the first draw, and the browser stands still meanwhile (3.4 s measured).
 */
export const WAX_FRAG = `#version 300 es
precision highp float;
uniform vec3 uView;      // px per unit, the middle in px (y up)
uniform vec4 uCandle[5]; // x, z, radius, height
uniform float uTime;
uniform int uPart;       // 0 the picture, 1 the light of four flames, 2 the fifth and what is what
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const vec3 FWD = vec3(0., ${f(-Math.sin(TILT))}, ${f(-Math.cos(TILT))}), UP = vec3(0., ${f(Math.cos(TILT))}, ${f(-Math.sin(TILT))});
const vec3 MOON = vec3(.52, .72, .46);
float sq(float x){ return x * x; }
float rimOf(float a, float s, float h){ return h + .02 * sin(a * 2. + s * 1.7) + .012 * sin(a * 3. + s * 2.3) - .05 * smoothstep(.3, 1., cos(a - s * 2.1)); }
float candle(vec3 p, int i){
  vec4 c = uCandle[i]; float s = float(i) * 7.3 + 1.;
  vec3 q = p - vec3(c.x, 0., c.y); q.x -= .035 * sin(s * 3.) * q.y;
  float r = length(q.xz), far = max(r - c.z - .13, q.y - c.w - .04);
  if (far > .1) return far;
  float a = atan(q.z, q.x);
  float R = c.z * (1. + .04 * sin(a * 2. + s) + .03 * sin(q.y * 9. + s)) + .02 * (vnoise(vec3(q.xz * 9., q.y * 5.) + s) - .5);
  R += .018 * exp(-max(q.y, 0.) * 8.) + (.035 + .035 * sin(a * 3. + s)) * exp(-max(q.y, 0.) * 30.);
  float rim = rimOf(a, s, c.w), top = mix(c.w - .055, rim, smoothstep(.3 * R, .93 * R, r));
  float d = smax(r - R, q.y - top, .03);
  // Wax that ran over the rim and froze on the way down, twice over.
  for (int j = ZERO; j < 4; j++) {
    int k = j & 1; float n = floor(6.2832 * c.z / (k == 0 ? .085 : .06)), u = (a / 6.2832 + .5) * n + float(k) * .37, cell = floor(u);
    if (j > 1) cell += fract(u) > .5 ? 1. : -1.;                              // the one next door reaches over
    float id = mod(cell, n), h1 = hash21(vec2(id + .5, s + float(k) * 11.)), h2 = hash21(vec2(id + 9.5, s * 1.7 + float(k)));
    if (h2 < .2) continue;
    float x = (u - cell - .5 - (h2 - .6) * .4) * 6.2832 * R / n, dr = k == 0 ? .017 + .012 * h2 : .009 + .008 * h2;
    float end = max(rim - .05 - c.w * (k == 0 ? h1 * h1 * 1.05 : h1 * .55), .0), y = clamp(q.y, end, max(rim - .015, end));
    float w = dr * (.8 + .75 * exp(-sq((q.y - end) / .028)) + .3 * smoothstep(rim - .06, rim, q.y));
    x += .006 * sin(q.y * 21. + h1 * 40.);
    d = smin(d, length(vec3(x, r - R - dr * .15, q.y - y)) - w, .02);
  }
  return smax(d, -q.y - .02, .02);
}
float wick(vec3 p, int i){
  vec4 c = uCandle[i]; vec3 b = vec3(c.x + .035 * sin((float(i) * 7.3 + 1.) * 3.) * c.w, c.w - .06, c.y);
  return min(sdCapsule(p, b, b + vec3(-.004, .07, 0.), .0062), sdCone2(p, b + vec3(-.004, .07, 0.), vec3(c.x + .012, c.w + ${f(WICK)}, c.y), .0062, .0048));
}
float slab(vec3 p){
  vec3 q = p - vec3(.05, -.075, .02); q.x += .05 * sin(q.z * 7.) + .03 * sin(q.z * 17. + 2.);
  float d = sdRoundBox(q, vec3(.67, .075, .36), .022);
  if (d > .12) return d - .05;
  d += .055 * (vnoise(p * vec3(6., 9., 6.) + 3.) - .5) + .026 * (ridged(p * 8.) - .5) + .012 * (vnoise(p * 34.) - .5);
  return d;
}
float runs(vec3 p){                                                       // wax that spread at the feet and went over the edge of the stone
  if (p.y > .06) return p.y;
  float z = .385 - .05 * (vnoise(vec3(p.x * 6., 0., 9.)) - .5), d = 9.;
  for (int i = ZERO; i < 5; i++) {
    vec4 c = uCandle[i]; if (c.y < -.05) continue;
    vec3 q = p - vec3(c.x + .03 * sin(float(i) * 5.), -.004, mix(c.y + c.z, z, .55)); float a = atan(q.z, q.x);
    q.xz *= 1. + .16 * sin(a * 3. + float(i)) + .1 * sin(a * 5. + 2.); q /= vec3(c.z * 1.35, .02, z - c.y - c.z * .4);
    d = smin(d, (length(q) - 1.) * .017, .012);
    // three tongues of it hang down the front, none alike
    for (int k = ZERO; k < 3; k++) {
      float h = hash21(vec2(float(i) * 3. + 1., float(k))), x = p.x - c.x - (float(k) - 1. + (h - .5) * .6) * c.z * .62, len = .02 + .12 * h * h;
      d = smin(d, length(vec3(x, p.y - clamp(p.y, -len, -.004), p.z - z - .004)) - (.011 + .006 * h) * (1. + .6 * exp(-sq((p.y + len) / .018))), .026);
    }
  }
  return d;
}
// What the last look at the shape found: wax, stone, wick, and the nearest candle. Asked once, not again for the colours: each call is copied into the program whole.
float gWax, gSlab, gWick; int gOwn;
float map(vec3 p){
  gWax = runs(p); gWick = 9.; float best = 9.;
  for (int i = ZERO; i < 5; i++) { float d = candle(p, i); if (d < best) { best = d; gOwn = i; } gWax = smin(gWax, d, .012); gWick = min(gWick, wick(p, i)); }
  gSlab = slab(p); return min(smin(gWax, gSlab, .006), gWick) * .72;
}
void main(){
  vec4 oMoon = vec4(0), oLight = vec4(0), oMore = vec4(0);
  for (int k = ZERO; k < 4; k++) {
    vec2 px = gl_FragCoord.xy + vec2(float(k & 1), float(k >> 1)) * .5 - .25, uv = (px - uView.yz) / uView.x;
    vec3 ro = vec3(uv.x, 0., 0.) + UP * uv.y - FWD * 1.6, p = ro, n = vec3(0), l = n;
    // One loop with one look at the shape: each look is copied into the program whole. at < 0: along the ray to the surface;
    // 0..7: eight looks round that point, which way it faces and how open it lies; 8: a lamp's turn; 9: on the way to it, is it clear?
    float t = 0., dw = 9., ds = 9., dk = 9., o = 0., s = 1., r = 1., far = 0.; int own = 0, at = -1, lamp = -1, steps = 0;
    float clear[6]; for (int i = ZERO; i < 6; i++) clear[i] = 0.;
    for (int i = ZERO; i < 280; i++) {
      if (at == 8) {
        if (++lamp > 5) break;
        vec4 q = uCandle[lamp == 5 ? 0 : lamp]; vec3 to = vec3(q.x + .012, q.w + ${f(WICK + 0.085)}, q.y) - p;
        far = lamp == 5 ? 1.6 : length(to); l = lamp == 5 ? MOON / length(MOON) : to / far; far -= .03;
        if (dot(n, l) <= -.25) continue;
        r = 1.; t = .02; steps = 0; at = 9;
      }
      vec3 e = 2. * vec3(float(((at + 3) >> 1) & 1), float((at >> 1) & 1), float(at & 1)) - 1.; float h = .035 * float(at - 3);
      if (at < 0) p = ro + FWD * t;
      float d = map(at < 0 ? p : at < 4 ? p + e * .0022 : at < 8 ? p + n * h : p + n * .012 + l * t);
      if (at < 0) {
        if (d < .0009) { at = 0; dw = gWax; ds = gSlab; dk = gWick; own = gOwn; continue; }
        t += d; if (t > 3.4 || i > 128) break;
      } else if (at < 8) {
        if (at < 4) n += e * d; else { o += (h - d) * s; s *= .7; }
        if (++at == 4) n = normalize(n);
      } else {
        if (t <= far) r = min(r, 6. * d / t);
        t += clamp(d, .018, .16);
        if (r < .02 || t > far || ++steps > 21) { clear[lamp] = clamp(r, 0., 1.); at = 8; }
      }
    }
    if (at < 0) continue;
    float ao = clamp(1. - 3. * o, 0., 1.);
    float isWick = step(dk, min(dw, ds)), isWax = (1. - isWick) * smoothstep(.007, -.003, dw - ds);
    float grain = fbm(p * 34.), cloud = fbm(p * 7. + 2.);
    // stone: grey-green, damp, lichen in the hollows
    vec3 stone = mix(vec3(.05, .047, .04), vec3(.25, .235, .2), smoothstep(.25, .8, cloud * .7 + .45 * grain));
    stone = mix(stone, vec3(.055, .075, .03), smoothstep(.5, .68, fbm(p * 5. + 11.)) * .7 * smoothstep(-.2, .6, n.y));
    stone *= .4 + 1.1 * grain; stone = mix(stone, vec3(.33, .32, .26), smoothstep(.62, .7, fbm(p * 13. + 4.)) * .5);
    // wax: old ivory, dust on what lies flat, soot round the wick
    vec3 pale = mix(vec3(.56, .44, .28), vec3(.76, .67, .51), smoothstep(.25, .75, cloud));
    vec4 c = uCandle[own]; float low = c.w - p.y, mid = length(p.xz - c.xy) / c.z;
    pale = mix(pale, vec3(.2, .15, .1), smoothstep(.55, .1, mid) * smoothstep(.12, .03, low) * .65);
    pale *= 1. - .3 * smoothstep(.45, .75, grain) * smoothstep(.1, .9, n.y);
    pale = mix(pale, vec3(.3, .27, .2), smoothstep(.09, .0, p.y) * .4 * cloud);
    vec3 alb = mix(mix(stone, pale, isWax), vec3(.012, .01, .009), isWick);
    float bright = dot(alb, vec3(.33, .5, .17)), rough = mix(.8, .24 + .3 * grain, isWax);
    vec3 v = -FWD; vec4 near = vec4(0); float last = 0.; vec3 moon = vec3(0);
    for (int i = ZERO; i < 6; i++) {
      bool sky = i == 5; vec4 q = uCandle[sky ? 0 : i];
      vec3 to = vec3(q.x + .012, q.w + ${f(WICK + 0.085)}, q.y) - p; float far = sky ? 1.6 : length(to); vec3 l = sky ? MOON / length(MOON) : to / far;
      float raw = dot(n, l), wrap = isWax * .3, nl = max((raw + wrap) / (1. + wrap), 0.);
      float sh = clear[i];
      float shine = pow(max(dot(n, normalize(l + v)), 0.), mix(6., 90., 1. - rough)) * mix(.05, 1.1, 1. - rough);
      if (sky) {
        moon += alb * vec3(.93, .71, .53) * .95 * nl * sh + vec3(.92, .7, .52) * shine * sh * .42 * step(0., raw);
        moon += alb * vec3(.17, .165, .175) * (.45 + .55 * n.y) * ao + alb * vec3(.52, .4, .32) * pow(1. - max(dot(n, v), 0.), 3.) * ao * .8;
      } else {
        float fall = 1. / (1. + sq(far / .2)), L = nl * sh * fall * 1.5 + shine * sh * fall * .8;
        // its own flame shines down into the wax; the neighbours only warm the skin
        if (i == own) { float down = max(low, 0.); L += isWax * (1.05 * exp(-down / .06) + .3 * exp(-down / .2)) * (.72 + .28 * n.z) * smoothstep(1.9, 1., mid); }
        L += isWax * .1 * fall * ao;
        L = sqrt(clamp(L * mix(.6, 1., ao) / 1.6, 0., 1.));
        if (i < 4) near[i] = L; else last = L;
      }
    }
    moon *= mix(vec3(1.), vec3(1.05, .93, .78), isWax * (1. - ao) * .9);                    // folds of wax hold a warmer dark
    oMoon += vec4(sqrt(clamp(moon, 0., 1.)), 1.) * .25; oLight += near * .25; oMore += vec4(last, sqrt(bright), isWax, isWick) * .25;
  }
  outColor = uPart == 0 ? oMoon : uPart == 1 ? oLight : oMore;
}`;
